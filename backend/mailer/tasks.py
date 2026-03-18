"""
mailer/tasks.py

Two Celery tasks:

  build_resume_task(analysis_id)
    → Called automatically from jobs/tasks.py when match_score >= 80
    → Builds the PDF resume (merges active resume + AI recommendations)
    → Saves BuiltResume record to DB
    → Chains send_job_mail_task

  send_job_mail_task(built_resume_id)
    → Picks up the BuiltResume record
    → Sends HTML email to user's registered email with PDF attached
    → Saves MailLog record
"""

import logging
import os

from celery import shared_task
from django.conf import settings
from django.core.mail import EmailMessage
from django.template.loader import render_to_string
from django.utils import timezone

from .models import BuiltResume, MailLog, ResumeTemplate
from .cv_builder.builder import ResumeBuilder

logger = logging.getLogger(__name__)


# ─────────────────────────────────────────────────────────────────
# TASK 1 — Build the resume PDF
# ─────────────────────────────────────────────────────────────────

@shared_task(bind=True, name="mailer.build_resume")
def build_resume_task(self, analysis_id: int, template_id: int = None):
    """
    Build a PDF resume for the given JobAnalysis.

    Called automatically from jobs/tasks.py after a high-score analysis
    is saved (match_score >= 80). Also callable manually from the API.

    On success: chains send_job_mail_task automatically.
    """
    from jobs.models import JobAnalysis
    from resume.models import Resume, ResumeData

    logger.info(f"build_resume_task started for analysis_id={analysis_id}")

    # ── Fetch analysis ──────────────────────────────────────────────
    try:
        analysis = JobAnalysis.objects.select_related(
            "user", "joinrise_job", "wwr_job"
        ).get(pk=analysis_id)
    except JobAnalysis.DoesNotExist:
        logger.error(f"JobAnalysis {analysis_id} not found.")
        return {"error": f"JobAnalysis {analysis_id} not found."}

    user = analysis.user

    # ── Create / update BuiltResume record (status=building) ────────
    built_resume, _ = BuiltResume.objects.update_or_create(
        job_analysis=analysis,
        defaults={
            "user":   user,
            "status": "building",
            "error_message": None,
        },
    )

    # ── Fetch active resume data ────────────────────────────────────
    active_resume = Resume.objects.filter(user=user, is_active=True).first()
    if not active_resume:
        _mark_failed(built_resume, "No active resume found for user.")
        return {"error": "No active resume."}

    try:
        resume_data_obj = ResumeData.objects.get(resume=active_resume)
    except ResumeData.DoesNotExist:
        _mark_failed(built_resume, "Resume data not yet parsed.")
        return {"error": "Resume data missing."}

    # ── Resolve template ────────────────────────────────────────────
    # Use explicitly requested template, otherwise fall back to user preference
    if template_id:
        try:
            from mailer.models import ResumeTemplate as RT
            template_obj = RT.objects.get(pk=template_id)
        except Exception:
            template_obj = _get_user_template(user)
    else:
        template_obj = _get_user_template(user)
    built_resume.template = template_obj
    built_resume.save(update_fields=["template"])

    # ── Build PDF ───────────────────────────────────────────────────
    builder  = ResumeBuilder()
    rel_path = builder.build(
        user           = user,
        resume_data_obj= resume_data_obj,
        job_analysis   = analysis,
        template_obj   = template_obj,
    )

    if not rel_path:
        _mark_failed(built_resume, "ResumeBuilder returned None.")
        return {"error": "PDF build failed."}

    # ── Save success ─────────────────────────────────────────────────
    built_resume.file_path  = rel_path
    built_resume.file_name  = os.path.basename(rel_path)
    built_resume.status     = "completed"
    built_resume.save(update_fields=["file_path", "file_name", "status"])

    logger.info(f"✅ Resume built: {rel_path} for user {user.email}")

    # ── Chain mail task ─────────────────────────────────────────────
    send_job_mail_task.apply_async(
        args=[built_resume.pk],
        countdown=1,   # safe on Windows solo pool
    )

    return {
        "status":          "completed",
        "built_resume_id": built_resume.pk,
        "file_path":       rel_path,
    }


