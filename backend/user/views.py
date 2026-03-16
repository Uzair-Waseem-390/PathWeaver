from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import get_user_model
from rest_framework.views import APIView
from rest_framework.parsers import MultiPartParser, FormParser
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters

from .models import User, Resume, UserActivity, validate_gemini_key
from .serializers import (
    UserRegistrationSerializer, UserLoginSerializer, 
    UserProfileSerializer, UserSettingsSerializer,
    ResumeSerializer, UserActivitySerializer
)

User = get_user_model()

class RegisterView(generics.CreateAPIView):
    """
    Register a new user
    """
    queryset = User.objects.all()
    serializer_class = UserRegistrationSerializer
    permission_classes = [permissions.AllowAny]
    
    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        
        # Generate tokens
        refresh = RefreshToken.for_user(user)
        
        return Response({
            'user': UserProfileSerializer(user).data,
            'tokens': {
                'refresh': str(refresh),
                'access': str(refresh.access_token),
            }
        }, status=status.HTTP_201_CREATED)


class LoginView(APIView):
    """
    Login user and return tokens
    """
    permission_classes = [permissions.AllowAny]
    
    def post(self, request):
        serializer = UserLoginSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data['user']
        
        refresh = RefreshToken.for_user(user)
        
        return Response({
            'user': UserProfileSerializer(user).data,
            'tokens': {
                'refresh': str(refresh),
                'access': str(refresh.access_token),
            }
        })


class UserProfileView(generics.RetrieveUpdateAPIView):
    """
    Get or update user profile
    """
    serializer_class = UserProfileSerializer
    permission_classes = [permissions.IsAuthenticated]
    
    def get_object(self):
        return self.request.user


class UserSettingsView(generics.UpdateAPIView):
    """
    Update user settings (including Gemini API key)
    """
    serializer_class = UserSettingsSerializer
    permission_classes = [permissions.IsAuthenticated]
    
    def get_object(self):
        return self.request.user


class ResumeListCreateView(generics.ListCreateAPIView):
    """
    List all resumes or upload a new resume
    """
    serializer_class = ResumeSerializer
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_fields = ['is_active']
    ordering_fields = ['uploaded_at', 'title']
    ordering = ['-is_active', '-uploaded_at']
    
    def get_queryset(self):
        return Resume.objects.filter(user=self.request.user)


class ResumeDetailView(generics.RetrieveUpdateDestroyAPIView):
    """
    Retrieve, update or delete a resume
    """
    serializer_class = ResumeSerializer
    permission_classes = [permissions.IsAuthenticated]
    
    def get_queryset(self):
        return Resume.objects.filter(user=self.request.user)
    
    def perform_destroy(self, instance):
        # Delete the file
        if instance.file:
            instance.file.delete()
        instance.delete()


class ActiveResumeView(generics.RetrieveAPIView):
    """
    Get the active resume for the user
    """
    serializer_class = ResumeSerializer
    permission_classes = [permissions.IsAuthenticated]
    
    def get_object(self):
        resume = Resume.objects.filter(user=self.request.user, is_active=True).first()
        if not resume:
            return None
        return resume
    
    def get(self, request, *args, **kwargs):
        resume = self.get_object()
        if resume:
            serializer = self.get_serializer(resume)
            return Response(serializer.data)
        return Response({'detail': 'No active resume found'}, status=status.HTTP_404_NOT_FOUND)


class SetActiveResumeView(generics.UpdateAPIView):
    """
    Set a resume as active
    """
    serializer_class = ResumeSerializer
    permission_classes = [permissions.IsAuthenticated]
    
    def get_queryset(self):
        return Resume.objects.filter(user=self.request.user)
    
    def update(self, request, *args, **kwargs):
        resume = self.get_object()
        
        # Deactivate all other resumes
        Resume.objects.filter(user=request.user, is_active=True).exclude(id=resume.id).update(is_active=False)
        
        # Activate this resume
        resume.is_active = True
        resume.save()
        
        serializer = self.get_serializer(resume)
        return Response(serializer.data)


class UserActivityView(generics.ListAPIView):
    """
    List user activities
    """
    serializer_class = UserActivitySerializer
    permission_classes = [permissions.IsAuthenticated]
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_fields = ['activity_type']
    ordering_fields = ['created_at']
    ordering = ['-created_at']
    
    def get_queryset(self):
        return UserActivity.objects.filter(user=self.request.user)


class ValidateGeminiKeyView(APIView):
    """
    Validate a Gemini API key without saving it
    """
    permission_classes = [permissions.AllowAny]  # Allow anyone to validate
    
    def post(self, request):
        api_key = request.data.get('api_key')
        if not api_key:
            return Response(
                {'error': 'API key is required'}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Use the standalone validation function
        is_valid, message = validate_gemini_key(api_key)
        
        return Response({
            'valid': is_valid,
            'message': message
        })