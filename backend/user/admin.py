from django.contrib import admin
from django.utils.html import format_html
from .models import User, Resume, UserActivity

@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    list_display = ['email', 'full_name', 'city', 'country', 'is_active', 'date_joined']
    list_filter = ['is_active', 'is_staff', 'city', 'country']
    search_fields = ['email', 'full_name', 'city', 'country']
    readonly_fields = ['id', 'date_joined', 'last_active']
    fieldsets = (
        (None, {
            'fields': ('id', 'email', 'full_name')
        }),
        ('Personal Info', {
            'fields': ('city', 'country')
        }),
        ('Job Preferences', {
            'fields': ('keywords', 'scraping_frequency', 'job_freshness_hours')
        }),
        ('API Key', {
            'fields': ('_gemini_api_key',),
            'classes': ('wide',),
            'description': 'Gemini API key (encrypted)'
        }),
        ('Permissions', {
            'fields': ('is_active', 'is_staff', 'is_superuser', 'groups', 'user_permissions')
        }),
        ('Important dates', {
            'fields': ('date_joined', 'last_active')
        }),
    )


@admin.register(Resume)
class ResumeAdmin(admin.ModelAdmin):
    list_display = ['title', 'user', 'is_active', 'file_size', 'uploaded_at']
    list_filter = ['is_active', 'uploaded_at']
    search_fields = ['user__email', 'title']
    readonly_fields = ['id', 'file_hash', 'file_size', 'uploaded_at', 'updated_at']
    fieldsets = (
        (None, {
            'fields': ('id', 'user', 'title', 'is_active')
        }),
        ('File', {
            'fields': ('file', 'file_size', 'file_hash')
        }),
        ('Parsed Data', {
            'fields': ('parsed_data',),
            'classes': ('wide',),
        }),
        ('Timestamps', {
            'fields': ('uploaded_at', 'updated_at')
        }),
    )


@admin.register(UserActivity)
class UserActivityAdmin(admin.ModelAdmin):
    list_display = ['user', 'activity_type', 'created_at']
    list_filter = ['activity_type', 'created_at']
    search_fields = ['user__email', 'metadata']
    readonly_fields = ['id', 'created_at']
    fieldsets = (
        (None, {
            'fields': ('id', 'user', 'activity_type')
        }),
        ('Details', {
            'fields': ('metadata', 'ip_address', 'user_agent')
        }),
        ('Timestamp', {
            'fields': ('created_at',)
        }),
    )