from django.contrib import admin
from .models import BuiltResume, MailLog, ResumeTemplate


@admin.register(ResumeTemplate)
class ResumeTemplateAdmin(admin.ModelAdmin):
    list_display  = ["name", "slug", "template_type", "owner", "is_active", "created_at"]
    list_filter   = ["template_type", "is_active"]
    search_fields = ["name", "slug", "owner__email"]
    readonly_fields = ["slug", "created_at", "updated_at"]


@admin.register(BuiltResume)
class BuiltResumeAdmin(admin.ModelAdmin):
    list_display  = ["user", "status", "file_name", "email_sent", "created_at"]
    list_filter   = ["status", "email_sent"]
    search_fields = ["user__email", "file_name"]
    readonly_fields = ["created_at", "updated_at"]


@admin.register(MailLog)
class MailLogAdmin(admin.ModelAdmin):
    list_display  = ["recipient", "subject", "status", "sent_at", "created_at"]
    list_filter   = ["status"]
    search_fields = ["recipient", "subject"]
    readonly_fields = ["created_at"]