from django.db import models
from django.contrib.postgres.fields import JSONField
from user.models import User
import os


class Resume(models.Model):
    """Main Resume model"""
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='resumes')
    title = models.CharField(max_length=255, help_text="Resume title (e.g., 'Software Engineer Resume')")
    file = models.FileField(upload_to='resumes/%Y/%m/%d/')
    file_name = models.CharField(max_length=255)
    file_size = models.IntegerField(help_text="File size in bytes")
    file_type = models.CharField(max_length=10, choices=[('pdf', 'PDF'), ('docx', 'DOCX')])
    
    # Status tracking
    is_active = models.BooleanField(default=False, help_text="Only one resume can be active at a time")
    is_processed = models.BooleanField(default=False, help_text="Whether the reader agent has processed this resume")
    
    # Processing metadata
    processing_status = models.CharField(
        max_length=20,
        choices=[
            ('pending', 'Pending'),
            ('processing', 'Processing'),
            ('completed', 'Completed'),
            ('failed', 'Failed')
        ],
        default='pending'
    )
    processing_error = models.TextField(blank=True, null=True)
    processing_started_at = models.DateTimeField(null=True, blank=True)
    processing_completed_at = models.DateTimeField(null=True, blank=True)
    
    # Timestamps
    uploaded_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = 'resumes'
        ordering = ['-is_active', '-uploaded_at']
        indexes = [
            models.Index(fields=['user', 'is_active']),
            models.Index(fields=['user', 'processing_status']),
        ]
    
    def __str__(self):
        return f"{self.title} - {self.user.email}"
    
    def save(self, *args, **kwargs):
        """Override save to handle file metadata and active status"""
        if not self.pk and self.file:  # New instance
            # Set file metadata
            self.file_name = os.path.basename(self.file.name)
            self.file_size = self.file.size
            self.file_type = 'pdf' if self.file.name.lower().endswith('.pdf') else 'docx'
        
        super().save(*args, **kwargs)
    
    def delete(self, *args, **kwargs):
        """Delete file from storage when model is deleted"""
        if self.file:
            if os.path.isfile(self.file.path):
                os.remove(self.file.path)
        super().delete(*args, **kwargs)


class ResumeData(models.Model):
    """Structured data extracted from resume by reader agent"""
    resume = models.OneToOneField(Resume, on_delete=models.CASCADE, related_name='structured_data')
    
    # Contact Information
    full_name = models.CharField(max_length=255, blank=True, null=True)
    email = models.EmailField(blank=True, null=True)
    phone = models.CharField(max_length=50, blank=True, null=True)
    location = models.CharField(max_length=255, blank=True, null=True)
    linkedin_url = models.URLField(blank=True, null=True)
    github_url =  models.URLField(blank=True, null=True)
    
    # Professional Information
    skills = models.JSONField(default=list, help_text="List of skills extracted from resume")
    total_experience_years = models.FloatField(null=True, blank=True)
    professional_summary = models.TextField(blank=True, null=True)
    
    # Education
    education = models.JSONField(default=list, help_text="List of education entries")
    
    # Experience
    experience = models.JSONField(default=list, help_text="List of work experience entries")
    
    # Additional Information
    certifications = models.JSONField(default=list)
    languages = models.JSONField(default=list)
    projects = models.JSONField(default=list)
    
    # Raw data for reference
    raw_extracted_text = models.TextField(blank=True, null=True, help_text="Raw text extracted from resume")
    
    # Metadata
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = 'resume_data'
        verbose_name_plural = 'Resume Data'
    
    def __str__(self):
        return f"Data for {self.resume.title}"


class ResumeVersion(models.Model):
    """Track different versions of resumes"""
    resume = models.ForeignKey(Resume, on_delete=models.CASCADE, related_name='versions')
    version_number = models.IntegerField()
    file = models.FileField(upload_to='resume_versions/%Y/%m/%d/')
    change_note = models.TextField(blank=True, null=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        db_table = 'resume_versions'
        ordering = ['-version_number']
        unique_together = ['resume', 'version_number']
    
    def __str__(self):
        return f"{self.resume.title} - v{self.version_number}"