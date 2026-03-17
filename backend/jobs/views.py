"""
jobs/views.py

Key design:
  - Manual triggers call .delay() and return task_id IMMEDIATELY
  - User gets: "Task started. Check status at /api/jobs/task-status/<task_id>/"
  - Auto-trigger on GET: if 24h elapsed, dispatches task asynchronously
    (does NOT block the GET response)
  - GET /api/jobs/task-status/<task_id>/ → polls Celery AsyncResult
"""

import logging
from datetime import timedelta

from celery.result import AsyncResult
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import AnalysisRunLog, JobAnalysis, JoinRiseJob, ScraperRunLog, WeWorkRemotelyJob
from .selectors import (
    AnalysisLogSelector,
    JoinRiseJobSelector,
    ScraperLogSelector,
    WeWorkRemotelyJobSelector,
)
from .serializers import JobAnalysisDetailSerializer, JobAnalysisSerializer, JoinRiseJobSerializer, WeWorkRemotelyJobSerializer
from .tasks import (
    run_job_analysis_task,
    run_joinrise_scraper_task,
    run_weworkremotely_scraper_task,
)

logger = logging.getLogger(__name__)


# ─────────────────────────────────────────────────────────────────
# Job Listing Views  (auto-trigger on open)
# ─────────────────────────────────────────────────────────────────

class RecentJoinRiseJobsView(APIView):
    """
    GET /api/jobs/joinrise/recent/

    Returns JoinRise jobs from the last 24h.
    Also checks if 24h have passed → if yes, dispatches scraper task
    asynchronously (user gets instant response, not blocked).
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        auto_task_id = _maybe_dispatch_scraper("joinrise")

        hours = int(request.query_params.get("hours", 24))
        jobs = JoinRiseJobSelector.get_recent_jobs(hours=hours)
        serializer = JoinRiseJobSerializer(jobs, many=True)

        response_data = {
            "count": jobs.count(),
            "hours_filter": hours,
            "results": serializer.data,
        }
        if auto_task_id:
            response_data["background_task"] = {
                "task_id": auto_task_id,
                "message": "Scraper started in background. Check status at /api/jobs/task-status/{task_id}/",
            }

        return Response(response_data)


class RecentWeWorkRemotelyJobsView(APIView):
    """
    GET /api/jobs/wwr/recent/

    Returns WWR jobs from the last 24h.
    Auto-dispatches scraper if 24h have elapsed.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        auto_task_id = _maybe_dispatch_scraper("weworkremotely")

        hours = int(request.query_params.get("hours", 24))
        jobs = WeWorkRemotelyJobSelector.get_recent_jobs(hours=hours)
        serializer = WeWorkRemotelyJobSerializer(jobs, many=True)

        response_data = {
            "count": jobs.count(),
            "hours_filter": hours,
            "results": serializer.data,
        }
        if auto_task_id:
            response_data["background_task"] = {
                "task_id": auto_task_id,
                "message": "Scraper started in background. Check status at /api/jobs/task-status/{task_id}/",
            }

        return Response(response_data)


# ─────────────────────────────────────────────────────────────────
# Job Analysis Views
# ─────────────────────────────────────────────────────────────────

class UserJobAnalysesView(APIView):
    """GET /api/jobs/analyses/ — all analyses for the logged-in user."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        analyses = (
            JobAnalysis.objects.filter(user=request.user)
            .select_related("joinrise_job", "wwr_job")
            .order_by("-match_score", "-analyzed_at")
        )
        serializer = JobAnalysisSerializer(analyses, many=True)
        return Response({"count": analyses.count(), "results": serializer.data})


class HighScoreJobsView(APIView):
    """GET /api/jobs/analyses/high-score/?threshold=80 — match_score >= threshold."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        threshold = float(request.query_params.get("threshold", 80))
        analyses = (
            JobAnalysis.objects.filter(user=request.user, match_score__gte=threshold)
            .select_related("joinrise_job", "wwr_job")
            .order_by("-match_score", "-analyzed_at")
        )
        serializer = JobAnalysisSerializer(analyses, many=True)
        return Response({
            "count": analyses.count(),
            "threshold": threshold,
            "results": serializer.data,
        })


