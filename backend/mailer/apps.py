"""
mailer/apps.py

Seeds the two built-in templates (cv.html, cv2.html) into the DB
on first startup so users can pick them from the API.
"""

import logging
import sys

from django.apps import AppConfig

logger = logging.getLogger(__name__)

_SKIP_COMMANDS = {"migrate", "makemigrations", "collectstatic", "test", "shell"}
_CELERY_SIGNALS = {"worker", "beat", "inspect", "control"}


class MailerConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "mailer"

    def ready(self):
        if len(sys.argv) > 1 and sys.argv[1] in _SKIP_COMMANDS:
            return
        if len(sys.argv) > 1 and sys.argv[1] in _CELERY_SIGNALS:
            return

        try:
            self._seed_builtin_templates()
        except Exception as e:
            logger.warning(f"Template seeding failed (non-fatal): {e}")

    @staticmethod
    def _seed_builtin_templates():
        from mailer.models import ResumeTemplate

        BUILTINS = [
            {
                "name":        "Classic (cv.html)",
                "slug":        "cv",
                "description": "Clean, traditional layout with categorised skills.",
            },
            {
                "name":        "Modern (cv2.html)",
                "slug":        "cv2",
                "description": "Modern two-column layout with skill tags and blue accents.",
            },
        ]

        for tmpl in BUILTINS:
            ResumeTemplate.objects.get_or_create(
                slug=tmpl["slug"],
                defaults={
                    "name":          tmpl["name"],
                    "template_type": "builtin",
                    "description":   tmpl["description"],
                    "is_active":     True,
                    "html_content":  "",  # builtin templates live on disk
                },
            )
        logger.info("Built-in resume templates seeded.")