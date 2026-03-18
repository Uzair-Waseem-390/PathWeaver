"""
jobs/tasks.py

Rules:
  ✅ @shared_task      — all tasks run on Celery workers
  ❌ Celery Beat       — NO beat schedule, NO crontab
  ✅ 24h guard         — inside each task
  ✅ Instant response  — views call .delay() → return task_id immediately
  ✅ Auto-chain        — scraper saves N jobs → if N > 0 → dispatch analysis
  ✅ 429 handling      — RateLimitExhausted caught here, logged to DB,
                         user gets a clear "retry later" message via task result
  ✅ Per-user agent    — JobAnalyzerAgent instantiated ONCE per user,
                         reused for all that user's jobs (avoids recreating
                         the HTTP client per job, which caused the kill_job error)
"""

import logging

from celery import shared_task
from django.utils import timezone

from .models import AnalysisRunLog, JobAnalysis, ScraperRunLog
from .scraper_wrappers import JoinRiseScraperWrapper, WeWorkRemotelyScraperWrapper
from .selectors import (
    AnalysisLogSelector,
    JoinRiseJobSelector,
    ScraperLogSelector,
    WeWorkRemotelyJobSelector,
)
from user.models import User
from resume.models import Resume, ResumeData

logger = logging.getLogger(__name__)

# Sentinel returned when the Gemini free-tier quota is hit
RATE_LIMIT_STATUS = "rate_limit_exhausted"


# ─────────────────────────────────────────────────────────────────
# SCRAPER TASKS
# ─────────────────────────────────────────────────────────────────

@shared_task(bind=True, name="jobs.run_joinrise_scraper")
def run_joinrise_scraper_task(self, force: bool = False):
    """
    Async Celery task — JoinRise scraper.
    24h guard is INSIDE the task (not via Beat).
    force=True skips the 24h guard.

    Auto-triggers analysis if new jobs > 0.
    """
    if not force and not ScraperLogSelector.should_run_scraper("joinrise", hours=24):
        logger.info("JoinRise: skipped (ran < 24h ago).")
        return {"skipped": True, "reason": "ran_recently", "scraper": "joinrise"}

    logger.info("JoinRise scraper task started.")
    start_time = timezone.now()
    total_found = 0
    total_saved = 0
    status_str  = "success"
    error_msg   = None

    try:
        users = User.objects.exclude(keywords=[])
        if not users.exists():
            return {"skipped": True, "reason": "no_users", "scraper": "joinrise"}

        result = JoinRiseScraperWrapper.run_for_all_users(users)

        if result["success"]:
            total_found = result["jobs_found"]
            total_saved = result["jobs_saved"]
            logger.info(f"JoinRise: saved {total_saved}/{total_found} jobs.")
        else:
            status_str = "failed"
            error_msg  = result.get("error", "Unknown error")
            logger.error(f"JoinRise failed: {error_msg}")

    except Exception as exc:
        status_str = "failed"
        error_msg  = str(exc)
        logger.error(f"JoinRise exception: {exc}")

    finally:
        ScraperRunLog.objects.update_or_create(
            scraper_name="joinrise",
            defaults={
                "last_run":      start_time,
                "jobs_found":    total_saved,
                "status":        status_str,
                "error_message": error_msg,
            },
        )

    # ── Auto-trigger analysis when new jobs are saved ──────────────
    # apply_async(countdown=1) is safe on Windows solo pool:
    # queues the next task to Redis AFTER this task finishes.
    if total_saved > 0:
        logger.info(
            f"JoinRise: {total_saved} new jobs saved → "
            f"auto-dispatching analysis task."
        )
        run_job_analysis_task.apply_async(countdown=1)

    return {
        "scraper":    "joinrise",
        "jobs_found": total_found,
        "jobs_saved": total_saved,
        "status":     status_str,
    }


