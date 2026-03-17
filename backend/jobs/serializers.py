from rest_framework import serializers
from .models import JoinRiseJob, WeWorkRemotelyJob, JobAnalysis


class JoinRiseJobSerializer(serializers.ModelSerializer):
    class Meta:
        model = JoinRiseJob
        fields = '__all__'


class WeWorkRemotelyJobSerializer(serializers.ModelSerializer):
    class Meta:
        model = WeWorkRemotelyJob
        fields = '__all__'


class JobAnalysisSerializer(serializers.ModelSerializer):
    """
    List serializer — flattens the polymorphic job reference into
    flat fields so the frontend doesn't need to check two FKs.
    """
    job_title = serializers.SerializerMethodField()
    job_company = serializers.SerializerMethodField()
    job_url = serializers.SerializerMethodField()
    job_source = serializers.SerializerMethodField()
    job_location = serializers.SerializerMethodField()
    job_work_model = serializers.SerializerMethodField()

    class Meta:
        model = JobAnalysis
        fields = [
            'id',
            'match_score',
            'skill_recommendations',
            'summary_recommendations',
            'language_recommendations',
            'missing_skills',
            'matching_skills',
            'is_notified',
            'analyzed_at',
            'updated_at',
            # Flattened job fields
            'job_title',
            'job_company',
            'job_url',
            'job_source',
            'job_location',
            'job_work_model',
        ]

    def get_job_title(self, obj):
        job = obj.get_job()
        return job.title if job else None

    def get_job_company(self, obj):
        job = obj.get_job()
        return job.company if job else None

    def get_job_url(self, obj):
        job = obj.get_job()
        return job.url if job else None

    def get_job_source(self, obj):
        return obj.get_job_source()

    def get_job_location(self, obj):
        job = obj.get_job()
        return job.location if job else None

    def get_job_work_model(self, obj):
        job = obj.get_job()
        return job.work_model if job else None


class JobAnalysisDetailSerializer(JobAnalysisSerializer):
    """
    Detail serializer — extends JobAnalysisSerializer with the full
    nested job objects so the frontend detail page has every field.
    Used only in JobAnalysisDetailView (single record endpoint).
    """
    joinrise_job = JoinRiseJobSerializer(read_only=True)
    wwr_job = WeWorkRemotelyJobSerializer(read_only=True)

    class Meta(JobAnalysisSerializer.Meta):
        fields = JobAnalysisSerializer.Meta.fields + ['joinrise_job', 'wwr_job']


class HighScoreJobSerializer(serializers.Serializer):
    """Serializer for jobs with match score >= 80"""
    job_id = serializers.IntegerField()
    title = serializers.CharField()
    company = serializers.CharField()
    url = serializers.URLField()
    source = serializers.CharField()
    match_score = serializers.FloatField()
    skill_recommendations = serializers.ListField(child=serializers.CharField())
    summary_recommendations = serializers.CharField()
    language_recommendations = serializers.ListField(child=serializers.CharField())
    missing_skills = serializers.ListField(child=serializers.CharField())