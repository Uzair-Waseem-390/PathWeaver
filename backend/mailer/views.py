"""
mailer/views.py

All endpoints:

  Templates:
    GET    /api/mailer/templates/              — list builtin + user's custom
    POST   /api/mailer/templates/              — create custom template
    GET    /api/mailer/templates/<pk>/         — retrieve one
    PUT    /api/mailer/templates/<pk>/         — update custom template
    DELETE /api/mailer/templates/<pk>/         — delete custom template
    POST   /api/mailer/templates/<pk>/activate/ — set as preferred template

  Built Resumes:
    GET    /api/mailer/built-resumes/          — list user's built resumes
    GET    /api/mailer/built-resumes/<pk>/     — detail
    GET    /api/mailer/built-resumes/<pk>/download/ — stream PDF file
    POST   /api/mailer/built-resumes/<pk>/resend/   — resend email

  Manual Triggers:
    POST   /api/mailer/trigger-build/<analysis_id>/  — manually build resume
    POST   /api/mailer/trigger-mail/<built_resume_id>/ — manually send email

  Task Status:
    GET    /api/mailer/task-status/<task_id>/  — poll Celery task

  Mail Logs:
    GET    /api/mailer/mail-logs/              — list user's mail history
"""

import logging
import mimetypes
import os

from celery.result import AsyncResult
from django.http import FileResponse, Http404
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import BuiltResume, MailLog, ResumeTemplate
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
    GET  /api/mailer/templates/ — list all builtin + user's own custom templates
    POST /api/mailer/templates/ — create a new custom template
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        # Built-in templates visible to everyone
        builtin = ResumeTemplate.objects.filter(template_type="builtin", is_active=True)
        # User's own custom templates
        custom  = ResumeTemplate.objects.filter(owner=request.user, template_type="custom")
        qs = (builtin | custom).distinct().order_by("template_type", "name")
        return Response(ResumeTemplateSerializer(qs, many=True, context={"request": request}).data)

    def post(self, request):
        serializer = ResumeTemplateCreateSerializer(
            data=request.data,
            context={"request": request},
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
    GET    /api/mailer/templates/<pk>/  — retrieve
    PUT    /api/mailer/templates/<pk>/  — update (custom templates only)
    DELETE /api/mailer/templates/<pk>/  — delete (custom templates only)
    """
    permission_classes = [IsAuthenticated]

    def _get_template(self, pk, user, require_ownership=False):
        try:
            tmpl = ResumeTemplate.objects.get(pk=pk)
        except ResumeTemplate.DoesNotExist:
            return None, Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
        if require_ownership and tmpl.owner != user:
            return None, Response(
                {"detail": "You can only edit your own templates."},
                status=status.HTTP_403_FORBIDDEN,
            )
        return tmpl, None

    def get(self, request, pk):
        tmpl, err = self._get_template(pk, request.user)
        if err:
            return err
        return Response(ResumeTemplateSerializer(tmpl, context={"request": request}).data)

    def put(self, request, pk):
        tmpl, err = self._get_template(pk, request.user, require_ownership=True)
        if err:
            return err
        allowed = {k: v for k, v in request.data.items() if k in ("name", "description", "html_content", "is_active")}
        for field, value in allowed.items():
            setattr(tmpl, field, value)
        tmpl.save()
        return Response(ResumeTemplateSerializer(tmpl, context={"request": request}).data)

    def delete(self, request, pk):
        tmpl, err = self._get_template(pk, request.user, require_ownership=True)
        if err:
            return err
        tmpl.delete()
        return Response({"detail": "Template deleted."}, status=status.HTTP_204_NO_CONTENT)


class ActivateTemplateView(APIView):
    """
    POST /api/mailer/templates/<pk>/activate/
    Sets this template as the user's preferred one.
    Deactivates all other custom templates for this user.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            tmpl = ResumeTemplate.objects.get(pk=pk)
        except ResumeTemplate.DoesNotExist:
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)

        # Deactivate all user's custom templates
        ResumeTemplate.objects.filter(owner=request.user, template_type="custom").update(is_active=False)

        # Activate chosen template
        if tmpl.template_type == "custom" and tmpl.owner == request.user:
            tmpl.is_active = True
            tmpl.save(update_fields=["is_active"])

        return Response({
            "detail": f"Template '{tmpl.name}' is now your active template.",
            "template": ResumeTemplateSerializer(tmpl, context={"request": request}).data,
        })