@shared_task(bind=True, name="jobs.run_weworkremotely_scraper")
def run_weworkremotely_scraper_task(self, force: bool = False):
    """
    Async Celery task — WeWorkRemotely scraper.
    Same pattern as JoinRise.
    """
    if not force and not ScraperLogSelector.should_run_scraper("weworkremotely", hours=24):
        logger.info("WWR: skipped (ran < 24h ago).")
        return {"skipped": True, "reason": "ran_recently", "scraper": "weworkremotely"}

    logger.info("WeWorkRemotely scraper task started.")
    start_time = timezone.now()
    total_found = 0
    total_saved = 0
    status_str  = "success"
    error_msg   = None

    try:
        users = User.objects.exclude(keywords=[])
        if not users.exists():
            return {"skipped": True, "reason": "no_users", "scraper": "weworkremotely"}

        result = WeWorkRemotelyScraperWrapper.run_for_all_users(users)

        if result["success"]:
            total_found = result["jobs_found"]
            total_saved = result["jobs_saved"]
            logger.info(f"WWR: saved {total_saved}/{total_found} jobs.")
        else:
            status_str = "failed"
            error_msg  = result.get("error", "Unknown error")
            logger.error(f"WWR failed: {error_msg}")

    except Exception as exc:
        status_str = "failed"
        error_msg  = str(exc)
        logger.error(f"WWR exception: {exc}")

    finally:
        ScraperRunLog.objects.update_or_create(
            scraper_name="weworkremotely",
            defaults={
                "last_run":      start_time,
                "jobs_found":    total_saved,
                "status":        status_str,
                "error_message": error_msg,
            },
        )

    # Auto-trigger analysis when new jobs are saved
    if total_saved > 0:
        logger.info(
            f"WWR: {total_saved} new jobs saved → "
            f"auto-dispatching analysis task."
        )
        run_job_analysis_task.apply_async(countdown=1)

    return {
        "scraper":    "weworkremotely",
        "jobs_found": total_found,
        "jobs_saved": total_saved,
        "status":     status_str,
    }


# ─────────────────────────────────────────────────────────────────
# JOB ANALYZER AGENT TASK
# ─────────────────────────────────────────────────────────────────

@shared_task(bind=True, name="jobs.run_job_analysis")
def run_job_analysis_task(self, user_id: int = None, force: bool = False):
    """
    Async Celery task — Job Analyzer Agent.

    user_id=None  → analyze all eligible users (auto-triggered after scrape)
    user_id=<int> → analyze only that user (manual trigger from frontend)
    force=True    → skip 24h guard

    Error handling:
      - RateLimitExhausted → task SUCCEEDS with status="rate_limit_exhausted"
        (not a Celery FAILURE — the worker is fine, just quota is gone)
        Frontend reads this status and shows "retry later" message.
      - Any other exception → status="failed", error saved to DB.
    """
    if not force and not AnalysisLogSelector.should_run_analysis(hours=24):
        logger.info("Analysis: skipped (ran < 24h ago).")
        return {"skipped": True, "reason": "ran_recently"}

    logger.info(f"Job analysis task started. user_id={user_id}")
    start_time      = timezone.now()
    jobs_analyzed   = 0
    high_score_jobs = 0
    status_str      = "success"
    error_msg       = None

    try:
        if user_id is not None:
            users = User.objects.filter(pk=user_id)
        else:
            users = (
                User.objects.exclude(_gemini_api_key="")
                .filter(resumes__is_processed=True)
                .distinct()
            )

        if not users.exists():
            logger.info("No eligible users — skipping analysis.")
            return {"skipped": True, "reason": "no_eligible_users"}

        for u in users:
            analyzed, high, rate_limited = _analyze_jobs_for_user(u)
            jobs_analyzed   += analyzed
            high_score_jobs += high

            if rate_limited:
                # Quota hit — stop processing further users too,
                # record the partial result and surface the error clearly.
                status_str = RATE_LIMIT_STATUS
                error_msg  = (
                    "Gemini API free-tier quota (20 req/day) has been reached. "
                    "The analyzer stopped to avoid wasting quota. "
                    f"{jobs_analyzed} job(s) were analyzed before the limit was hit. "
                    "To retry: POST /api/jobs/trigger-analysis/ after quota resets "
                    "(usually within 24 hours)."
                )
                logger.warning(f"Rate limit hit for user {u.email} — stopping analysis.")
                break

        if status_str == "success":
            logger.info(
                f"Analysis done: {jobs_analyzed} analyzed, "
                f"{high_score_jobs} high-score."
            )

    except Exception as exc:
        status_str = "failed"
        error_msg  = str(exc)
        logger.error(f"Analysis task exception: {exc}")

    finally:
        AnalysisRunLog.objects.create(
            last_run        = start_time,
            jobs_analyzed   = jobs_analyzed,
            high_score_jobs = high_score_jobs,
            status          = status_str,
            error_message   = error_msg,
        )

    return {
        "jobs_analyzed":   jobs_analyzed,
        "high_score_jobs": high_score_jobs,
        "status":          status_str,
        "error":           error_msg,   # None on success, message on rate limit / failure
    }


