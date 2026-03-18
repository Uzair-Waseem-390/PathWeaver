from rest_framework import serializers
from .models import Resume, ResumeData, ResumeVersion
from user.models import User
from user.selectors import UserSelector
import os


class ResumeDataSerializer(serializers.ModelSerializer):
    class Meta:
        model = ResumeData
        fields = [
            'id', 'full_name', 'email', 'phone', 'location', 'linkedin_url', 'github_url',
            'skills', 'total_experience_years', 'professional_summary',
            'education', 'experience', 'certifications', 'languages', 'projects',
            'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']


class ResumeListSerializer(serializers.ModelSerializer):
    """Lightweight serializer for resume list view"""
    structured_data = ResumeDataSerializer(read_only=True)
    user_email = serializers.CharField(source='user.email', read_only=True)
    
    class Meta:
        model = Resume
        fields = [
            'id', 'title', 'file_name', 'file_size', 'file_type',
            'is_active', 'is_processed', 'processing_status',
            'structured_data', 'user_email', 'uploaded_at'
        ]
        read_only_fields = ['id', 'file_name', 'file_size', 'file_type', 
                           'uploaded_at', 'processing_status']


class ResumeDetailSerializer(serializers.ModelSerializer):
    """Detailed serializer for single resume view"""
    structured_data = ResumeDataSerializer(read_only=True)
    user = serializers.CharField(source='user.email', read_only=True)
    
    class Meta:
        model = Resume
        fields = [
            'id', 'user', 'title', 'file', 'file_name', 'file_size', 'file_type',
            'is_active', 'is_processed', 'processing_status', 'processing_error',
            'processing_started_at', 'processing_completed_at',
            'structured_data', 'uploaded_at', 'updated_at'
        ]
        read_only_fields = ['id', 'user', 'file_name', 'file_size', 'file_type',
                           'is_processed', 'processing_status', 'processing_error',
                           'processing_started_at', 'processing_completed_at',
                           'uploaded_at', 'updated_at']


class ResumeUploadSerializer(serializers.ModelSerializer):
    file = serializers.FileField(required=True)
    
    class Meta:
        model = Resume
        fields = ['title', 'file']
    
    def validate_file(self, value):
        """Validate file type and size"""
        # Check file extension
        ext = os.path.splitext(value.name)[1].lower()
        if ext not in ['.pdf', '.docx']:
            raise serializers.ValidationError("Only PDF and DOCX files are supported.")
        
        # Check file size (10MB limit)
        if value.size > 10 * 1024 * 1024:
            raise serializers.ValidationError("File size cannot exceed 10MB.")
        
        return value
    
    def create(self, validated_data):
        user = self.context['request'].user
        
        # Check if this is the first resume for the user
        is_first_resume = not Resume.objects.filter(user=user).exists()
        
        # Create resume
        resume = Resume.objects.create(
            user=user,
            title=validated_data['title'],
            file=validated_data['file'],
            is_active=is_first_resume  # First resume is active by default
        )
        
        return resume


class ResumeUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Resume
        fields = ['title', 'is_active']


class ResumeReprocessSerializer(serializers.Serializer):
    """Serializer for reprocessing a resume"""
    resume_id = serializers.IntegerField(required=True)
    
    def validate_resume_id(self, value):
        """Validate that the resume exists and belongs to the user"""
        user = self.context['request'].user
        try:
            resume = Resume.objects.get(id=value, user=user)
        except Resume.DoesNotExist:
            raise serializers.ValidationError("Resume not found.")
        
        # Check if resume has a file
        if not resume.file:
            raise serializers.ValidationError("Resume file not found.")
        
        return value


class SetActiveResumeSerializer(serializers.Serializer):
    """Serializer for setting active resume"""
    resume_id = serializers.IntegerField(required=True)
    
    def validate_resume_id(self, value):
        """Validate that the resume exists and belongs to the user"""
        user = self.context['request'].user
        try:
            resume = Resume.objects.get(id=value, user=user)
        except Resume.DoesNotExist:
            raise serializers.ValidationError("Resume not found.")
        
        return value