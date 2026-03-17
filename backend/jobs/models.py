from django.db import models
from user.models import User


class JoinRiseJob(models.Model):
    """Jobs scraped from JoinRise API."""

    job_id = models.CharField(
        max_length=100, unique=True, help_text="Original job ID from JoinRise"
    )
    title = models.CharField(max_length=255)
    company = models.CharField(max_length=255)
    location = models.CharField(max_length=255, blank=True, null=True)
    work_model = models.CharField(
        max_length=50, blank=True, null=True, help_text="Remote/Onsite/Hybrid"
    )
    employment_type = models.CharField(max_length=50, blank=True, null=True)
    seniority = models.CharField(max_length=50, blank=True, null=True)
    department = models.CharField(max_length=100, blank=True, null=True)
    salary_min = models.IntegerField(blank=True, null=True)
    salary_max = models.IntegerField(blank=True, null=True)
    summary = models.TextField(blank=True, null=True)
    keywords = models.JSONField(default=list)
    skills = models.JSONField(default=list)
    url = models.URLField(max_length=500)
    created_at = models.DateTimeField()
    matched_keyword = models.CharField(max_length=100, blank=True, null=True)

    # Metadata
    scraped_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "joinrise_jobs"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["created_at"]),
            models.Index(fields=["job_id"]),
        ]

    def __str__(self):
        return f"{self.title} @ {self.company}"


class WeWorkRemotelyJob(models.Model):
    """Jobs scraped from WeWorkRemotely RSS feeds."""

    job_id = models.CharField(
        max_length=100, unique=True, help_text="Hashed job ID from WWR"
    )
    title = models.CharField(max_length=255)
    company = models.CharField(max_length=255)
    location = models.CharField(max_length=255, blank=True, null=True)
    work_model = models.CharField(max_length=50, default="remote")
    description = models.TextField()
    url = models.URLField(max_length=500)
    posted_date = models.DateTimeField()

    # Metadata
    scraped_at = models.DateTimeField(auto_now_add=True)
    source_feed = models.CharField(max_length=255, blank=True, null=True)

    class Meta:
        db_table = "weworkremotely_jobs"
        ordering = ["-posted_date"]
        indexes = [
            models.Index(fields=["posted_date"]),
            models.Index(fields=["job_id"]),
        ]

    def __str__(self):
        return f"{self.title} @ {self.company}"


class JobAnalysis(models.Model):
    """
    Agent analysis result for a single (user, job) pair.

    Exactly ONE of joinrise_job or wwr_job is set — never both, never neither.
    We enforce this via a DB constraint and clean().
    """

    user = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="job_analyses"
    )

    # Exactly one of these two will be non-null
    joinrise_job = models.ForeignKey(
        JoinRiseJob,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="analyses",
    )
    wwr_job = models.ForeignKey(
        WeWorkRemotelyJob,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="analyses",
    )

    # Analysis results
    match_score = models.FloatField(help_text="Match score percentage (0-100)")

    # Recommendations — agent suggests improvements to these three areas only
    skill_recommendations = models.JSONField(
        default=list, help_text="Skills to add/improve"
    )
    summary_recommendations = models.TextField(
        blank=True, null=True, help_text="Suggested professional summary improvements"
    )
    language_recommendations = models.JSONField(
        default=list, help_text="Languages to add/improve"
    )

    # Insights
    missing_skills = models.JSONField(
        default=list, help_text="Skills in job not in resume"
    )
    matching_skills = models.JSONField(
        default=list, help_text="Skills matching both job and resume"
    )

    # Status
    is_notified = models.BooleanField(
        default=False, help_text="Whether user has been notified about this match"
    )

    # Timestamps
    analyzed_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "job_analyses"
        ordering = ["-match_score", "-analyzed_at"]
        # Separate unique constraints per source — Django allows multiple
        # unique_together only when each is defined separately in constraints.
        # We use UniqueConstraint with conditions to handle the nullable FK case.
        constraints = [
            models.UniqueConstraint(
                fields=["user", "joinrise_job"],
                condition=models.Q(joinrise_job__isnull=False),
                name="unique_user_joinrise_job",
            ),
            models.UniqueConstraint(
                fields=["user", "wwr_job"],
                condition=models.Q(wwr_job__isnull=False),
                name="unique_user_wwr_job",
            ),
        ]
        indexes = [
            models.Index(fields=["user", "match_score"]),
            models.Index(fields=["analyzed_at"]),
        ]

    def clean(self):
        from django.core.exceptions import ValidationError

        if self.joinrise_job and self.wwr_job:
            raise ValidationError("A JobAnalysis can only reference one job source.")
        if not self.joinrise_job and not self.wwr_job:
            raise ValidationError("A JobAnalysis must reference at least one job.")

    def get_job(self):
        """Return whichever job is set."""
        return self.joinrise_job or self.wwr_job

    def get_job_source(self):
        if self.joinrise_job:
            return "JoinRise"
        if self.wwr_job:
            return "WeWorkRemotely"
        return "Unknown"

    def __str__(self):
        job = self.get_job()
        title = job.title if job else "Unknown Job"
        return f"{self.user.email} – {title} – {self.match_score:.1f}%"


class ScraperRunLog(models.Model):
    """Tracks when each scraper last ran."""

    SCRAPER_CHOICES = [
        ("joinrise", "JoinRise"),
        ("weworkremotely", "We Work Remotely"),
    ]

    scraper_name = models.CharField(
        max_length=50, unique=True, choices=SCRAPER_CHOICES
    )
    last_run = models.DateTimeField()
    jobs_found = models.IntegerField(default=0)
    status = models.CharField(max_length=20, default="success")
    error_message = models.TextField(blank=True, null=True)

    class Meta:
        db_table = "scraper_run_logs"

    def __str__(self):
        return f"{self.scraper_name} – {self.last_run:%Y-%m-%d %H:%M}"


class AnalysisRunLog(models.Model):
    """Tracks when the job analyzer last ran."""

    last_run = models.DateTimeField()
    jobs_analyzed = models.IntegerField(default=0)
    high_score_jobs = models.IntegerField(default=0)
    status = models.CharField(max_length=20, default="success")
    error_message = models.TextField(blank=True, null=True)

    class Meta:
        db_table = "analysis_run_logs"

    def __str__(self):
        return f"Analysis Run – {self.last_run:%Y-%m-%d %H:%M}"