# ─────────────────────────────────────────────────────────────────
# TASK 2 — Send the notification email
# ─────────────────────────────────────────────────────────────────

@shared_task(bind=True, name="mailer.send_job_mail")
def send_job_mail_task(self, built_resume_id: int):
    """
    Send an HTML job-notification email with the built PDF attached.
    Saves a MailLog record regardless of success or failure.
    """
    logger.info(f"send_job_mail_task started for built_resume_id={built_resume_id}")

    try:
        built_resume = BuiltResume.objects.select_related(
            "user",
            "job_analysis__joinrise_job",
            "job_analysis__wwr_job",
        ).get(pk=built_resume_id)
    except BuiltResume.DoesNotExist:
        logger.error(f"BuiltResume {built_resume_id} not found.")
        return {"error": f"BuiltResume {built_resume_id} not found."}

    user     = built_resume.user
    analysis = built_resume.job_analysis
    job      = analysis.get_job()

    recipient  = user.email
    job_title  = job.title   if job else "New Job Match"
    job_company= job.company if job else ""
    job_url    = job.url     if job else "#"
    job_source = analysis.get_job_source()
    job_location   = getattr(job, "location",   "") or ""
    job_work_model = getattr(job, "work_model",  "") or ""

    mail_log = MailLog.objects.create(
        user         = user,
        built_resume = built_resume,
        recipient    = recipient,
        subject      = f"🎯 New Job Match: {job_title} @ {job_company} ({analysis.match_score:.0f}% match)",
        status       = "pending",
    )

    try:
        # ── Build HTML body ──────────────────────────────────────────
        context = {
            "user_name":              user.get_full_name() or user.email,
            "job_title":              job_title,
            "job_company":            job_company,
            "job_url":                job_url,
            "job_source":             job_source,
            "job_location":           job_location,
            "job_work_model":         job_work_model,
            "match_score":            analysis.match_score,
            "matching_skills":        analysis.matching_skills or [],
            "missing_skills":         analysis.missing_skills or [],
            "skill_recommendations":  analysis.skill_recommendations or [],
            "summary_recommendations":analysis.summary_recommendations or "",
            "language_recommendations":analysis.language_recommendations or [],
            "dashboard_url":          _build_url("/dashboard/"),
            "settings_url":           _build_url("/settings/"),
            # Resume download URL — points to the API download endpoint
            # The PDF is also attached directly to the email
            "resume_download_url":    _build_api_url(f"/api/mailer/built-resumes/{built_resume.pk}/download/"),
            "resume_file_name":       built_resume.file_name or "resume.pdf",
            "current_year":           timezone.now().year,
        }

        html_body = render_to_string(
            "mailer/job_notification_email.html",
            context,
        )

        # ── Compose email ────────────────────────────────────────────
        email = EmailMessage(
            subject = mail_log.subject,
            body    = html_body,
            from_email = settings.EMAIL_HOST_USER,
            to      = [recipient],
        )
        email.content_subtype = "html"

        # ── Attach PDF resume ────────────────────────────────────────
        abs_path = built_resume.get_absolute_file_path()
        if abs_path and os.path.isfile(abs_path):
            with open(abs_path, "rb") as f:
                email.attach(
                    built_resume.file_name or "resume.pdf",
                    f.read(),
                    "application/pdf",
                )
        else:
            logger.warning(f"PDF not found at {abs_path} — sending without attachment.")

        email.send(fail_silently=False)

        # ── Mark success ─────────────────────────────────────────────
        mail_log.status  = "sent"
        mail_log.sent_at = timezone.now()
        mail_log.save(update_fields=["status", "sent_at"])

        built_resume.email_sent    = True
        built_resume.email_sent_at = timezone.now()
        built_resume.save(update_fields=["email_sent", "email_sent_at"])

        # Mark the analysis as notified
        analysis.is_notified = True
        analysis.save(update_fields=["is_notified"])

        logger.info(f"✅ Email sent to {recipient} for job: {job_title}")

        return {
            "status":    "sent",
            "recipient": recipient,
            "job":       job_title,
        }

    except Exception as exc:
        error_str = str(exc)
        mail_log.status        = "failed"
        mail_log.error_message = error_str
        mail_log.save(update_fields=["status", "error_message"])
        logger.error(f"❌ Email failed for {recipient}: {error_str}")

        return {
            "status": "failed",
            "error":  error_str,
        }


