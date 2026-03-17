"""
jobs/apps.py

Windows-safe auto-dispatch on Django startup.

With CELERY_WORKER_POOL = "solo" (Windows), we must NOT dispatch tasks
from AppConfig.ready() inside the worker process itself (it would deadlock).

We only dispatch from the Django web process (runserver / gunicorn),
not from the Celery worker process. We detect this by checking sys.argv.
"""

import logging
import sys

from django.apps import AppConfig

logger = logging.getLogger(__name__)

# Commands that should never trigger scrapers
_SKIP_COMMANDS = {
    "migrate", "makemigrations", "collectstatic",
    "test", "shell", "createsuperuser", "dbshell",
    "run_job_tasks",
}

# Celery worker process names — do NOT dispatch inside these
_CELERY_ARGV_SIGNALS = {"worker", "beat", "inspect", "control", "events"}


def _is_celery_worker() -> bool:
    """Return True if we're running inside a Celery worker process."""
    return bool(sys.argv) and any(
        arg in _CELERY_ARGV_SIGNALS for arg in sys.argv
    )


class JobsConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "jobs"

    def ready(self):
        # Skip during management commands that don't serve HTTP
        if len(sys.argv) > 1 and sys.argv[1] in _SKIP_COMMANDS:
            return

        # CRITICAL for Windows solo pool:
        # Do NOT dispatch tasks from inside the Celery worker process.
        # The worker will deadlock waiting for itself to finish.
        if _is_celery_worker():
            return

        try:
            from jobs.selectors import ScraperLogSelector
            from jobs.tasks import (
                run_joinrise_scraper_task,
                run_weworkremotely_scraper_task,
            )

            dispatched = []

            if ScraperLogSelector.should_run_scraper("joinrise", hours=24):
                task = run_joinrise_scraper_task.apply_async(countdown=2)
                dispatched.append(f"joinrise={task.id}")

            if ScraperLogSelector.should_run_scraper("weworkremotely", hours=24):
                task = run_weworkremotely_scraper_task.apply_async(countdown=2)
                dispatched.append(f"wwr={task.id}")

            if dispatched:
                logger.info(f"App startup: dispatched tasks → {', '.join(dispatched)}")
            else:
                logger.info("App startup: all scrapers ran recently, nothing dispatched.")

        except Exception as e:
            # Never block server startup because of a scraper issue
            logger.warning(f"App startup task dispatch failed (non-fatal): {e}")