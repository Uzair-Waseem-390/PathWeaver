import uuid
from django.db import models
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.core.validators import FileExtensionValidator
from django.utils import timezone
from cryptography.fernet import Fernet
from django.conf import settings
import google.generativeai as genai
from google.api_core import exceptions

fernet = Fernet(settings.FERNET_KEY.encode())

# Standalone validation function (your working code)
def validate_gemini_key(api_key: str) -> tuple[bool, str]:
    """
    Attempts to list models to verify if the API key is valid.
    Returns (True, "Valid") if valid, (False, error_message) otherwise.
    """
    if not api_key:
        return False, "No API key provided"
    
    try:
        genai.configure(api_key=api_key)
        # Attempt a simple API call
        for model in genai.list_models():
            return True, "API key is valid"
        return False, "No models found"
    except exceptions.Unauthenticated:
        return False, "The provided API key is invalid"
    except exceptions.InvalidArgument:
        return False, "Invalid arguments or poorly formatted key"
    except Exception as e:
        return False, f"An unexpected error occurred: {str(e)}"

def encrypt_api_key(api_key: str) -> str:
    """Encrypt API key using Fernet"""
    return fernet.encrypt(api_key.encode()).decode()

def decrypt_api_key(encrypted_key: str) -> str:
    """Decrypt API key using Fernet"""
    return fernet.decrypt(encrypted_key.encode()).decode()


class UserManager(BaseUserManager):
    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError('The Email field must be set')
        email = self.normalize_email(email)
        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user
    
    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        extra_fields.setdefault('is_active', True)
        
        if extra_fields.get('is_staff') is not True:
            raise ValueError('Superuser must have is_staff=True.')
        if extra_fields.get('is_superuser') is not True:
            raise ValueError('Superuser must have is_superuser=True.')
        
        return self.create_user(email, password, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(unique=True, db_index=True)
    full_name = models.CharField(max_length=255, blank=True)
    
    # Job preferences
    city = models.CharField(max_length=100, blank=True)
    country = models.CharField(max_length=100, blank=True)
    keywords = models.JSONField(default=list, help_text="List of job search keywords")
    
    # Gemini API key (encrypted)
    _gemini_api_key = models.TextField(db_column='gemini_api_key', blank=True)
    
    # Scraping preferences
    scraping_frequency = models.IntegerField(
        default=60, 
        help_text="Scraping frequency in minutes"
    )
    job_freshness_hours = models.IntegerField(
        default=24,
        help_text="Only fetch jobs posted within this many hours"
    )
    
    # Status flags
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    date_joined = models.DateTimeField(default=timezone.now)
    last_active = models.DateTimeField(null=True, blank=True)
    
    objects = UserManager()
    
    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = []
    
    class Meta:
        db_table = 'user'
        indexes = [
            models.Index(fields=['email']),
            models.Index(fields=['city', 'country']),
        ]
    
    def __str__(self):
        return self.email
    
    @property
    def gemini_api_key(self):
        """Decrypt and return the Gemini API key"""
        if self._gemini_api_key:
            try:
                return decrypt_api_key(self._gemini_api_key)
            except Exception:
                return None
        return None
    
    @gemini_api_key.setter
    def gemini_api_key(self, value):
        """Encrypt and store the Gemini API key"""
        if value:
            self._gemini_api_key = encrypt_api_key(value)
        else:
            self._gemini_api_key = ''
    
    def validate_stored_gemini_key(self) -> tuple[bool, str]:
        """
        Validates the stored Gemini API key.
        Returns (is_valid, error_message)
        """
        if not self._gemini_api_key:
            return False, "No API key stored"
        
        api_key = self.gemini_api_key
        if not api_key:
            return False, "Failed to decrypt API key"
        
        # Use the standalone validation function
        return validate_gemini_key(api_key)


class Resume(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='resumes')
    title = models.CharField(max_length=255, help_text="e.g., Software Engineer Resume 2024")
    file = models.FileField(
        upload_to='resumes/%Y/%m/%d/',
        validators=[FileExtensionValidator(allowed_extensions=['pdf', 'docx'])]
    )
    is_active = models.BooleanField(default=False)
    
    # Parsed data (stored as JSON)
    parsed_data = models.JSONField(default=dict, help_text="Structured resume data")
    
    # Metadata
    uploaded_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    file_size = models.IntegerField(help_text="File size in bytes", null=True)
    file_hash = models.CharField(max_length=64, help_text="SHA-256 hash for deduplication")
    
    class Meta:
        db_table = 'resume'
        ordering = ['-is_active', '-uploaded_at']
        unique_together = ['user', 'file_hash']
    
    def __str__(self):
        return f"{self.user.email} - {self.title}"
    
    def save(self, *args, **kwargs):
        if self.file:
            self.file_size = self.file.size
        super().save(*args, **kwargs)


class UserActivity(models.Model):
    """Track user activities for analytics"""
    ACTIVITY_TYPES = [
        ('login', 'Login'),
        ('resume_upload', 'Resume Upload'),
        ('scraper_trigger', 'Manual Scraper Trigger'),
        ('job_view', 'Job View'),
        ('job_apply', 'Job Apply'),
        ('settings_update', 'Settings Update'),
    ]
    
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='activities')
    activity_type = models.CharField(max_length=50, choices=ACTIVITY_TYPES)
    metadata = models.JSONField(default=dict)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        db_table = 'user_activity'
        indexes = [
            models.Index(fields=['user', '-created_at']),
            models.Index(fields=['activity_type', '-created_at']),
        ]
        ordering = ['-created_at']