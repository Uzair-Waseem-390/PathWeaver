from django.shortcuts import get_object_or_404
from django.core.exceptions import ObjectDoesNotExist
from .models import User, UserProfile


class UserSelector:
    """Handle all database queries for User model"""
    
    @staticmethod
    def get_user_by_id(user_id):
        """Get user by ID or return 404"""
        return get_object_or_404(User, id=user_id)
    
    @staticmethod
    def get_user_by_email(email):
        """Get user by email"""
        try:
            return User.objects.get(email=email)
        except User.DoesNotExist:
            return None
    
    @staticmethod
    def get_all_users():
        """Get all users (for admin purposes)"""
        return User.objects.all().order_by('-created_at')
    
    @staticmethod
    def get_active_users():
        """Get only active users"""
        return User.objects.filter(is_active=True)
    
    @staticmethod
    def get_users_with_api_key():
        """Get users who have set their Gemini API key"""
        return User.objects.exclude(_gemini_api_key='')
    
    @staticmethod
    def get_user_preferences(user_id):
        """Get user preferences (city, country, keywords)"""
        user = UserSelector.get_user_by_id(user_id)
        return {
            'city': user.city,
            'country': user.country,
            'keywords': user.keywords,
            'scraping_frequency': user.scraping_frequency,
            'job_freshness_hours': user.job_freshness_hours
        }


class UserProfileSelector:
    """Handle all database queries for UserProfile model"""
    
    @staticmethod
    def get_profile_by_user_id(user_id):
        """Get profile by user ID"""
        try:
            return UserProfile.objects.get(user_id=user_id)
        except UserProfile.DoesNotExist:
            return None
    
    @staticmethod
    def get_profile_with_user(profile_id):
        """Get profile with related user data"""
        return get_object_or_404(
            UserProfile.objects.select_related('user'), 
            id=profile_id
        )