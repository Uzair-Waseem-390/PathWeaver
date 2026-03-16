from django.urls import path
from . import views

urlpatterns = [
    # Resume list and upload
    path('', views.ResumeListView.as_view(), name='resume-list'),
    path('upload/', views.ResumeUploadView.as_view(), name='resume-upload'),
    path('active/', views.ActiveResumeView.as_view(), name='resume-active'),
    path('set-active/', views.SetActiveResumeView.as_view(), name='resume-set-active'),
    
    # Individual resume operations
    path('<int:pk>/', views.ResumeDetailView.as_view(), name='resume-detail'),
    path('<int:pk>/update/', views.ResumeUpdateView.as_view(), name='resume-update'),
    path('<int:pk>/delete/', views.ResumeDeleteView.as_view(), name='resume-delete'),
    path('<int:pk>/reprocess/', views.ResumeReprocessView.as_view(), name='resume-reprocess'),
    path('<int:pk>/data/', views.ResumeDataView.as_view(), name='resume-data'),
    path('<int:pk>/status/', views.ResumeProcessingStatusView.as_view(), name='resume-status'),
]