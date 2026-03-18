from .models import BuiltResume, MailLog, ResumeTemplate, UserTemplatePreference


class ResumeTemplateSelector:

    @staticmethod
    def get_available_for_user(user):
        """All builtin templates + user's own custom templates."""
        builtin = ResumeTemplate.objects.filter(template_type="builtin", is_active=True)
        custom  = ResumeTemplate.objects.filter(owner=user, template_type="custom")
        return (builtin | custom).distinct().order_by("template_type", "name")

    @staticmethod
    def get_user_preferred(user):
        """Return the user's saved preferred template, or None."""
        try:
            pref = UserTemplatePreference.objects.select_related("template").get(user=user)
            return pref.template if pref.template and pref.template.is_active else None
        except UserTemplatePreference.DoesNotExist:
            return None

    @staticmethod
    def set_user_preferred(user, template):
        """Save or update the user's preferred template."""
        UserTemplatePreference.objects.update_or_create(
            user=user,
            defaults={"template": template},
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
    def get_latest_completed(user):
        return (
            BuiltResume.objects.filter(user=user, status="completed")
            .select_related("job_analysis__joinrise_job", "job_analysis__wwr_job")
            .order_by("-created_at")
            .first()
        )

    @staticmethod
    def get_unsent_completed(user):
        """Completed resumes where email hasn't been sent yet."""
        return (
            BuiltResume.objects.filter(user=user, status="completed", email_sent=False)
            .select_related("job_analysis__joinrise_job", "job_analysis__wwr_job")
            .order_by("-created_at")
        )


class MailLogSelector:

    @staticmethod
    def get_for_user(user):
        return MailLog.objects.filter(user=user).order_by("-created_at")

    @staticmethod
    def get_failed(user):
        return MailLog.objects.filter(user=user, status="failed").order_by("-created_at")