class JobAnalysisDetailView(APIView):
    """GET /api/jobs/analyses/<pk>/ — single analysis with full job object."""
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        try:
            analysis = JobAnalysis.objects.select_related(
                "joinrise_job", "wwr_job"
            ).get(pk=pk, user=request.user)
        except JobAnalysis.DoesNotExist:
            return Response(
                {"detail": "Not found."},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response(JobAnalysisDetailSerializer(analysis).data)


# ─────────────────────────────────────────────────────────────────
# Manual Trigger Views  (instant response → task_id)
# ─────────────────────────────────────────────────────────────────

class ManualScraperTriggerView(APIView):
    """
    POST /api/jobs/trigger-scraper/
    Body (optional): { "scraper": "joinrise" | "weworkremotely" | "all" }

    Validates 24h check FIRST (fast, synchronous).
    If eligible → dispatches Celery task, returns task_id INSTANTLY.
    If not eligible → returns skipped message (unless force=true in body).
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        scraper = request.data.get("scraper", "all")
        valid = ("joinrise", "weworkremotely", "all")

        if scraper not in valid:
            return Response(
                {"detail": f"Invalid scraper. Choose from: {valid}"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Manual trigger — ALWAYS dispatch regardless of 24h cooldown.
        # The 24h guard lives inside the Celery task itself (force=True bypasses it).
        # We pass force=True here so the task skips its internal guard too,
        # because the user explicitly pressed "Run Now".
        dispatched = {}

        if scraper in ("joinrise", "all"):
            t = run_joinrise_scraper_task.delay(force=True)
            dispatched["joinrise"] = t.id

        if scraper in ("weworkremotely", "all"):
            t = run_weworkremotely_scraper_task.delay(force=True)
            dispatched["weworkremotely"] = t.id

        logger.info(
            f"Manual scraper trigger by {request.user.email}: "
            f"scraper={scraper} tasks={dispatched}"
        )

        return Response(
            {
                "message": "✅ Scraper task(s) started in the background. "
                           "You don't need to wait — check the status below.",
                "tasks": dispatched,
                "status_url": "/api/jobs/task-status/{task_id}/",
                "tip": "Use the task_id from 'tasks' to poll status.",
            },
            status=status.HTTP_202_ACCEPTED,
        )


class ManualAnalysisTriggerView(APIView):
    """
    POST /api/jobs/trigger-analysis/
    Body (optional): { "force": true }

    Dispatches the Job Analyzer agent as a Celery task.
    Returns task_id immediately — user polls status.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        # Manual trigger — ALWAYS dispatch. No 24h check here.
        # force=True is passed so the task's internal 24h guard is also skipped.
        task = run_job_analysis_task.delay(
            user_id=request.user.id,
            force=True,
        )

        logger.info(
            f"Manual analysis trigger by {request.user.email}: task_id={task.id}"
        )

        return Response(
            {
                "message": "✅ Job analysis started in the background. "
                           "You don't need to wait — check the status below.",
                "task_id": task.id,
                "status_url": f"/api/jobs/task-status/{task.id}/",
            },
            status=status.HTTP_202_ACCEPTED,
        )


# ─────────────────────────────────────────────────────────────────
# Task Status View  (polling endpoint)
# ─────────────────────────────────────────────────────────────────

class TaskStatusView(APIView):
    """
    GET /api/jobs/task-status/<task_id>/

    Polls Celery AsyncResult for any task dispatched by this app.
    Returns state + result (or error traceback).

    States: PENDING | STARTED | SUCCESS | FAILURE | RETRY | REVOKED
    """
    permission_classes = [IsAuthenticated]

    def get(self, request, task_id):
        result = AsyncResult(task_id)

        response = {
            "task_id": task_id,
            "state": result.state,
        }

        if result.state == "PENDING":
            response["message"] = "Task is queued and waiting for a worker."

        elif result.state == "STARTED":
            response["message"] = "Task is currently running."

        elif result.state == "SUCCESS":
            task_result = result.result or {}
            # Check if the task finished but hit the rate limit
            if isinstance(task_result, dict) and task_result.get("status") == "rate_limit_exhausted":
                response["message"] = (
                    "⚠️ Gemini API free-tier quota reached. "
                    "The analyzer stopped automatically. "
                    f"{task_result.get('jobs_analyzed', 0)} job(s) were analyzed before the limit."
                )
                response["status"]    = "rate_limit_exhausted"
                response["retry_url"] = "/api/jobs/trigger-analysis/"
                response["retry_tip"] = (
                    "Free-tier quota resets daily. POST to retry_url when ready, "
                    "or upgrade your Gemini API plan."
                )
            else:
                response["message"] = "✅ Task completed successfully."
            response["result"] = task_result

        elif result.state == "FAILURE":
            response["message"] = "❌ Task failed with an unexpected error."
            response["error"] = str(result.result)

        elif result.state == "RETRY":
            response["message"] = "Task is being retried."

        else:
            response["message"] = f"Task state: {result.state}"

        return Response(response)


# ─────────────────────────────────────────────────────────────────
# Scraper & Analysis Status
# ─────────────────────────────────────────────────────────────────

class ScraperStatusView(APIView):
    """
    GET /api/jobs/status/
    Returns last-run times, job counts, and user analysis stats.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        jr_log = _scraper_log_dict("joinrise")
        wwr_log = _scraper_log_dict("weworkremotely")
        analysis_log = _analysis_log_dict()

        user_analyses = JobAnalysis.objects.filter(user=request.user)
        cutoff = timezone.now() - timedelta(hours=24)

        return Response({
            "scrapers": {
                "joinrise": {
                    **jr_log,
                    "next_run_eligible": _next_run_str(jr_log.get("last_run")),
                    "can_run_now": ScraperLogSelector.should_run_scraper("joinrise", hours=24),
                },
                "weworkremotely": {
                    **wwr_log,
                    "next_run_eligible": _next_run_str(wwr_log.get("last_run")),
                    "can_run_now": ScraperLogSelector.should_run_scraper("weworkremotely", hours=24),
                },
            },
            "analysis": {
                **analysis_log,
                "can_run_now": AnalysisLogSelector.should_run_analysis(hours=24),
            },
            "user_stats": {
                "total_analyses": user_analyses.count(),
                "high_score_jobs": user_analyses.filter(match_score__gte=80).count(),
                "recent_joinrise_jobs": JoinRiseJob.objects.filter(
                    scraped_at__gte=cutoff
                ).count(),
                "recent_wwr_jobs": WeWorkRemotelyJob.objects.filter(
                    scraped_at__gte=cutoff
                ).count(),
            },
        })


# ─────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────

def _maybe_dispatch_scraper(name: str) -> str | None:
    """
    If 24h have passed for this scraper, dispatch its Celery task
    and return the task_id. Otherwise return None.
    Non-blocking — the view returns immediately with current DB data.
    """
    if not ScraperLogSelector.should_run_scraper(name, hours=24):
        return None
    try:
        if name == "joinrise":
            task = run_joinrise_scraper_task.delay()
        else:
            task = run_weworkremotely_scraper_task.delay()
        logger.info(f"Auto-dispatched {name} scraper: task_id={task.id}")
        return task.id
    except Exception as e:
        logger.warning(f"Auto-dispatch {name} failed (non-fatal): {e}")
        return None


def _skipped_response(name: str) -> dict:
    return {
        "skipped": True,
        "scraper": name,
        "message": f"'{name}' ran less than 24 hours ago. "
                   "Pass force=true to override.",
    }


def _scraper_log_dict(name: str) -> dict:
    try:
        log = ScraperRunLog.objects.get(scraper_name=name)
        return {
            "last_run": log.last_run,
            "jobs_found": log.jobs_found,
            "status": log.status,
            "error_message": log.error_message,
        }
    except ScraperRunLog.DoesNotExist:
        return {"last_run": None, "jobs_found": 0, "status": "never_run"}


def _analysis_log_dict() -> dict:
    try:
        log = AnalysisRunLog.objects.latest("last_run")
        return {
            "last_run": log.last_run,
            "jobs_analyzed": log.jobs_analyzed,
            "high_score_jobs": log.high_score_jobs,
            "status": log.status,
        }
    except AnalysisRunLog.DoesNotExist:
        return {"last_run": None, "jobs_analyzed": 0, "status": "never_run"}


def _next_run_str(last_run) -> str:
    if not last_run:
        return "eligible_now"
    nxt = last_run + timedelta(hours=24)
    return "eligible_now" if timezone.now() >= nxt else nxt.isoformat()