# ─────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────

def _get_user_template(user):
    """Return the user's preferred template via UserTemplatePreference.
    Falls back to cv2 builtin if no preference saved.
    """
    from mailer.selectors import ResumeTemplateSelector
    preferred = ResumeTemplateSelector.get_user_preferred(user)
    if preferred:
        return preferred
    return (
        ResumeTemplate.objects.filter(template_type="builtin", is_active=True, slug="cv2").first()
        or ResumeTemplate.objects.filter(template_type="builtin", is_active=True).first()
    )


def _mark_failed(built_resume, reason: str):
    built_resume.status        = "failed"
    built_resume.error_message = reason
    built_resume.save(update_fields=["status", "error_message"])
    logger.error(f"BuiltResume {built_resume.pk} failed: {reason}")


def _build_url(path: str) -> str:
    """Build a frontend URL (React app) from a path."""
    base = getattr(settings, "FRONTEND_URL", "http://localhost:3000")
    return f"{base.rstrip('/')}{path}"


def _build_api_url(path: str) -> str:
    """Build a backend API URL from a path.
    Use this for any /api/... links in emails — these are served by Django,
    not the React frontend.
    """
    base = getattr(settings, "BACKEND_URL", "http://localhost:8000")
    return f"{base.rstrip('/')}{path}"












# """
# mailer/tasks.py

# Two Celery tasks:

#   build_resume_task(analysis_id)
#     → Called automatically from jobs/tasks.py when match_score >= 80
#     → Builds the PDF resume (merges active resume + AI recommendations)
#     → Saves BuiltResume record to DB
#     → Chains send_job_mail_task

#   send_job_mail_task(built_resume_id)
#     → Picks up the BuiltResume record
#     → Sends HTML email to user's registered email with PDF attached
#     → Saves MailLog record
# """

# import logging
# import os

# from celery import shared_task
# from django.conf import settings
# from django.core.mail import EmailMessage
# from django.template.loader import render_to_string
# from django.utils import timezone

# from .models import BuiltResume, MailLog, ResumeTemplate
# from .cv_builder.builder import ResumeBuilder

# logger = logging.getLogger(__name__)


# # ─────────────────────────────────────────────────────────────────
# # TASK 1 — Build the resume PDF
# # ─────────────────────────────────────────────────────────────────

# @shared_task(bind=True, name="mailer.build_resume")
# def build_resume_task(self, analysis_id: int, template_id: int = None):
#     """
#     Build a PDF resume for the given JobAnalysis.

#     Called automatically from jobs/tasks.py after a high-score analysis
#     is saved (match_score >= 80). Also callable manually from the API.

#     On success: chains send_job_mail_task automatically.
#     """
#     from jobs.models import JobAnalysis
#     from resume.models import Resume, ResumeData

#     logger.info(f"build_resume_task started for analysis_id={analysis_id}")

#     # ── Fetch analysis ──────────────────────────────────────────────
#     try:
#         analysis = JobAnalysis.objects.select_related(
#             "user", "joinrise_job", "wwr_job"
#         ).get(pk=analysis_id)
#     except JobAnalysis.DoesNotExist:
#         logger.error(f"JobAnalysis {analysis_id} not found.")
#         return {"error": f"JobAnalysis {analysis_id} not found."}

#     user = analysis.user

