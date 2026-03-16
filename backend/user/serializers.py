from rest_framework import serializers
from django.contrib.auth import authenticate
from rest_framework_simplejwt.tokens import RefreshToken
from .models import User, UserProfile
from .utils import validate_gemini_key


class UserRegistrationSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    confirm_password = serializers.CharField(write_only=True, min_length=8)
    gemini_api_key = serializers.CharField(write_only=True, required=False, allow_blank=True)
    
    # User preference fields
    city = serializers.CharField(required=False, allow_blank=True)
    country = serializers.CharField(required=False, allow_blank=True)
    keywords = serializers.JSONField(required=False, default=list)
    
    class Meta:
        model = User
        fields = [
            'email', 'first_name', 'last_name', 'password', 'confirm_password',
            'gemini_api_key', 'city', 'country', 'keywords',
            'scraping_frequency', 'job_freshness_hours'
        ]
        extra_kwargs = {
            'first_name': {'required': False, 'allow_blank': True},
            'last_name': {'required': False, 'allow_blank': True},
            'scraping_frequency': {'required': False},
            'job_freshness_hours': {'required': False},
        }
    
    def validate(self, data):
        # Check if passwords match
        if data['password'] != data['confirm_password']:
            raise serializers.ValidationError({"password": "Passwords do not match."})
        
        # Check if email already exists
        if User.objects.filter(email=data['email']).exists():
            raise serializers.ValidationError({"email": "User with this email already exists."})
        
        # Validate Gemini API key if provided
        gemini_key = data.get('gemini_api_key')
        if gemini_key:
            try:
                is_valid = validate_gemini_key(gemini_key)
                if not is_valid:
                    raise serializers.ValidationError(
                        {"gemini_api_key": "Invalid Gemini API key. Please check and try again."}
                    )
            except Exception as e:
                raise serializers.ValidationError(
                    {"gemini_api_key": f"Error validating API key: {str(e)}"}
                )
        
        return data
    
    def create(self, validated_data):
        # Remove confirm_password from data
        validated_data.pop('confirm_password')
        
        # Extract fields
        gemini_api_key = validated_data.pop('gemini_api_key', None)
        
        # Create user using the custom manager
        user = User.objects.create_user(
            email=validated_data['email'],
            password=validated_data['password'],
            first_name=validated_data.get('first_name', ''),
            last_name=validated_data.get('last_name', ''),
            city=validated_data.get('city', ''),
            country=validated_data.get('country', ''),
            keywords=validated_data.get('keywords', []),
            scraping_frequency=validated_data.get('scraping_frequency', 60),
            job_freshness_hours=validated_data.get('job_freshness_hours', 24)
        )
        
        # Set Gemini API key if provided
        if gemini_api_key:
            user.gemini_api_key = gemini_api_key
            user.save()
        
        # Create user profile only if it doesn't exist
        UserProfile.objects.get_or_create(user=user)
        
        return user

class UserLoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)
    
    def validate(self, data):
        email = data.get('email')
        password = data.get('password')
        
        if email and password:
            # Use email for authentication
            user = authenticate(username=email, password=password)
            
            if user:
                if not user.is_active:
                    raise serializers.ValidationError("User account is disabled.")
                
                # Generate tokens
                refresh = RefreshToken.for_user(user)
                
                return {
                    'user': user,
                    'refresh': str(refresh),
                    'access': str(refresh.access_token),
                }
            else:
                raise serializers.ValidationError("Unable to log in with provided credentials.")
        else:
            raise serializers.ValidationError("Must include 'email' and 'password'.")
        
        return data


class UserProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserProfile
        fields = ['phone_number', 'linkedin_url', 'github_url', 'portfolio_url', 
                  'email_notifications']


class UserSerializer(serializers.ModelSerializer):
    profile = UserProfileSerializer(read_only=True)
    gemini_api_key = serializers.SerializerMethodField()
    
    class Meta:
        model = User
        fields = [
            'id', 'email', 'first_name', 'last_name', 'city', 'country', 
            'keywords', 'gemini_api_key', 'scraping_frequency', 
            'job_freshness_hours', 'profile', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']
    
    def get_gemini_api_key(self, obj):
        """Return masked API key for security"""
        key = obj.gemini_api_key
        if key:
            # Return only last 4 characters
            return f"****{key[-4:]}" if len(key) > 4 else "****"
        return None


class UserUpdateSerializer(serializers.ModelSerializer):
    gemini_api_key = serializers.CharField(write_only=True, required=False, allow_blank=True)
    
    class Meta:
        model = User
        fields = [
            'first_name', 'last_name', 'city', 'country', 'keywords',
            'gemini_api_key', 'scraping_frequency', 'job_freshness_hours'
        ]
    
    def validate_gemini_api_key(self, value):
        if value:
            try:
                is_valid = validate_gemini_key(value)
                if not is_valid:
                    raise serializers.ValidationError("Invalid Gemini API key.")
            except Exception as e:
                raise serializers.ValidationError(f"Error validating API key: {str(e)}")
        return value
    
    def update(self, instance, validated_data):
        gemini_key = validated_data.pop('gemini_api_key', None)
        
        # Update regular fields
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        
        # Update Gemini key if provided
        if gemini_key:
            instance.gemini_api_key = gemini_key
        
        instance.save()
        return instance


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True, min_length=8)
    confirm_new_password = serializers.CharField(write_only=True, min_length=8)
    
    def validate(self, data):
        if data['new_password'] != data['confirm_new_password']:
            raise serializers.ValidationError(
                {"confirm_new_password": "New passwords do not match."}
            )
        return data