# ─────────────────────────────────────────────────────────────────
# INTERNAL HELPER
# ─────────────────────────────────────────────────────────────────

def _analyze_jobs_for_user(u: User) -> tuple[int, int, bool]:
    """
    Run the Job Analyzer for every unanalyzed job belonging to user `u`.

    Returns:
        (jobs_analyzed, high_score_count, rate_limit_hit: bool)

    The agent is instantiated ONCE per user and reused for all jobs.
    This avoids recreating the HTTP client on every job (which caused
    the 'kill_job not implemented' error on Windows solo pool).

    If RateLimitExhausted is raised, we stop immediately and return
    rate_limit_hit=True so the task can surface the error to the user.
    """
    from ai_agent.job_analyzer import JobAnalyzerAgent, RateLimitExhausted

    analyzed = 0
    high     = 0

    # ── Pre-flight checks ──────────────────────────────────────────
    active_resume = Resume.objects.filter(user=u, is_active=True).first()
    if not active_resume:
        logger.info(f"User {u.email}: no active resume — skip.")
        return 0, 0, False

    try:
        resume_data_obj = ResumeData.objects.get(resume=active_resume)
    except ResumeData.DoesNotExist:
        logger.info(f"User {u.email}: resume not parsed — skip.")
        return 0, 0, False

    if not u.gemini_api_key:
        logger.info(f"User {u.email}: no Gemini key — skip.")
        return 0, 0, False

    resume_dict = {
        "skills":               resume_data_obj.skills,
        "professional_summary": resume_data_obj.professional_summary,
        "languages":            resume_data_obj.languages,
        "experience":           resume_data_obj.experience,
        "education":            resume_data_obj.education,
        "full_name":            resume_data_obj.full_name,
        "email":                resume_data_obj.email,
    }

    # ── Instantiate agent ONCE for this user ───────────────────────
    try:
        agent = JobAnalyzerAgent(u.gemini_api_key)
    except Exception as exc:
        logger.error(f"User {u.email}: failed to init agent — {exc}")
        return 0, 0, False

    # ── JoinRise jobs ──────────────────────────────────────────────
    for job in JoinRiseJobSelector.get_unanalyzed_jobs(u, hours=24):
        job_dict = {
            "title":       job.title,
            "company":     job.company,
            "description": job.summary or "",
            "skills":      job.skills,
            "keywords":    job.keywords,
        }
        try:
            result = agent.analyze_job(job_dict, resume_dict)
        except RateLimitExhausted as rle:
            logger.warning(f"Rate limit exhausted: {rle}")
            return analyzed, high, True
        except Exception as exc:
            logger.error(f"Unexpected error on job '{job.title}': {exc}")
            continue

        if result:
            analysis_obj, _ = JobAnalysis.objects.update_or_create(
                user=u,
                joinrise_job=job,
                wwr_job=None,
                defaults={
                    "match_score":             result.match_score,
                    "skill_recommendations":   result.skill_recommendations,
                    "summary_recommendations": result.summary_recommendations,
                    "language_recommendations":result.language_recommendations,
                    "missing_skills":          result.missing_skills,
                    "matching_skills":         result.matching_skills,
                },
            )
            analyzed += 1
            if result.match_score >= 80:
                high += 1
                logger.info(
                    f"🎯 High-score: {u.email} | {job.title} @ {job.company} "
                    f"→ {result.match_score:.1f}%"
                )
                _dispatch_resume_builder(analysis_obj.pk)

    # ── WeWorkRemotely jobs ────────────────────────────────────────
    for job in WeWorkRemotelyJobSelector.get_unanalyzed_jobs(u, hours=24):
        job_dict = {
            "title":       job.title,
            "company":     job.company,
            "description": job.description,
            "skills":      [],
            "keywords":    [],
        }
        try:
            result = agent.analyze_job(job_dict, resume_dict)
        except RateLimitExhausted as rle:
            logger.warning(f"Rate limit exhausted: {rle}")
            return analyzed, high, True
        except Exception as exc:
            logger.error(f"Unexpected error on job '{job.title}': {exc}")
            continue

        if result:
            analysis_obj, _ = JobAnalysis.objects.update_or_create(
                user=u,
                wwr_job=job,
                joinrise_job=None,
                defaults={
                    "match_score":             result.match_score,
                    "skill_recommendations":   result.skill_recommendations,
                    "summary_recommendations": result.summary_recommendations,
                    "language_recommendations":result.language_recommendations,
                    "missing_skills":          result.missing_skills,
                    "matching_skills":         result.matching_skills,
                },
            )
            analyzed += 1
            if result.match_score >= 80:
                high += 1
                logger.info(
                    f"🎯 High-score: {u.email} | {job.title} @ {job.company} "
                    f"→ {result.match_score:.1f}%"
                )
                _dispatch_resume_builder(analysis_obj.pk)

    logger.info(f"User {u.email}: {analyzed} analyzed, {high} high-score.")
    return analyzed, high, False


