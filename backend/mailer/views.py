"""
mailer/views.py

Templates:
  GET    /api/mailer/templates/                    list all (builtin + user custom)
  POST   /api/mailer/templates/                    create custom template
  GET    /api/mailer/templates/<pk>/               retrieve one
  PUT    /api/mailer/templates/<pk>/               update custom template (own only)
  DELETE /api/mailer/templates/<pk>/               delete custom template (own only)
  POST   /api/mailer/templates/<pk>/activate/      set as MY preferred template
  GET    /api/mailer/templates/my-preference/      get current preferred template

Built Resumes:
  GET    /api/mailer/built-resumes/                list all built resumes
  GET    /api/mailer/built-resumes/<pk>/           detail
  GET    /api/mailer/built-resumes/<pk>/download/  stream PDF
  POST   /api/mailer/built-resumes/<pk>/resend/    resend email for this resume

Manual Triggers (user presses a button):
  POST   /api/mailer/trigger-build/<analysis_id>/  build resume for a specific analysis
  POST   /api/mailer/trigger-build-latest/         build resume for the latest high-score analysis
  POST   /api/mailer/trigger-mail/<built_resume_id>/ send mail for a specific built resume
  POST   /api/mailer/trigger-mail-latest/          send mail for the latest unsent built resume

Task Status:
  GET    /api/mailer/task-status/<task_id>/        poll Celery task

Mail Logs:
  GET    /api/mailer/mail-logs/                    full email history
"""

import logging
import os

from celery.result import AsyncResult
from django.http import FileResponse
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import BuiltResume, MailLog, ResumeTemplate, UserTemplatePreference
from .selectors import BuiltResumeSelector, MailLogSelector, ResumeTemplateSelector
from .serializers import (
    BuiltResumeSerializer,
    MailLogSerializer,
    ResumeTemplateCreateSerializer,
    ResumeTemplateSerializer,
)
from .tasks import build_resume_task, send_job_mail_task

logger = logging.getLogger(__name__)


# ─────────────────────────────────────────────────────────────────
# TEMPLATE VIEWS
# ─────────────────────────────────────────────────────────────────

