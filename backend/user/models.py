from django.db import models
from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.core.validators import MinLengthValidator
from .utils import encrypt_api_key, decrypt_api_key


class UserManager(BaseUserManager):
    """Custom user manager where email is the unique identifier"""
    
    def create_user(self, email, password=None, **extra_fields):
        """Create and save a regular user with the given email and password."""
        if not email:
            raise ValueError('The Email field must be set')
        
        email = self.normalize_email(email)
        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user
    
    def create_superuser(self, email, password=None, **extra_fields):
        """Create and save a superuser with the given email and password."""
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        extra_fields.setdefault('is_active', True)
        
        if extra_fields.get('is_staff') is not True:
            raise ValueError('Superuser must have is_staff=True.')
        if extra_fields.get('is_superuser') is not True:
            raise ValueError('Superuser must have is_superuser=True.')
        
        return self.create_user(email, password, **extra_fields)


class User(AbstractUser):
    username = None  # Remove username field
    email = models.EmailField(unique=True)
    
    # User preferences
    city = models.CharField(max_length=100, blank=True)
    country = models.CharField(max_length=100, blank=True)
    keywords = models.JSONField(default=list, blank=True, 
                                help_text="List of job keywords user is interested in")
    
    # Encrypted Gemini API key
    _gemini_api_key = models.TextField(db_column='gemini_api_key', blank=True)
    
    # Scraping preferences
    scraping_frequency = models.IntegerField(
        default=60,  # minutes
        help_text="How often to scrape jobs (in minutes)"
    )
    job_freshness_hours = models.IntegerField(
        default=24,  # hours
        help_text="Only fetch jobs posted within this many hours"
    )
    
    # Timestamps
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    objects = UserManager()  # Add the custom manager
    
    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = []  # Email is already required
    
    class Meta:
        db_table = 'users'
        verbose_name = 'User'
        verbose_name_plural = 'Users'
    
    @property
    def gemini_api_key(self):
        """Decrypt and return the API key"""
        if self._gemini_api_key:
            return decrypt_api_key(self._gemini_api_key)
        return None
    
    @gemini_api_key.setter
    def gemini_api_key(self, value):
        """Encrypt and set the API key"""
        if value:
            self._gemini_api_key = encrypt_api_key(value)
        else:
            self._gemini_api_key = None
    
    def __str__(self):
        return self.email


class UserProfile(models.Model):
    """Extended user profile information"""
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    
    # Optional fields
    phone_number = models.CharField(max_length=20, blank=True)
    linkedin_url = models.URLField(blank=True)
    github_url = models.URLField(blank=True)
    portfolio_url = models.URLField(blank=True)
    
    # Notification preferences
    email_notifications = models.BooleanField(default=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = 'user_profiles'
    
    def __str__(self):
        return f"Profile for {self.user.email}"