def _dispatch_resume_builder(analysis_id: int):
    """
    Dispatch the resume builder Celery task for a high-score analysis.
    Lazy import avoids circular dependency between jobs and mailer apps.
    apply_async(countdown=1) is safe on Windows solo pool.
    """
    try:
        from mailer.tasks import build_resume_task
        build_resume_task.apply_async(args=[analysis_id], countdown=1)
        logger.info(f"Resume builder dispatched for analysis_id={analysis_id}")
    except Exception as exc:
        logger.error(f"Failed to dispatch resume builder for analysis {analysis_id}: {exc}")
















# """
# jobs/tasks.py

# Rules:
#   ✅ @shared_task      — all tasks run on Celery workers
#   ❌ Celery Beat       — NO beat schedule, NO crontab
#   ✅ 24h guard         — inside each task
#   ✅ Instant response  — views call .delay() → return task_id immediately
#   ✅ Auto-chain        — scraper saves N jobs → if N > 0 → dispatch analysis
#   ✅ 429 handling      — RateLimitExhausted caught here, logged to DB,
#                          user gets a clear "retry later" message via task result
#   ✅ Per-user agent    — JobAnalyzerAgent instantiated ONCE per user,
#                          reused for all that user's jobs (avoids recreating
#                          the HTTP client per job, which caused the kill_job error)
# """

# import logging

# from celery import shared_task
# from django.utils import timezone

# from .models import AnalysisRunLog, JobAnalysis, ScraperRunLog
# from .scraper_wrappers import JoinRiseScraperWrapper, WeWorkRemotelyScraperWrapper
# from .selectors import (
#     AnalysisLogSelector,
#     JoinRiseJobSelector,
#     ScraperLogSelector,
#     WeWorkRemotelyJobSelector,
# )
# from user.models import User
# from resume.models import Resume, ResumeData

# logger = logging.getLogger(__name__)

# # Sentinel returned when the Gemini free-tier quota is hit
# RATE_LIMIT_STATUS = "rate_limit_exhausted"


# # ─────────────────────────────────────────────────────────────────
# # SCRAPER TASKS
# # ─────────────────────────────────────────────────────────────────

# @shared_task(bind=True, name="jobs.run_joinrise_scraper")
# def run_joinrise_scraper_task(self, force: bool = False):
#     """
#     Async Celery task — JoinRise scraper.
#     24h guard is INSIDE the task (not via Beat).
#     force=True skips the 24h guard.

#     Auto-triggers analysis if new jobs > 0.
#     """
#     if not force and not ScraperLogSelector.should_run_scraper("joinrise", hours=24):
#         logger.info("JoinRise: skipped (ran < 24h ago).")
#         return {"skipped": True, "reason": "ran_recently", "scraper": "joinrise"}

