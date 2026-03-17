"""
jobs/management/commands/run_job_tasks.py

CLI to dispatch Celery tasks manually from the terminal.

Usage:
    python manage.py run_job_tasks              # respects 24h check
    python manage.py run_job_tasks --force      # skip 24h, run now
    python manage.py run_job_tasks --scraper joinrise
    python manage.py run_job_tasks --analysis-only
"""

import logging

from django.core.management.base import BaseCommand

from jobs.selectors import AnalysisLogSelector, ScraperLogSelector
from jobs.tasks import (
    run_job_analysis_task,
    run_joinrise_scraper_task,
    run_weworkremotely_scraper_task,
)

logger = logging.getLogger(__name__)


class Command(BaseCommand):
    help = "Dispatch job scraper and/or analysis Celery tasks (respects 24h cooldown)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--force",
            action="store_true",
            help="Ignore 24h cooldown and dispatch immediately.",
        )
        parser.add_argument(
            "--scraper-only",
            action="store_true",
            help="Only dispatch scraper tasks (skip analysis).",
        )
        parser.add_argument(
            "--analysis-only",
            action="store_true",
            help="Only dispatch analysis task (skip scrapers).",
        )
        parser.add_argument(
            "--scraper",
            default="all",
            choices=["joinrise", "weworkremotely", "all"],
            help="Which scraper to dispatch (default: all).",
        )

    def handle(self, *args, **options):
        force = options["force"]
        scraper_only = options["scraper_only"]
        analysis_only = options["analysis_only"]
        scraper = options["scraper"]

        self.stdout.write(self.style.MIGRATE_HEADING("PathWeaver — Job Task Dispatcher"))

        # ── Scrapers ───────────────────────────────────────────────
        if not analysis_only:
            if scraper in ("joinrise", "all"):
                if force or ScraperLogSelector.should_run_scraper("joinrise", hours=24):
                    t = run_joinrise_scraper_task.delay(force=force)
                    self.stdout.write(
                        self.style.SUCCESS(f"  ✅ JoinRise task dispatched → {t.id}")
                    )
                else:
                    self.stdout.write(
                        self.style.WARNING("  ✗  JoinRise skipped (ran < 24h ago). Use --force to override.")
                    )

            if scraper in ("weworkremotely", "all"):
                if force or ScraperLogSelector.should_run_scraper("weworkremotely", hours=24):
                    t = run_weworkremotely_scraper_task.delay(force=force)
                    self.stdout.write(
                        self.style.SUCCESS(f"  ✅ WWR task dispatched → {t.id}")
                    )
                else:
                    self.stdout.write(
                        self.style.WARNING("  ✗  WWR skipped (ran < 24h ago). Use --force to override.")
                    )

        # ── Analysis ───────────────────────────────────────────────
        if not scraper_only:
            if force or AnalysisLogSelector.should_run_analysis(hours=24):
                t = run_job_analysis_task.delay(force=force)
                self.stdout.write(
                    self.style.SUCCESS(f"  ✅ Analysis task dispatched → {t.id}")
                )
            else:
                self.stdout.write(
                    self.style.WARNING("  ✗  Analysis skipped (ran < 24h ago). Use --force to override.")
                )

        self.stdout.write("\nPoll task status:")
        self.stdout.write("  GET /api/jobs/task-status/<task_id>/")