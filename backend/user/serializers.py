from rest_framework import serializers
from django.contrib.auth import authenticate
from django.utils import timezone
from .models import User, Resume, UserActivity, validate_gemini_key, encrypt_api_key
import hashlib

class UserRegistrationSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    confirm_password = serializers.CharField(write_only=True)
    gemini_api_key = serializers.CharField(write_only=True, required=False, allow_blank=True)
    
    class Meta:
        model = User
        fields = [
            'email', 'full_name', 'password', 'confirm_password',
            'city', 'country', 'keywords', 'gemini_api_key',
            'scraping_frequency', 'job_freshness_hours'
        ]
        extra_kwargs = {
            'keywords': {'required': False, 'default': []},
            'city': {'required': False, 'allow_blank': True},
            'country': {'required': False, 'allow_blank': True},
            'scraping_frequency': {'required': False},
            'job_freshness_hours': {'required': False},
        }
    
    def validate(self, data):
        # Validate password match
        if data['password'] != data['confirm_password']:
            raise serializers.ValidationError({"password": "Passwords do not match"})
        
        # Validate Gemini API key if provided
        gemini_key = data.get('gemini_api_key')
        if gemini_key:
            is_valid, message = validate_gemini_key(gemini_key)
            if not is_valid:
                raise serializers.ValidationError({"gemini_api_key": message})
        
        return data
    
    def create(self, validated_data):
        # Remove confirm_password from validated data
        validated_data.pop('confirm_password')
        
        # Extract and handle gemini_api_key
        gemini_key = validated_data.pop('gemini_api_key', None)
        
        # Create user without API key first
        user = User.objects.create_user(
            email=validated_data.pop('email'),
            password=validated_data.pop('password'),
            **validated_data
        )
        
        # Set encrypted API key if provided
        if gemini_key:
            user.gemini_api_key = gemini_key
            user.save()
        
        return user


class UserLoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)
    
    def validate(self, data):
        email = data.get('email')
        password = data.get('password')
        
        if email and password:
            user = authenticate(request=self.context.get('request'), 
                              email=email, password=password)
            
            if not user:
                raise serializers.ValidationError("Invalid email or password")
            if not user.is_active:
                raise serializers.ValidationError("User account is disabled")
            
            # Update last active
            user.last_active = timezone.now()
            user.save(update_fields=['last_active'])
            
            # Log activity
            UserActivity.objects.create(
                user=user,
                activity_type='login',
                ip_address=self.context.get('request').META.get('REMOTE_ADDR'),
                user_agent=self.context.get('request').META.get('HTTP_USER_AGENT', '')
            )
            
            data['user'] = user
        else:
            raise serializers.ValidationError("Both email and password are required")
        
        return data


class UserProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = [
            'id', 'email', 'full_name', 'city', 'country', 
            'keywords', 'scraping_frequency', 'job_freshness_hours',
            'date_joined', 'last_active', 'is_active'
        ]
        read_only_fields = ['id', 'email', 'date_joined', 'last_active', 'is_active']


class UserSettingsSerializer(serializers.ModelSerializer):
    gemini_api_key = serializers.CharField(write_only=True, required=False, allow_blank=True)
    
    class Meta:
        model = User
        fields = [
            'full_name', 'city', 'country', 'keywords',
            'scraping_frequency', 'job_freshness_hours', 'gemini_api_key'
        ]
    
    def validate_gemini_api_key(self, value):
        if value:
            is_valid, message = validate_gemini_key(value)
            if not is_valid:
                raise serializers.ValidationError(message)
        return value
    
    def update(self, instance, validated_data):
        gemini_key = validated_data.pop('gemini_api_key', None)
        
        # Update other fields
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        
        # Update API key if provided
        if gemini_key is not None:
            if gemini_key:
                instance.gemini_api_key = gemini_key
            else:
                instance._gemini_api_key = ''  # Clear the key
        
        instance.save()
        
        # Log activity
        UserActivity.objects.create(
            user=instance,
            activity_type='settings_update',
            metadata={'updated_fields': list(validated_data.keys())}
        )
        
        return instance


class ResumeSerializer(serializers.ModelSerializer):
    file_url = serializers.SerializerMethodField()
    
    class Meta:
        model = Resume
        fields = [
            'id', 'title', 'file', 'file_url', 'is_active',
            'parsed_data', 'file_size', 'uploaded_at', 'updated_at'
        ]
        read_only_fields = ['id', 'file_size', 'uploaded_at', 'updated_at', 'parsed_data']
    
    def get_file_url(self, obj):
        request = self.context.get('request')
        if obj.file and request:
            return request.build_absolute_uri(obj.file.url)
        return None
    
    def validate_file(self, value):
        # Check file size (10MB limit)
        if value.size > 10 * 1024 * 1024:
            raise serializers.ValidationError("File size cannot exceed 10MB")
        return value
    
    def create(self, validated_data):
        user = self.context['request'].user
        
        # Calculate file hash for deduplication
        file = validated_data['file']
        file.seek(0)
        file_hash = hashlib.sha256(file.read()).hexdigest()
        file.seek(0)
        
        # Check for duplicate
        existing = Resume.objects.filter(user=user, file_hash=file_hash).first()
        if existing:
            raise serializers.ValidationError("You have already uploaded this resume")
        
        validated_data['user'] = user
        validated_data['file_hash'] = file_hash
        
        # If setting as active, deactivate others
        if validated_data.get('is_active', False):
            Resume.objects.filter(user=user, is_active=True).update(is_active=False)
        
        resume = super().create(validated_data)
        
        # Log activity
        UserActivity.objects.create(
            user=user,
            activity_type='resume_upload',
            metadata={'resume_id': str(resume.id), 'title': resume.title}
        )
        
        return resume
    
    def update(self, instance, validated_data):
        if validated_data.get('is_active', False) and not instance.is_active:
            # Deactivate other resumes
            Resume.objects.filter(user=instance.user, is_active=True).exclude(id=instance.id).update(is_active=False)
        
        return super().update(instance, validated_data)


class UserActivitySerializer(serializers.ModelSerializer):
    class Meta:
        model = UserActivity
        fields = ['id', 'activity_type', 'metadata', 'created_at']
        read_only_fields = fields