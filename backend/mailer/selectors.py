"""
mailer/selectors.py — DB query helpers for the mailer app.
"""

from .models import BuiltResume, MailLog, ResumeTemplate


class ResumeTemplateSelector:

    @staticmethod
    def get_available_for_user(user):
        """Return all builtin templates + user's own custom templates."""
        builtin = ResumeTemplate.objects.filter(template_type="builtin", is_active=True)
        custom  = ResumeTemplate.objects.filter(owner=user, template_type="custom")
        return (builtin | custom).distinct().order_by("template_type", "name")

    @staticmethod
    def get_user_active_template(user):
        """Return the user's currently active custom template, or None."""
        return (
            ResumeTemplate.objects.filter(owner=user, template_type="custom", is_active=True)
            .order_by("-updated_at")
            .first()
        )

    @staticmethod
    def get_default_builtin():
        """Return the first active built-in template (cv2 preferred)."""
        return (
            ResumeTemplate.objects.filter(template_type="builtin", is_active=True)
            .order_by("slug")          # cv < cv2 alphabetically, so cv2 wins reversed
            .last()                    # cv2.html = last alphabetically
        )


class BuiltResumeSelector:

    @staticmethod
    def get_for_user(user):
        return (
            BuiltResume.objects.filter(user=user)
            .select_related("job_analysis__joinrise_job", "job_analysis__wwr_job", "template")
            .order_by("-created_at")
        )

    @staticmethod
    def get_completed_for_user(user):
        return BuiltResumeSelector.get_for_user(user).filter(status="completed")

    @staticmethod
    def get_unsent(user):
        """Completed resumes where email hasn't been sent yet."""
        return BuiltResumeSelector.get_completed_for_user(user).filter(email_sent=False)


class MailLogSelector:

    @staticmethod
    def get_for_user(user):
        return MailLog.objects.filter(user=user).order_by("-created_at")

    @staticmethod
    def get_failed(user):
        return MailLog.objects.filter(user=user, status="failed").order_by("-created_at")