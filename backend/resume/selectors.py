from django.shortcuts import get_object_or_404
from django.db.models import Q
from .models import Resume, ResumeData


class ResumeSelector:
    """Handle all database queries for Resume model"""
    
    @staticmethod
    def get_resume_by_id(resume_id, user=None):
        """Get resume by ID, optionally filtered by user"""
        queryset = Resume.objects.all()
        if user:
            queryset = queryset.filter(user=user)
        return get_object_or_404(queryset, id=resume_id)
    
    @staticmethod
    def get_user_resumes(user):
        """Get all resumes for a user"""
        return Resume.objects.filter(user=user).select_related('structured_data')
    
    @staticmethod
    def get_active_resume(user):
        """Get active resume for a user"""
        try:
            return Resume.objects.get(user=user, is_active=True)
        except Resume.DoesNotExist:
            return None
    
    @staticmethod
    def get_processed_resumes(user):
        """Get only processed resumes"""
        return Resume.objects.filter(
            user=user, 
            is_processed=True,
            processing_status='completed'
        ).select_related('structured_data')
    
    @staticmethod
    def get_pending_resumes():
        """Get resumes pending processing"""
        return Resume.objects.filter(
            Q(processing_status='pending') | 
            Q(processing_status='failed')
        ).select_related('user')


class ResumeDataSelector:
    """Handle all database queries for ResumeData model"""
    
    @staticmethod
    def get_data_by_resume(resume_id):
        """Get structured data for a resume"""
        try:
            return ResumeData.objects.get(resume_id=resume_id)
        except ResumeData.DoesNotExist:
            return None
    
    @staticmethod
    def get_data_by_user(user):
        """Get structured data for all resumes of a user"""
        return ResumeData.objects.filter(resume__user=user).select_related('resume')