#     logger.info("JoinRise scraper task started.")
#     start_time = timezone.now()
#     total_found = 0
#     total_saved = 0
#     status_str  = "success"
#     error_msg   = None

#     try:
#         users = User.objects.exclude(keywords=[])
#         if not users.exists():
#             return {"skipped": True, "reason": "no_users", "scraper": "joinrise"}

#         result = JoinRiseScraperWrapper.run_for_all_users(users)

#         if result["success"]:
#             total_found = result["jobs_found"]
#             total_saved = result["jobs_saved"]
#             logger.info(f"JoinRise: saved {total_saved}/{total_found} jobs.")
#         else:
#             status_str = "failed"
#             error_msg  = result.get("error", "Unknown error")
#             logger.error(f"JoinRise failed: {error_msg}")

#     except Exception as exc:
#         status_str = "failed"
#         error_msg  = str(exc)
#         logger.error(f"JoinRise exception: {exc}")

#     finally:
#         ScraperRunLog.objects.update_or_create(
#             scraper_name="joinrise",
#             defaults={
#                 "last_run":      start_time,
#                 "jobs_found":    total_saved,
#                 "status":        status_str,
#                 "error_message": error_msg,
#             },
#         )

#     # ── Auto-trigger analysis when new jobs are saved ──────────────
#     # apply_async(countdown=1) is safe on Windows solo pool:
#     # queues the next task to Redis AFTER this task finishes.
#     if total_saved > 0:
#         logger.info(
#             f"JoinRise: {total_saved} new jobs saved → "
#             f"auto-dispatching analysis task."
#         )
#         run_job_analysis_task.apply_async(countdown=1)

#     return {
#         "scraper":    "joinrise",
#         "jobs_found": total_found,
#         "jobs_saved": total_saved,
#         "status":     status_str,
#     }


# @shared_task(bind=True, name="jobs.run_weworkremotely_scraper")
# def run_weworkremotely_scraper_task(self, force: bool = False):
#     """
#     Async Celery task — WeWorkRemotely scraper.
#     Same pattern as JoinRise.
#     """
#     if not force and not ScraperLogSelector.should_run_scraper("weworkremotely", hours=24):
#         logger.info("WWR: skipped (ran < 24h ago).")
#         return {"skipped": True, "reason": "ran_recently", "scraper": "weworkremotely"}

#     logger.info("WeWorkRemotely scraper task started.")
#     start_time = timezone.now()
#     total_found = 0
#     total_saved = 0
#     status_str  = "success"
#     error_msg   = None

#     try:
#         users = User.objects.exclude(keywords=[])
#         if not users.exists():
#             return {"skipped": True, "reason": "no_users", "scraper": "weworkremotely"}

#         result = WeWorkRemotelyScraperWrapper.run_for_all_users(users)

#         if result["success"]:
#             total_found = result["jobs_found"]
#             total_saved = result["jobs_saved"]
#             logger.info(f"WWR: saved {total_saved}/{total_found} jobs.")
#         else:
#             status_str = "failed"
#             error_msg  = result.get("error", "Unknown error")
#             logger.error(f"WWR failed: {error_msg}")

#     except Exception as exc:
#         status_str = "failed"
#         error_msg  = str(exc)
#         logger.error(f"WWR exception: {exc}")

#     finally:
#         ScraperRunLog.objects.update_or_create(
#             scraper_name="weworkremotely",
#             defaults={
#                 "last_run":      start_time,
#                 "jobs_found":    total_saved,
#                 "status":        status_str,
#                 "error_message": error_msg,
#             },
#         )

#     # Auto-trigger analysis when new jobs are saved
#     if total_saved > 0:
#         logger.info(
#             f"WWR: {total_saved} new jobs saved → "
#             f"auto-dispatching analysis task."
#         )
#         run_job_analysis_task.apply_async(countdown=1)

#     return {
#         "scraper":    "weworkremotely",
#         "jobs_found": total_found,
#         "jobs_saved": total_saved,
#         "status":     status_str,
#     }


# # ─────────────────────────────────────────────────────────────────
# # JOB ANALYZER AGENT TASK
# # ─────────────────────────────────────────────────────────────────