class ResumeTemplateListCreateView(APIView):
    """
    GET  — list all builtin templates + user's own custom templates
    POST — create a new custom template (html_content stored in DB)
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = ResumeTemplateSelector.get_available_for_user(request.user)
        # Mark which one is currently preferred by this user
        preferred = ResumeTemplateSelector.get_user_preferred(request.user)
        data = ResumeTemplateSerializer(qs, many=True, context={"request": request}).data
        # Inject preferred flag
        preferred_id = preferred.pk if preferred else None
        for item in data:
            item["is_preferred"] = (item["id"] == preferred_id)
        return Response({"count": len(data), "results": data})

    def post(self, request):
        serializer = ResumeTemplateCreateSerializer(
            data=request.data, context={"request": request}
        )
        if serializer.is_valid():
            template = serializer.save()
            return Response(
                ResumeTemplateSerializer(template, context={"request": request}).data,
                status=status.HTTP_201_CREATED,
            )
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class ResumeTemplateDetailView(APIView):
    """
    GET    — retrieve
    PUT    — update name / description / html_content / is_active (own custom only)
    DELETE — delete (own custom only)
    """
    permission_classes = [IsAuthenticated]

    def _get(self, pk):
        try:
            return ResumeTemplate.objects.get(pk=pk), None
        except ResumeTemplate.DoesNotExist:
            return None, Response({"detail": "Template not found."}, status=status.HTTP_404_NOT_FOUND)

    def _check_owner(self, tmpl, user):
        if tmpl.template_type == "builtin":
            return Response(
                {"detail": "Built-in templates cannot be modified."},
                status=status.HTTP_403_FORBIDDEN,
            )
        if tmpl.owner != user:
            return Response(
                {"detail": "You can only edit your own templates."},
                status=status.HTTP_403_FORBIDDEN,
            )
        return None

    def get(self, request, pk):
        tmpl, err = self._get(pk)
        if err:
            return err
        data = ResumeTemplateSerializer(tmpl, context={"request": request}).data
        preferred = ResumeTemplateSelector.get_user_preferred(request.user)
        data["is_preferred"] = (preferred and preferred.pk == tmpl.pk)
        return Response(data)

    def put(self, request, pk):
        tmpl, err = self._get(pk)
        if err:
            return err
        err = self._check_owner(tmpl, request.user)
        if err:
            return err
        EDITABLE = ("name", "description", "html_content", "is_active")
        for field in EDITABLE:
            if field in request.data:
                setattr(tmpl, field, request.data[field])
        tmpl.save()
        return Response(ResumeTemplateSerializer(tmpl, context={"request": request}).data)

    def delete(self, request, pk):
        tmpl, err = self._get(pk)
        if err:
            return err
        err = self._check_owner(tmpl, request.user)
        if err:
            return err
        # If this was the preferred template, clear the preference
        try:
            pref = UserTemplatePreference.objects.get(user=request.user, template=tmpl)
            pref.template = None
            pref.save()
        except UserTemplatePreference.DoesNotExist:
            pass
        tmpl.delete()
        return Response({"detail": "Template deleted."}, status=status.HTTP_204_NO_CONTENT)


class ActivateTemplateView(APIView):
    """
    POST /api/mailer/templates/<pk>/activate/
    Sets the chosen template (builtin OR custom) as the user's preferred one.
    Stored in UserTemplatePreference — one row per user.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            tmpl = ResumeTemplate.objects.get(pk=pk)
        except ResumeTemplate.DoesNotExist:
            return Response({"detail": "Template not found."}, status=status.HTTP_404_NOT_FOUND)

        if not tmpl.is_active:
            return Response(
                {"detail": "This template is inactive and cannot be selected."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # For custom templates, user must own it
        if tmpl.template_type == "custom" and tmpl.owner != request.user:
            return Response(
                {"detail": "You can only activate your own custom templates."},
                status=status.HTTP_403_FORBIDDEN,
            )

        # Save preference
        ResumeTemplateSelector.set_user_preferred(request.user, tmpl)

        data = ResumeTemplateSerializer(tmpl, context={"request": request}).data
        data["is_preferred"] = True
        return Response({
            "detail": f"✅ '{tmpl.name}' is now your active template.",
            "template": data,
        })


class MyTemplatePreferenceView(APIView):
    """
    GET /api/mailer/templates/my-preference/
    Returns the user's currently preferred template (or the default).
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        preferred = ResumeTemplateSelector.get_user_preferred(request.user)
        if preferred:
            data = ResumeTemplateSerializer(preferred, context={"request": request}).data
            data["is_preferred"] = True
            return Response({"preferred_template": data})
        return Response({
            "preferred_template": None,
            "detail": "No template preference set. Default (cv2) will be used.",
        })


# ─────────────────────────────────────────────────────────────────
# BUILT RESUME VIEWS
# ─────────────────────────────────────────────────────────────────

class BuiltResumeListView(APIView):
    """GET /api/mailer/built-resumes/ — all built resumes for the logged-in user."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = BuiltResumeSelector.get_for_user(request.user)
        return Response({
            "count":   qs.count(),
            "results": BuiltResumeSerializer(qs, many=True, context={"request": request}).data,
        })


class BuiltResumeDetailView(APIView):
    """GET /api/mailer/built-resumes/<pk>/ — single built resume detail."""
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        try:
            br = BuiltResume.objects.select_related(
                "job_analysis__joinrise_job", "job_analysis__wwr_job", "template"
            ).get(pk=pk, user=request.user)
        except BuiltResume.DoesNotExist:
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(BuiltResumeSerializer(br, context={"request": request}).data)


class BuiltResumeDownloadView(APIView):
    """GET /api/mailer/built-resumes/<pk>/download/ — stream the PDF."""
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        try:
            br = BuiltResume.objects.get(pk=pk, user=request.user)
        except BuiltResume.DoesNotExist:
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)

        abs_path = br.get_absolute_file_path()
        if not abs_path or not os.path.isfile(abs_path):
            return Response(
                {"detail": "PDF file not found on server."},
                status=status.HTTP_404_NOT_FOUND,
            )

        response = FileResponse(open(abs_path, "rb"), content_type="application/pdf")
        response["Content-Disposition"] = (
            f'attachment; filename="{br.file_name or "resume.pdf"}"'
        )
        return response


class ResendEmailView(APIView):
    """POST /api/mailer/built-resumes/<pk>/resend/ — resend email for a specific resume."""
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            br = BuiltResume.objects.get(pk=pk, user=request.user)
        except BuiltResume.DoesNotExist:
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)

        if br.status != "completed":
            return Response(
                {"detail": "Resume build is not completed yet."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        task = send_job_mail_task.apply_async(args=[br.pk], countdown=1)
        return Response(
            {
                "message": "✅ Email resend task started.",
                "task_id":    task.id,
                "status_url": f"/api/mailer/task-status/{task.id}/",
            },
            status=status.HTTP_202_ACCEPTED,
        )


# ─────────────────────────────────────────────────────────────────
# MANUAL TRIGGER VIEWS
# ─────────────────────────────────────────────────────────────────

class ManualBuildResumeView(APIView):
    """
    POST /api/mailer/trigger-build/<analysis_id>/
    Build resume for a specific JobAnalysis by ID.
    Optional body: { "template_id": <pk> }  to override the preferred template.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request, analysis_id):
        from jobs.models import JobAnalysis
        try:
            analysis = JobAnalysis.objects.get(pk=analysis_id, user=request.user)
        except JobAnalysis.DoesNotExist:
            return Response({"detail": "Analysis not found."}, status=status.HTTP_404_NOT_FOUND)

        # Optional template override
        template_id = request.data.get("template_id")
        if template_id:
            try:
                tmpl = ResumeTemplate.objects.get(pk=template_id)
                # Validate access: builtin = open to all; custom = must own it
                if tmpl.template_type == "custom" and tmpl.owner != request.user:
                    return Response(
                        {"detail": "You can only use your own custom templates."},
                        status=status.HTTP_403_FORBIDDEN,
                    )
                # Pass template_id as extra kwarg to the task
                task = build_resume_task.apply_async(
                    args=[analysis.pk], kwargs={"template_id": tmpl.pk}, countdown=1
                )
            except ResumeTemplate.DoesNotExist:
                return Response({"detail": "Template not found."}, status=status.HTTP_404_NOT_FOUND)
        else:
            task = build_resume_task.apply_async(args=[analysis.pk], countdown=1)

        logger.info(
            f"Manual build by {request.user.email}: "
            f"analysis={analysis_id} task={task.id}"
        )
        return Response(
            {
                "message":    "✅ Resume build started in the background.",
                "task_id":    task.id,
                "status_url": f"/api/mailer/task-status/{task.id}/",
            },
            status=status.HTTP_202_ACCEPTED,
        )


class ManualBuildLatestView(APIView):
    """
    POST /api/mailer/trigger-build-latest/
    Build resume for the user's latest high-score (≥80%) unbuilt analysis.
    No need to know an analysis_id — just press the button.
    Optional body: { "template_id": <pk> }
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        from jobs.models import JobAnalysis

        # Find the latest high-score analysis that doesn't have a completed BuiltResume
        built_analysis_ids = BuiltResume.objects.filter(
            user=request.user, status="completed"
        ).values_list("job_analysis_id", flat=True)

        analysis = (
            JobAnalysis.objects.filter(user=request.user, match_score__gte=80)
            .exclude(pk__in=built_analysis_ids)
            .order_by("-match_score", "-analyzed_at")
            .first()
        )

        if not analysis:
            # If everything is already built, use the latest analysis regardless
            analysis = (
                JobAnalysis.objects.filter(user=request.user, match_score__gte=80)
                .order_by("-match_score", "-analyzed_at")
                .first()
            )

        if not analysis:
            return Response(
                {
                    "detail": "No high-score analyses found (score ≥ 80%). "
                              "Run the job analysis first.",
                },
                status=status.HTTP_404_NOT_FOUND,
            )

        template_id = request.data.get("template_id")
        kwargs = {"template_id": template_id} if template_id else {}
        task   = build_resume_task.apply_async(args=[analysis.pk], kwargs=kwargs, countdown=1)

        job = analysis.get_job()
        return Response(
            {
                "message":     "✅ Resume build started in the background.",
                "analysis_id": analysis.pk,
                "job_title":   job.title if job else "N/A",
                "match_score": analysis.match_score,
                "task_id":     task.id,
                "status_url":  f"/api/mailer/task-status/{task.id}/",
            },
            status=status.HTTP_202_ACCEPTED,
        )


class ManualSendMailView(APIView):
    """
    POST /api/mailer/trigger-mail/<built_resume_id>/
    Send job notification email for a specific BuiltResume by ID.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request, built_resume_id):
        try:
            br = BuiltResume.objects.get(pk=built_resume_id, user=request.user)
        except BuiltResume.DoesNotExist:
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)

        if br.status != "completed":
            return Response(
                {"detail": "Resume is not built yet. Build it first."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        task = send_job_mail_task.apply_async(args=[br.pk], countdown=1)
        return Response(
            {
                "message":    "✅ Email send task started.",
                "task_id":    task.id,
                "status_url": f"/api/mailer/task-status/{task.id}/",
            },
            status=status.HTTP_202_ACCEPTED,
        )


class ManualSendMailLatestView(APIView):
    """
    POST /api/mailer/trigger-mail-latest/
    Send email for the latest completed + unsent built resume.
    No need to know a built_resume_id — just press the button.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        br = BuiltResumeSelector.get_latest_completed(request.user)

        if not br:
            return Response(
                {"detail": "No completed built resumes found. Build a resume first."},
                status=status.HTTP_404_NOT_FOUND,
            )

        task = send_job_mail_task.apply_async(args=[br.pk], countdown=1)
        job  = br.job_analysis.get_job()

        return Response(
            {
                "message":         "✅ Email send task started.",
                "built_resume_id": br.pk,
                "job_title":       job.title if job else "N/A",
                "already_sent":    br.email_sent,
                "task_id":         task.id,
                "status_url":      f"/api/mailer/task-status/{task.id}/",
            },
            status=status.HTTP_202_ACCEPTED,
        )


# ─────────────────────────────────────────────────────────────────
# TASK STATUS
# ─────────────────────────────────────────────────────────────────

class MailerTaskStatusView(APIView):
    """GET /api/mailer/task-status/<task_id>/ — poll any mailer Celery task."""
    permission_classes = [IsAuthenticated]

    def get(self, request, task_id):
        result = AsyncResult(task_id)
        response = {"task_id": task_id, "state": result.state}

        if result.state == "PENDING":
            response["message"] = "Task is queued and waiting for a worker."
        elif result.state == "STARTED":
            response["message"] = "Task is currently running."
        elif result.state == "SUCCESS":
            response["message"] = "✅ Task completed successfully."
            response["result"]  = result.result
        elif result.state == "FAILURE":
            response["message"] = "❌ Task failed."
            response["error"]   = str(result.result)
        else:
            response["message"] = f"Task state: {result.state}"

        return Response(response)


# ─────────────────────────────────────────────────────────────────
# MAIL LOGS
# ─────────────────────────────────────────────────────────────────

class MailLogListView(APIView):
    """GET /api/mailer/mail-logs/ — full email send history for the user."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        logs = MailLogSelector.get_for_user(request.user)
        return Response({
            "count":   logs.count(),
            "results": MailLogSerializer(logs, many=True).data,
        })