from datetime import timedelta

from django.utils import timezone

from .models import (
    AnalysisRunLog,
    JobAnalysis,
    JoinRiseJob,
    ScraperRunLog,
    WeWorkRemotelyJob,
)


class JoinRiseJobSelector:
    """DB queries for JoinRiseJob."""

    @staticmethod
    def get_recent_jobs(hours: int = 24):
        cutoff = timezone.now() - timedelta(hours=hours)
        return JoinRiseJob.objects.filter(scraped_at__gte=cutoff)

    @staticmethod
    def get_unanalyzed_jobs(user, hours: int = 24):
        """Jobs from the last `hours` hours that have NOT been analyzed for this user."""
        cutoff = timezone.now() - timedelta(hours=hours)
        analyzed_ids = JobAnalysis.objects.filter(
            user=user, joinrise_job__isnull=False
        ).values_list("joinrise_job_id", flat=True)

        return JoinRiseJob.objects.filter(scraped_at__gte=cutoff).exclude(
            id__in=analyzed_ids
        )

    @staticmethod
    def get_all(order_by: str = "-created_at"):
        return JoinRiseJob.objects.all().order_by(order_by)


class WeWorkRemotelyJobSelector:
    """DB queries for WeWorkRemotelyJob."""

    @staticmethod
    def get_recent_jobs(hours: int = 24):
        cutoff = timezone.now() - timedelta(hours=hours)
        return WeWorkRemotelyJob.objects.filter(scraped_at__gte=cutoff)

    @staticmethod
    def get_unanalyzed_jobs(user, hours: int = 24):
        """Jobs from the last `hours` hours that have NOT been analyzed for this user."""
        cutoff = timezone.now() - timedelta(hours=hours)
        analyzed_ids = JobAnalysis.objects.filter(
            user=user, wwr_job__isnull=False
        ).values_list("wwr_job_id", flat=True)

        return WeWorkRemotelyJob.objects.filter(scraped_at__gte=cutoff).exclude(
            id__in=analyzed_ids
        )

    @staticmethod
    def get_all(order_by: str = "-posted_date"):
        return WeWorkRemotelyJob.objects.all().order_by(order_by)


class JobAnalysisSelector:
    """DB queries for JobAnalysis."""

    @staticmethod
    def get_for_user(user):
        return (
            JobAnalysis.objects.filter(user=user)
            .select_related("joinrise_job", "wwr_job")
            .order_by("-match_score", "-analyzed_at")
        )

    @staticmethod
    def get_high_score(user, threshold: float = 80.0):
        return (
            JobAnalysis.objects.filter(user=user, match_score__gte=threshold)
            .select_related("joinrise_job", "wwr_job")
            .order_by("-match_score", "-analyzed_at")
        )


class ScraperLogSelector:
    """DB queries for ScraperRunLog."""

    @staticmethod
    def get_last_run(scraper_name: str):
        try:
            return ScraperRunLog.objects.get(scraper_name=scraper_name).last_run
        except ScraperRunLog.DoesNotExist:
            return None

    @staticmethod
    def should_run_scraper(scraper_name: str, hours: int = 24) -> bool:
        last_run = ScraperLogSelector.get_last_run(scraper_name)
        if not last_run:
            return True
        return timezone.now() - last_run > timedelta(hours=hours)


class AnalysisLogSelector:
    """DB queries for AnalysisRunLog."""

    @staticmethod
    def get_last_run():
        try:
            return AnalysisRunLog.objects.latest("last_run").last_run
        except AnalysisRunLog.DoesNotExist:
            return None

    @staticmethod
    def should_run_analysis(hours: int = 24) -> bool:
        last_run = AnalysisLogSelector.get_last_run()
        if not last_run:
            return True
        return timezone.now() - last_run > timedelta(hours=hours)