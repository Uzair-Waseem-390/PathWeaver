from rest_framework import serializers
from .models import BuiltResume, MailLog, ResumeTemplate


class ResumeTemplateSerializer(serializers.ModelSerializer):
    is_mine = serializers.SerializerMethodField()

    class Meta:
        model  = ResumeTemplate
        fields = [
            "id", "name", "slug", "template_type", "description",
            "is_active", "is_mine", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "slug", "template_type", "created_at", "updated_at"]

    def get_is_mine(self, obj):
        request = self.context.get("request")
        if request and request.user.is_authenticated:
            return obj.owner_id == request.user.pk
        return False


class ResumeTemplateCreateSerializer(serializers.ModelSerializer):
    """Used when a user creates a new custom template."""

    class Meta:
        model  = ResumeTemplate
        fields = ["name", "description", "html_content"]

    def validate_html_content(self, value):
        if not value or not value.strip():
            raise serializers.ValidationError("Template HTML content cannot be empty.")
        return value

    def create(self, validated_data):
        import re
        from django.utils.text import slugify
        user  = self.context["request"].user
        name  = validated_data["name"]
        base  = slugify(name)
        slug  = base
        count = 1
        while ResumeTemplate.objects.filter(slug=slug).exists():
            slug = f"{base}-{count}"
            count += 1
        return ResumeTemplate.objects.create(
            owner         = user,
            template_type = "custom",
            slug          = slug,
            **validated_data,
        )


class BuiltResumeSerializer(serializers.ModelSerializer):
    job_title   = serializers.SerializerMethodField()
    job_company = serializers.SerializerMethodField()
    job_url     = serializers.SerializerMethodField()
    job_source  = serializers.SerializerMethodField()
    match_score = serializers.SerializerMethodField()
    template_name = serializers.SerializerMethodField()
    download_url  = serializers.SerializerMethodField()

    class Meta:
        model  = BuiltResume
        fields = [
            "id", "status", "file_name", "email_sent", "email_sent_at",
            "created_at", "updated_at", "error_message",
            "job_title", "job_company", "job_url", "job_source",
            "match_score", "template_name", "download_url",
        ]

    def get_job_title(self, obj):
        job = obj.job_analysis.get_job()
        return job.title if job else None

    def get_job_company(self, obj):
        job = obj.job_analysis.get_job()
        return job.company if job else None

    def get_job_url(self, obj):
        job = obj.job_analysis.get_job()
        return job.url if job else None

    def get_job_source(self, obj):
        return obj.job_analysis.get_job_source()

    def get_match_score(self, obj):
        return obj.job_analysis.match_score

    def get_template_name(self, obj):
        return obj.template.name if obj.template else None

    def get_download_url(self, obj):
        if obj.status == "completed" and obj.file_path:
            request = self.context.get("request")
            if request:
                return request.build_absolute_uri(
                    f"/api/mailer/built-resumes/{obj.pk}/download/"
                )
        return None


class MailLogSerializer(serializers.ModelSerializer):
    class Meta:
        model  = MailLog
        fields = [
            "id", "recipient", "subject", "status",
            "error_message", "sent_at", "created_at",
        ]