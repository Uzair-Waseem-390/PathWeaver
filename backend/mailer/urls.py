from django.urls import path
from . import views

urlpatterns = [
    # ── Templates ──────────────────────────────────────────────────────────
    path("templates/",
         views.ResumeTemplateListCreateView.as_view(),
         name="template-list-create"),

    path("templates/my-preference/",
         views.MyTemplatePreferenceView.as_view(),
         name="template-my-preference"),

    path("templates/<int:pk>/",
         views.ResumeTemplateDetailView.as_view(),
         name="template-detail"),

    path("templates/<int:pk>/activate/",
         views.ActivateTemplateView.as_view(),
         name="template-activate"),

    # ── Built Resumes ───────────────────────────────────────────────────────
    path("built-resumes/",
         views.BuiltResumeListView.as_view(),
         name="built-resume-list"),

    path("built-resumes/<int:pk>/",
         views.BuiltResumeDetailView.as_view(),
         name="built-resume-detail"),

    path("built-resumes/<int:pk>/download/",
         views.BuiltResumeDownloadView.as_view(),
         name="built-resume-download"),

    path("built-resumes/<int:pk>/resend/",
         views.ResendEmailView.as_view(),
         name="built-resume-resend"),

    # ── Manual Triggers — by specific ID ───────────────────────────────────
    path("trigger-build/<int:analysis_id>/",
         views.ManualBuildResumeView.as_view(),
         name="trigger-build"),

    path("trigger-mail/<int:built_resume_id>/",
         views.ManualSendMailView.as_view(),
         name="trigger-mail"),

    # ── Manual Triggers — convenience (no ID needed, just press the button) ─
    path("trigger-build-latest/",
         views.ManualBuildLatestView.as_view(),
         name="trigger-build-latest"),

    path("trigger-mail-latest/",
         views.ManualSendMailLatestView.as_view(),
         name="trigger-mail-latest"),

    # ── Task Status ─────────────────────────────────────────────────────────
    path("task-status/<str:task_id>/",
         views.MailerTaskStatusView.as_view(),
         name="mailer-task-status"),

    # ── Mail Logs ───────────────────────────────────────────────────────────
    path("mail-logs/",
         views.MailLogListView.as_view(),
         name="mail-logs"),
]