"""
mailer/apps.py

Seeds all 4 built-in templates (cv, cv2, cv3, cv4) into the DB on first startup.
Safe to run multiple times — uses get_or_create so no duplicates.
"""

import logging
import sys

from django.apps import AppConfig

logger = logging.getLogger(__name__)

_SKIP_COMMANDS  = {"migrate", "makemigrations", "collectstatic", "test", "shell", "dbshell"}
_CELERY_SIGNALS = {"worker", "beat", "inspect", "control", "events"}

# All 4 built-in templates — add more here as you create new ones
BUILTIN_TEMPLATES = [
    {
        "slug":        "cv",
        "name":        "Classic",
        "description": "Clean, traditional layout with categorised skills table.",
    },
    {
        "slug":        "cv2",
        "name":        "Modern Blue",
        "description": "Modern layout with skill tags and blue accent colours.",
    },
    {
        "slug":        "cv3",
        "name":        "Template 3",
        "description": "Third built-in template (cv3.html).",
    },
    {
        "slug":        "cv4",
        "name":        "Template 4",
        "description": "Fourth built-in template (cv4.html).",
    },
]


class MailerConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "mailer"

    def ready(self):
        if len(sys.argv) > 1 and sys.argv[1] in _SKIP_COMMANDS:
            return
        if len(sys.argv) > 1 and sys.argv[1] in _CELERY_SIGNALS:
            return
        try:
            _seed_builtin_templates()
        except Exception as e:
            logger.warning(f"Template seeding failed (non-fatal): {e}")


def _seed_builtin_templates():
    from mailer.models import ResumeTemplate

    for tmpl in BUILTIN_TEMPLATES:
        obj, created = ResumeTemplate.objects.get_or_create(
            slug=tmpl["slug"],
            defaults={
                "name":          tmpl["name"],
                "template_type": "builtin",
                "description":   tmpl["description"],
                "is_active":     True,
                "html_content":  "",   # file lives on disk
            },
        )
        if created:
            logger.info(f"Seeded builtin template: {tmpl['slug']}")