# @shared_task(bind=True, name="jobs.run_job_analysis")
# def run_job_analysis_task(self, user_id: int = None, force: bool = False):
#     """
#     Async Celery task — Job Analyzer Agent.

#     user_id=None  → analyze all eligible users (auto-triggered after scrape)
#     user_id=<int> → analyze only that user (manual trigger from frontend)
#     force=True    → skip 24h guard

#     Error handling:
#       - RateLimitExhausted → task SUCCEEDS with status="rate_limit_exhausted"
#         (not a Celery FAILURE — the worker is fine, just quota is gone)
#         Frontend reads this status and shows "retry later" message.
#       - Any other exception → status="failed", error saved to DB.
#     """
#     if not force and not AnalysisLogSelector.should_run_analysis(hours=24):
#         logger.info("Analysis: skipped (ran < 24h ago).")
#         return {"skipped": True, "reason": "ran_recently"}

#     logger.info(f"Job analysis task started. user_id={user_id}")
#     start_time      = timezone.now()
#     jobs_analyzed   = 0
#     high_score_jobs = 0
#     status_str      = "success"
#     error_msg       = None

#     try:
#         if user_id is not None:
#             users = User.objects.filter(pk=user_id)
#         else:
#             users = (
#                 User.objects.exclude(_gemini_api_key="")
#                 .filter(resumes__is_processed=True)
#                 .distinct()
#             )

#         if not users.exists():
#             logger.info("No eligible users — skipping analysis.")
#             return {"skipped": True, "reason": "no_eligible_users"}

#         for u in users:
#             analyzed, high, rate_limited = _analyze_jobs_for_user(u)
#             jobs_analyzed   += analyzed
#             high_score_jobs += high

#             if rate_limited:
#                 # Quota hit — stop processing further users too,
#                 # record the partial result and surface the error clearly.
#                 status_str = RATE_LIMIT_STATUS
#                 error_msg  = (
#                     "Gemini API free-tier quota (20 req/day) has been reached. "
#                     "The analyzer stopped to avoid wasting quota. "
#                     f"{jobs_analyzed} job(s) were analyzed before the limit was hit. "
#                     "To retry: POST /api/jobs/trigger-analysis/ after quota resets "
#                     "(usually within 24 hours)."
#                 )
#                 logger.warning(f"Rate limit hit for user {u.email} — stopping analysis.")
#                 break

#         if status_str == "success":
#             logger.info(
#                 f"Analysis done: {jobs_analyzed} analyzed, "
#                 f"{high_score_jobs} high-score."
#             )

#     except Exception as exc:
#         status_str = "failed"
#         error_msg  = str(exc)
#         logger.error(f"Analysis task exception: {exc}")

#     finally:
#         AnalysisRunLog.objects.create(
#             last_run        = start_time,
#             jobs_analyzed   = jobs_analyzed,
#             high_score_jobs = high_score_jobs,
#             status          = status_str,
#             error_message   = error_msg,
#         )

#     return {
#         "jobs_analyzed":   jobs_analyzed,
#         "high_score_jobs": high_score_jobs,
#         "status":          status_str,
#         "error":           error_msg,   # None on success, message on rate limit / failure
#     }


# # ─────────────────────────────────────────────────────────────────
# # INTERNAL HELPER
# # ─────────────────────────────────────────────────────────────────

# def _analyze_jobs_for_user(u: User) -> tuple[int, int, bool]:
#     """
#     Run the Job Analyzer for every unanalyzed job belonging to user `u`.

#     Returns:
#         (jobs_analyzed, high_score_count, rate_limit_hit: bool)

#     The agent is instantiated ONCE per user and reused for all jobs.
#     This avoids recreating the HTTP client on every job (which caused
#     the 'kill_job not implemented' error on Windows solo pool).

#     If RateLimitExhausted is raised, we stop immediately and return
#     rate_limit_hit=True so the task can surface the error to the user.
#     """
#     from ai_agent.job_analyzer import JobAnalyzerAgent, RateLimitExhausted

#     analyzed = 0
#     high     = 0

#     # ── Pre-flight checks ──────────────────────────────────────────
#     active_resume = Resume.objects.filter(user=u, is_active=True).first()
#     if not active_resume:
#         logger.info(f"User {u.email}: no active resume — skip.")
#         return 0, 0, False

