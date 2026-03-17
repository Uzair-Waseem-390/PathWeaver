from django.urls import path

from . import views

urlpatterns = [
    # ── Job listings (auto-dispatch scraper if 24h elapsed) ────────────────
    path("joinrise/recent/", views.RecentJoinRiseJobsView.as_view(), name="joinrise-recent"),
    path("wwr/recent/", views.RecentWeWorkRemotelyJobsView.as_view(), name="wwr-recent"),

    # ── Job analyses ───────────────────────────────────────────────────────
    path("analyses/", views.UserJobAnalysesView.as_view(), name="job-analyses"),
    path("analyses/high-score/", views.HighScoreJobsView.as_view(), name="high-score-jobs"),
    path("analyses/<int:pk>/", views.JobAnalysisDetailView.as_view(), name="analysis-detail"),

    # ── Manual triggers (instant 202 + task_id) ────────────────────────────
    path("trigger-scraper/", views.ManualScraperTriggerView.as_view(), name="trigger-scraper"),
    path("trigger-analysis/", views.ManualAnalysisTriggerView.as_view(), name="trigger-analysis"),

    # ── Task status polling ────────────────────────────────────────────────
    path("task-status/<str:task_id>/", views.TaskStatusView.as_view(), name="task-status"),

    # ── Overall status dashboard ───────────────────────────────────────────
    path("status/", views.ScraperStatusView.as_view(), name="scraper-status"),
]