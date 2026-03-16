from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from . import views

urlpatterns = [
    # Authentication
    path('register/', views.UserRegistrationView.as_view(), name='user-register'),
    path('login/', views.UserLoginView.as_view(), name='user-login'),
    path('logout/', views.UserLogoutView.as_view(), name='user-logout'),
    path('token/refresh/', TokenRefreshView.as_view(), name='token-refresh'),
    
    # User management
    path('me/', views.UserDetailView.as_view(), name='user-detail'),
    path('me/update/', views.UserUpdateView.as_view(), name='user-update'),
    path('me/delete/', views.UserDeleteView.as_view(), name='user-delete'),
    path('me/change-password/', views.ChangePasswordView.as_view(), name='change-password'),
    path('me/profile/', views.UserProfileView.as_view(), name='user-profile'),
    path('me/preferences/', views.UserPreferencesView.as_view(), name='user-preferences'),
]