#     try:
#         resume_data_obj = ResumeData.objects.get(resume=active_resume)
#     except ResumeData.DoesNotExist:
#         logger.info(f"User {u.email}: resume not parsed — skip.")
#         return 0, 0, False

#     if not u.gemini_api_key:
#         logger.info(f"User {u.email}: no Gemini key — skip.")
#         return 0, 0, False

#     resume_dict = {
#         "skills":               resume_data_obj.skills,
#         "professional_summary": resume_data_obj.professional_summary,
#         "languages":            resume_data_obj.languages,
#         "experience":           resume_data_obj.experience,
#         "education":            resume_data_obj.education,
#         "full_name":            resume_data_obj.full_name,
#         "email":                resume_data_obj.email,
#     }

#     # ── Instantiate agent ONCE for this user ───────────────────────
#     try:
#         agent = JobAnalyzerAgent(u.gemini_api_key)
#     except Exception as exc:
#         logger.error(f"User {u.email}: failed to init agent — {exc}")
#         return 0, 0, False

#     # ── JoinRise jobs ──────────────────────────────────────────────
#     for job in JoinRiseJobSelector.get_unanalyzed_jobs(u, hours=24):
#         job_dict = {
#             "title":       job.title,
#             "company":     job.company,
#             "description": job.summary or "",
#             "skills":      job.skills,
#             "keywords":    job.keywords,
#         }
#         try:
#             result = agent.analyze_job(job_dict, resume_dict)
#         except RateLimitExhausted as rle:
#             logger.warning(f"Rate limit exhausted: {rle}")
#             return analyzed, high, True  # stop immediately
#         except Exception as exc:
#             logger.error(f"Unexpected error on job '{job.title}': {exc}")
#             continue  # skip this job, keep going

#         if result:
#             JobAnalysis.objects.update_or_create(
#                 user=u,
#                 joinrise_job=job,
#                 wwr_job=None,
#                 defaults={
#                     "match_score":             result.match_score,
#                     "skill_recommendations":   result.skill_recommendations,
#                     "summary_recommendations": result.summary_recommendations,
#                     "language_recommendations":result.language_recommendations,
#                     "missing_skills":          result.missing_skills,
#                     "matching_skills":         result.matching_skills,
#                 },
#             )
#             analyzed += 1
#             if result.match_score >= 80:
#                 high += 1
#                 logger.info(
#                     f"🎯 High-score: {u.email} | {job.title} @ {job.company} "
#                     f"→ {result.match_score:.1f}%"
#                 )

#     # ── WeWorkRemotely jobs ────────────────────────────────────────
#     for job in WeWorkRemotelyJobSelector.get_unanalyzed_jobs(u, hours=24):
#         job_dict = {
#             "title":       job.title,
#             "company":     job.company,
#             "description": job.description,
#             "skills":      [],
#             "keywords":    [],
#         }
#         try:
#             result = agent.analyze_job(job_dict, resume_dict)
#         except RateLimitExhausted as rle:
#             logger.warning(f"Rate limit exhausted: {rle}")
#             return analyzed, high, True  # stop immediately
#         except Exception as exc:
#             logger.error(f"Unexpected error on job '{job.title}': {exc}")
#             continue

#         if result:
#             JobAnalysis.objects.update_or_create(
#                 user=u,
#                 wwr_job=job,
#                 joinrise_job=None,
#                 defaults={
#                     "match_score":             result.match_score,
#                     "skill_recommendations":   result.skill_recommendations,
#                     "summary_recommendations": result.summary_recommendations,
#                     "language_recommendations":result.language_recommendations,
#                     "missing_skills":          result.missing_skills,
#                     "matching_skills":         result.matching_skills,
#                 },
#             )
#             analyzed += 1
#             if result.match_score >= 80:
#                 high += 1
#                 logger.info(
#                     f"🎯 High-score: {u.email} | {job.title} @ {job.company} "
#                     f"→ {result.match_score:.1f}%"
#                 )

#     logger.info(f"User {u.email}: {analyzed} analyzed, {high} high-score.")
#     return analyzed, high, False