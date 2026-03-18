"""
mailer/models.py

Models:
  ResumeTemplate  — user-defined or built-in HTML/Jinja2 templates
  BuiltResume     — a PDF resume generated for a specific (user, job) pair
  MailLog         — tracks every email sent (for audit + status polling)
"""

import os
from django.db import models
from user.models import User
from jobs.models import JobAnalysis


class ResumeTemplate(models.Model):
    """
    An HTML/Jinja2 template used to render resumes.

    Two types:
      - builtin  : shipped with the app (cv.html, cv2.html)
      - custom   : uploaded / created by a specific user
    """

    TEMPLATE_TYPE_CHOICES = [
        ("builtin", "Built-in"),
        ("custom",  "Custom"),
    ]

    name         = models.CharField(max_length=100, help_text="Human-readable name, e.g. 'Modern Dark'")
    slug         = models.SlugField(max_length=100, unique=True, help_text="Used as filename, e.g. 'cv2'")
    template_type = models.CharField(max_length=10, choices=TEMPLATE_TYPE_CHOICES, default="builtin")

    # For custom templates — owned by a specific user
    # For builtin templates — owner is NULL
    owner        = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="custom_templates",
    )

    # Actual HTML/Jinja2 source stored in DB for custom templates.
    # Built-in templates live on disk; this field is blank for them.
    html_content = models.TextField(
        blank=True,
        help_text="Full Jinja2 HTML source (only for custom templates)",
    )

    # Description shown in the UI
    description  = models.TextField(blank=True)
    is_active    = models.BooleanField(default=True)

    created_at   = models.DateTimeField(auto_now_add=True)
    updated_at   = models.DateTimeField(auto_now=True)

    class Meta:
        db_table  = "resume_templates"
        ordering  = ["template_type", "name"]

    def __str__(self):
        return f"{self.name} ({self.template_type})"


class BuiltResume(models.Model):
    """
    A PDF resume built by the ResumeBuilder for a specific user × job pair.

    Stores the file path on disk so it can be:
      - served for download via the API
      - attached to the notification email
    """

    STATUS_CHOICES = [
        ("pending",    "Pending"),
        ("building",   "Building"),
        ("completed",  "Completed"),
        ("failed",     "Failed"),
    ]

    user          = models.ForeignKey(User, on_delete=models.CASCADE, related_name="built_resumes")
    job_analysis  = models.OneToOneField(
        JobAnalysis,
        on_delete=models.CASCADE,
        related_name="built_resume",
    )
    template      = models.ForeignKey(
        ResumeTemplate,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="built_resumes",
    )

    # File path relative to MEDIA_ROOT  (e.g. built_resumes/uzair/cv_20260317_120000.pdf)
    file_path     = models.CharField(max_length=500, blank=True, null=True)
    file_name     = models.CharField(max_length=255, blank=True, null=True)

    # Status
    status        = models.CharField(max_length=20, choices=STATUS_CHOICES, default="pending")
    error_message = models.TextField(blank=True, null=True)

    # Email sent?
    email_sent    = models.BooleanField(default=False)
    email_sent_at = models.DateTimeField(null=True, blank=True)

    # Timestamps
    created_at    = models.DateTimeField(auto_now_add=True)
    updated_at    = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "built_resumes"
        ordering = ["-created_at"]
        indexes  = [
            models.Index(fields=["user", "status"]),
            models.Index(fields=["created_at"]),
        ]

    def __str__(self):
        job = self.job_analysis.get_job()
        title = job.title if job else "Unknown Job"
        return f"{self.user.email} | {title} | {self.status}"

    def get_absolute_file_path(self):
        """Return the full OS path to the PDF file."""
        if not self.file_path:
            return None
        from django.conf import settings
        return os.path.join(settings.MEDIA_ROOT, self.file_path)


class MailLog(models.Model):
    """
    Audit log for every email dispatched by the mailer task.
    Lets the user see what was sent and when.
    """

    STATUS_CHOICES = [
        ("sent",    "Sent"),
        ("failed",  "Failed"),
        ("pending", "Pending"),
    ]

    user         = models.ForeignKey(User, on_delete=models.CASCADE, related_name="mail_logs")
    built_resume = models.ForeignKey(
        BuiltResume,
        on_delete=models.CASCADE,
        related_name="mail_logs",
        null=True,
        blank=True,
    )

    recipient    = models.EmailField()
    subject      = models.CharField(max_length=255)
    status       = models.CharField(max_length=10, choices=STATUS_CHOICES, default="pending")
    error_message = models.TextField(blank=True, null=True)

    sent_at      = models.DateTimeField(null=True, blank=True)
    created_at   = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "mail_logs"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.recipient} | {self.subject} | {self.status}"