#     # ── Create / update BuiltResume record (status=building) ────────
#     built_resume, _ = BuiltResume.objects.update_or_create(
#         job_analysis=analysis,
#         defaults={
#             "user":   user,
#             "status": "building",
#             "error_message": None,
#         },
#     )

#     # ── Fetch active resume data ────────────────────────────────────
#     active_resume = Resume.objects.filter(user=user, is_active=True).first()
#     if not active_resume:
#         _mark_failed(built_resume, "No active resume found for user.")
#         return {"error": "No active resume."}

#     try:
#         resume_data_obj = ResumeData.objects.get(resume=active_resume)
#     except ResumeData.DoesNotExist:
#         _mark_failed(built_resume, "Resume data not yet parsed.")
#         return {"error": "Resume data missing."}

#     # ── Resolve template ────────────────────────────────────────────
#     # Use explicitly requested template, otherwise fall back to user preference
#     if template_id:
#         try:
#             from mailer.models import ResumeTemplate as RT
#             template_obj = RT.objects.get(pk=template_id)
#         except Exception:
#             template_obj = _get_user_template(user)
#     else:
#         template_obj = _get_user_template(user)
#     built_resume.template = template_obj
#     built_resume.save(update_fields=["template"])

#     # ── Build PDF ───────────────────────────────────────────────────
#     builder  = ResumeBuilder()
#     rel_path = builder.build(
#         user           = user,
#         resume_data_obj= resume_data_obj,
#         job_analysis   = analysis,
#         template_obj   = template_obj,
#     )

#     if not rel_path:
#         _mark_failed(built_resume, "ResumeBuilder returned None.")
#         return {"error": "PDF build failed."}

#     # ── Save success ─────────────────────────────────────────────────
#     built_resume.file_path  = rel_path
#     built_resume.file_name  = os.path.basename(rel_path)
#     built_resume.status     = "completed"
#     built_resume.save(update_fields=["file_path", "file_name", "status"])

#     logger.info(f"✅ Resume built: {rel_path} for user {user.email}")

#     # ── Chain mail task ─────────────────────────────────────────────
#     send_job_mail_task.apply_async(
#         args=[built_resume.pk],
#         countdown=1,   # safe on Windows solo pool
#     )

#     return {
#         "status":          "completed",
#         "built_resume_id": built_resume.pk,
#         "file_path":       rel_path,
#     }


# # ─────────────────────────────────────────────────────────────────
# # TASK 2 — Send the notification email
# # ─────────────────────────────────────────────────────────────────

# @shared_task(bind=True, name="mailer.send_job_mail")
# def send_job_mail_task(self, built_resume_id: int):
#     """
#     Send an HTML job-notification email with the built PDF attached.
#     Saves a MailLog record regardless of success or failure.
#     """
#     logger.info(f"send_job_mail_task started for built_resume_id={built_resume_id}")

#     try:
#         built_resume = BuiltResume.objects.select_related(
#             "user",
#             "job_analysis__joinrise_job",
#             "job_analysis__wwr_job",
#         ).get(pk=built_resume_id)
#     except BuiltResume.DoesNotExist:
#         logger.error(f"BuiltResume {built_resume_id} not found.")
#         return {"error": f"BuiltResume {built_resume_id} not found."}

#     user     = built_resume.user
#     analysis = built_resume.job_analysis
#     job      = analysis.get_job()

#     recipient  = user.email
#     job_title  = job.title   if job else "New Job Match"
#     job_company= job.company if job else ""
#     job_url    = job.url     if job else "#"
#     job_source = analysis.get_job_source()
#     job_location   = getattr(job, "location",   "") or ""
#     job_work_model = getattr(job, "work_model",  "") or ""

#     mail_log = MailLog.objects.create(
#         user         = user,
#         built_resume = built_resume,
#         recipient    = recipient,
#         subject      = f"🎯 New Job Match: {job_title} @ {job_company} ({analysis.match_score:.0f}% match)",
#         status       = "pending",
#     )

