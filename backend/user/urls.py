from django.urls import path
from . import views

app_name = 'user'

urlpatterns = [
    # Authentication
    path('register/', views.RegisterView.as_view(), name='register'),
    path('login/', views.LoginView.as_view(), name='login'),
    
    # Profile
    path('profile/', views.UserProfileView.as_view(), name='profile'),
    path('settings/', views.UserSettingsView.as_view(), name='settings'),
    
    # Gemini API
    path('validate-gemini-key/', views.ValidateGeminiKeyView.as_view(), name='validate-gemini-key'),
    
    # Resumes
    path('resumes/', views.ResumeListCreateView.as_view(), name='resume-list'),
    path('resumes/active/', views.ActiveResumeView.as_view(), name='resume-active'),
    path('resumes/<uuid:pk>/', views.ResumeDetailView.as_view(), name='resume-detail'),
    path('resumes/<uuid:pk>/set-active/', views.SetActiveResumeView.as_view(), name='resume-set-active'),
    
    # Activities
    path('activities/', views.UserActivityView.as_view(), name='activities'),
]