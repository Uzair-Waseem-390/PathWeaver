from django.contrib import admin
from .models import Resume, ResumeData, ResumeVersion


class ResumeDataInline(admin.StackedInline):
    model = ResumeData
    can_delete = False
    verbose_name_plural = 'Structured Data'


class ResumeVersionInline(admin.TabularInline):
    model = ResumeVersion
    extra = 0
    readonly_fields = ['version_number', 'file', 'change_note', 'created_at']


@admin.register(Resume)
class ResumeAdmin(admin.ModelAdmin):
    list_display = ['id', 'user', 'title', 'file_name', 'file_type', 'is_active', 
                   'is_processed', 'processing_status', 'uploaded_at']
    list_filter = ['is_active', 'is_processed', 'processing_status', 'file_type', 'user']
    search_fields = ['user__email', 'title', 'file_name']
    readonly_fields = ['file_name', 'file_size', 'file_type', 'uploaded_at', 'updated_at',
                      'processing_status', 'processing_error', 'processing_started_at',
                      'processing_completed_at']
    inlines = [ResumeDataInline, ResumeVersionInline]
    
    fieldsets = (
        ('Basic Information', {
            'fields': ('user', 'title', 'file', 'file_name', 'file_size', 'file_type')
        }),
        ('Status', {
            'fields': ('is_active', 'is_processed', 'processing_status', 'processing_error')
        }),
        ('Processing Timeline', {
            'fields': ('processing_started_at', 'processing_completed_at')
        }),
        ('Timestamps', {
            'fields': ('uploaded_at', 'updated_at')
        }),
    )


@admin.register(ResumeData)
class ResumeDataAdmin(admin.ModelAdmin):
    list_display = ['id', 'resume', 'full_name', 'email', 'total_experience_years', 'created_at']
    search_fields = ['resume__title', 'full_name', 'email']
    readonly_fields = ['created_at', 'updated_at']


@admin.register(ResumeVersion)
class ResumeVersionAdmin(admin.ModelAdmin):
    list_display = ['id', 'resume', 'version_number', 'created_at']
    list_filter = ['resume']
    readonly_fields = ['created_at']