#     try:
#         # ── Build HTML body ──────────────────────────────────────────
#         context = {
#             "user_name":              user.get_full_name() or user.email,
#             "job_title":              job_title,
#             "job_company":            job_company,
#             "job_url":                job_url,
#             "job_source":             job_source,
#             "job_location":           job_location,
#             "job_work_model":         job_work_model,
#             # "match_score":            analysis.match_score,
#             "match_score":            int(analysis.match_score),
#             "matching_skills":        analysis.matching_skills or [],
#             "missing_skills":         analysis.missing_skills or [],
#             "skill_recommendations":  analysis.skill_recommendations or [],
#             "summary_recommendations":analysis.summary_recommendations or "",
#             "language_recommendations":analysis.language_recommendations or [],
#             "dashboard_url":          _build_url("/dashboard/"),
#             "settings_url":           _build_url("/settings/"),
#         }

#         html_body = render_to_string(
#             "mailer/job_notification_email.html",
#             context,
#         )

#         # ── Compose email ────────────────────────────────────────────
#         email = EmailMessage(
#             subject = mail_log.subject,
#             body    = html_body,
#             from_email = settings.EMAIL_HOST_USER,
#             to      = [recipient],
#         )
#         email.content_subtype = "html"

#         # ── Attach PDF resume ────────────────────────────────────────
#         abs_path = built_resume.get_absolute_file_path()
#         if abs_path and os.path.isfile(abs_path):
#             with open(abs_path, "rb") as f:
#                 email.attach(
#                     built_resume.file_name or "resume.pdf",
#                     f.read(),
#                     "application/pdf",
#                 )
#         else:
#             logger.warning(f"PDF not found at {abs_path} — sending without attachment.")

#         email.send(fail_silently=False)

#         # ── Mark success ─────────────────────────────────────────────
#         mail_log.status  = "sent"
#         mail_log.sent_at = timezone.now()
#         mail_log.save(update_fields=["status", "sent_at"])

#         built_resume.email_sent    = True
#         built_resume.email_sent_at = timezone.now()
#         built_resume.save(update_fields=["email_sent", "email_sent_at"])

#         # Mark the analysis as notified
#         analysis.is_notified = True
#         analysis.save(update_fields=["is_notified"])

#         logger.info(f"✅ Email sent to {recipient} for job: {job_title}")

#         return {
#             "status":    "sent",
#             "recipient": recipient,
#             "job":       job_title,
#         }

#     except Exception as exc:
#         error_str = str(exc)
#         mail_log.status        = "failed"
#         mail_log.error_message = error_str
#         mail_log.save(update_fields=["status", "error_message"])
#         logger.error(f"❌ Email failed for {recipient}: {error_str}")

#         return {
#             "status": "failed",
#             "error":  error_str,
#         }


# # ─────────────────────────────────────────────────────────────────
# # Helpers
# # ─────────────────────────────────────────────────────────────────

# def _get_user_template(user):
#     """Return the user's preferred template via UserTemplatePreference.
#     Falls back to cv2 builtin if no preference saved.
#     """
#     from mailer.selectors import ResumeTemplateSelector
#     preferred = ResumeTemplateSelector.get_user_preferred(user)
#     if preferred:
#         return preferred
#     return (
#         ResumeTemplate.objects.filter(template_type="builtin", is_active=True, slug="cv2").first()
#         or ResumeTemplate.objects.filter(template_type="builtin", is_active=True).first()
#     )


# def _mark_failed(built_resume, reason: str):
#     built_resume.status        = "failed"
#     built_resume.error_message = reason
#     built_resume.save(update_fields=["status", "error_message"])
#     logger.error(f"BuiltResume {built_resume.pk} failed: {reason}")


# def _build_url(path: str) -> str:
#     """Build a full URL from a path using FRONTEND_URL setting."""
#     base = getattr(settings, "FRONTEND_URL", "http://localhost:3000")
#     return f"{base.rstrip('/')}{path}"