# ─────────────────────────────────────────────────────────────────
# BUILT RESUME VIEWS
# ─────────────────────────────────────────────────────────────────

class BuiltResumeListView(APIView):
    """GET /api/mailer/built-resumes/ — list all built resumes for the user."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = (
            BuiltResume.objects.filter(user=request.user)
            .select_related("job_analysis__joinrise_job", "job_analysis__wwr_job", "template")
            .order_by("-created_at")
        )
        return Response({
            "count":   qs.count(),
            "results": BuiltResumeSerializer(qs, many=True, context={"request": request}).data,
        })


class BuiltResumeDetailView(APIView):
    """GET /api/mailer/built-resumes/<pk>/ — detail view."""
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
    """GET /api/mailer/built-resumes/<pk>/download/ — stream the PDF file."""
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

        response = FileResponse(
            open(abs_path, "rb"),
            content_type="application/pdf",
        )
        response["Content-Disposition"] = (
            f'attachment; filename="{br.file_name or "resume.pdf"}"'
        )
        return response


class ResendEmailView(APIView):
    """POST /api/mailer/built-resumes/<pk>/resend/ — resend the job notification email."""
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            br = BuiltResume.objects.get(pk=pk, user=request.user)
        except BuiltResume.DoesNotExist:
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)

        if br.status != "completed":
            return Response(
                {"detail": "Resume is not built yet. Cannot send email."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        task = send_job_mail_task.apply_async(args=[br.pk], countdown=1)
        return Response(
            {
                "message": "✅ Email resend task started.",
                "task_id": task.id,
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
    Manually trigger a resume build for a specific JobAnalysis.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request, analysis_id):
        from jobs.models import JobAnalysis
        try:
            analysis = JobAnalysis.objects.get(pk=analysis_id, user=request.user)
        except JobAnalysis.DoesNotExist:
            return Response({"detail": "Analysis not found."}, status=status.HTTP_404_NOT_FOUND)

        task = build_resume_task.apply_async(args=[analysis.pk], countdown=1)
        logger.info(f"Manual build triggered by {request.user.email}: analysis={analysis_id} task={task.id}")

        return Response(
            {
                "message": "✅ Resume build started in the background.",
                "task_id": task.id,
                "status_url": f"/api/mailer/task-status/{task.id}/",
            },
            status=status.HTTP_202_ACCEPTED,
        )


class ManualSendMailView(APIView):
    """
    POST /api/mailer/trigger-mail/<built_resume_id>/
    Manually send the job notification email for a specific BuiltResume.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request, built_resume_id):
        try:
            br = BuiltResume.objects.get(pk=built_resume_id, user=request.user)
        except BuiltResume.DoesNotExist:
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)

        task = send_job_mail_task.apply_async(args=[br.pk], countdown=1)
        return Response(
            {
                "message": "✅ Email send task started.",
                "task_id": task.id,
                "status_url": f"/api/mailer/task-status/{task.id}/",
            },
            status=status.HTTP_202_ACCEPTED,
        )


# ─────────────────────────────────────────────────────────────────
# TASK STATUS (mailer tasks)
# ─────────────────────────────────────────────────────────────────

class MailerTaskStatusView(APIView):
    """GET /api/mailer/task-status/<task_id>/ — poll any mailer task."""
    permission_classes = [IsAuthenticated]

    def get(self, request, task_id):
        result = AsyncResult(task_id)
        response = {"task_id": task_id, "state": result.state}

        if result.state == "PENDING":
            response["message"] = "Task is queued."
        elif result.state == "STARTED":
            response["message"] = "Task is running."
        elif result.state == "SUCCESS":
            response["message"] = "✅ Task completed."
            response["result"]  = result.result
        elif result.state == "FAILURE":
            response["message"] = "❌ Task failed."
            response["error"]   = str(result.result)
        else:
            response["message"] = f"State: {result.state}"

        return Response(response)


# ─────────────────────────────────────────────────────────────────
# MAIL LOGS
# ─────────────────────────────────────────────────────────────────

class MailLogListView(APIView):
    """GET /api/mailer/mail-logs/ — user's full email history."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        logs = MailLog.objects.filter(user=request.user).order_by("-created_at")
        return Response({
            "count":   logs.count(),
            "results": MailLogSerializer(logs, many=True).data,
        })