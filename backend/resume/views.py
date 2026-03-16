from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.exceptions import NotFound
from django.db import transaction
from .models import Resume
from .serializers import (
    ResumeListSerializer, ResumeDetailSerializer, ResumeUploadSerializer,
    ResumeUpdateSerializer, ResumeReprocessSerializer, SetActiveResumeSerializer,
    ResumeDataSerializer
)
from .selectors import ResumeSelector, ResumeDataSelector
from .tasks import process_resume_task
import logging

logger = logging.getLogger(__name__)


class ResumeListView(generics.ListAPIView):
    """List all resumes for the authenticated user"""
    serializer_class = ResumeListSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return ResumeSelector.get_user_resumes(self.request.user)


class ResumeUploadView(generics.CreateAPIView):
    """Upload a new resume"""
    serializer_class = ResumeUploadSerializer
    permission_classes = [IsAuthenticated]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)

        with transaction.atomic():
            resume = serializer.save()

            if resume.is_active:
                Resume.objects.filter(
                    user=request.user,
                    is_active=True
                ).exclude(id=resume.id).update(is_active=False)

            process_resume_task.delay(resume.id)

        return Response({
            'message': 'Resume uploaded successfully. Processing has started.',
            'resume': ResumeListSerializer(resume).data
        }, status=status.HTTP_201_CREATED)


class ResumeDetailView(generics.RetrieveAPIView):
    """Get detailed information about a specific resume"""
    serializer_class = ResumeDetailSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        return ResumeSelector.get_resume_by_id(
            resume_id=self.kwargs['pk'],
            user=self.request.user
        )


class ResumeUpdateView(generics.UpdateAPIView):
    """Update resume details (title, active status)"""
    serializer_class = ResumeUpdateSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        return ResumeSelector.get_resume_by_id(
            resume_id=self.kwargs['pk'],
            user=self.request.user
        )

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)

        with transaction.atomic():
            if serializer.validated_data.get('is_active') == True:
                Resume.objects.filter(
                    user=request.user,
                    is_active=True
                ).exclude(id=instance.id).update(is_active=False)

            self.perform_update(serializer)

        return Response({
            'message': 'Resume updated successfully',
            'resume': ResumeListSerializer(instance).data
        })


class ResumeDeleteView(generics.DestroyAPIView):
    """Delete a resume"""
    permission_classes = [IsAuthenticated]

    def get_object(self):
        return ResumeSelector.get_resume_by_id(
            resume_id=self.kwargs['pk'],
            user=self.request.user
        )

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        was_active = instance.is_active

        with transaction.atomic():
            instance.delete()

            if was_active:
                next_resume = Resume.objects.filter(user=request.user).first()
                if next_resume:
                    next_resume.is_active = True
                    next_resume.save()

        return Response({'message': 'Resume deleted successfully'}, status=status.HTTP_200_OK)


class ResumeReprocessView(generics.GenericAPIView):
    """Reprocess a resume with the reader agent"""
    permission_classes = [IsAuthenticated]

    def post(self, request, pk, *args, **kwargs):
        # ✅ Use pk from URL, not request body
        resume = ResumeSelector.get_resume_by_id(pk, request.user)

        resume.is_processed = False
        resume.processing_status = 'pending'
        resume.processing_error = None
        resume.save()

        process_resume_task.delay(pk)

        return Response({
            'message': 'Resume reprocessing started',
            'resume_id': pk
        }, status=status.HTTP_202_ACCEPTED)


class SetActiveResumeView(generics.GenericAPIView):
    """Set a specific resume as active"""
    serializer_class = SetActiveResumeSerializer
    permission_classes = [IsAuthenticated]

    def post(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)

        resume_id = serializer.validated_data['resume_id']

        # ✅ Fetch the resume FIRST to confirm it exists before deactivating others
        resume = ResumeSelector.get_resume_by_id(resume_id, request.user)

        with transaction.atomic():
            # Deactivate all other resumes for this user
            Resume.objects.filter(user=request.user, is_active=True).update(is_active=False)

            # Activate the selected resume using update() to avoid save() override side effects
            Resume.objects.filter(id=resume.id).update(is_active=True)

            # Refresh from DB to get updated state
            resume.refresh_from_db()

        return Response({
            'message': 'Active resume updated successfully',
            'active_resume': ResumeListSerializer(resume).data
        })


class ActiveResumeView(generics.RetrieveAPIView):
    """Get the active resume for the user"""
    serializer_class = ResumeDetailSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        resume = ResumeSelector.get_active_resume(self.request.user)
        if not resume:
            raise NotFound("No active resume found. Please upload a resume first.")
        return resume


class ResumeDataView(generics.RetrieveAPIView):
    """Get structured data for a specific resume"""
    serializer_class = ResumeDataSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        resume = ResumeSelector.get_resume_by_id(
            resume_id=self.kwargs['pk'],
            user=self.request.user
        )
        data = ResumeDataSelector.get_data_by_resume(resume.id)
        if not data:
            raise NotFound("No structured data found for this resume.")
        return data


class ResumeProcessingStatusView(generics.GenericAPIView):
    """Check processing status of a resume"""
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        resume = ResumeSelector.get_resume_by_id(pk, request.user)

        return Response({
            'resume_id': resume.id,
            'title': resume.title,
            'is_processed': resume.is_processed,
            'processing_status': resume.processing_status,
            'processing_error': resume.processing_error,
            'processing_started_at': resume.processing_started_at,
            'processing_completed_at': resume.processing_completed_at
        })












# from rest_framework import generics, status
# from rest_framework.permissions import IsAuthenticated
# from rest_framework.response import Response
# from django.db import transaction
# from .models import Resume
# from .serializers import (
#     ResumeListSerializer, ResumeDetailSerializer, ResumeUploadSerializer,
#     ResumeUpdateSerializer, ResumeReprocessSerializer, SetActiveResumeSerializer,
#     ResumeDataSerializer
# )
# from .selectors import ResumeSelector, ResumeDataSelector
# from .tasks import process_resume_task
# import logging

# logger = logging.getLogger(__name__)


# class ResumeListView(generics.ListAPIView):
#     """List all resumes for the authenticated user"""
#     serializer_class = ResumeListSerializer
#     permission_classes = [IsAuthenticated]
    
#     def get_queryset(self):
#         return ResumeSelector.get_user_resumes(self.request.user)


# class ResumeUploadView(generics.CreateAPIView):
#     """Upload a new resume"""
#     serializer_class = ResumeUploadSerializer
#     permission_classes = [IsAuthenticated]
    
#     def create(self, request, *args, **kwargs):
#         serializer = self.get_serializer(data=request.data, context={'request': request})
#         serializer.is_valid(raise_exception=True)
        
#         with transaction.atomic():
#             # If this resume is set as active, deactivate others
#             resume = serializer.save()
            
#             # If this is the first resume, it's already active
#             # If not first, check if we need to deactivate others
#             if resume.is_active:
#                 Resume.objects.filter(
#                     user=request.user, 
#                     is_active=True
#                 ).exclude(id=resume.id).update(is_active=False)
            
#             # Trigger Celery task for processing
#             process_resume_task.delay(resume.id)
        
#         return Response({
#             'message': 'Resume uploaded successfully. Processing has started.',
#             'resume': ResumeListSerializer(resume).data
#         }, status=status.HTTP_201_CREATED)


# class ResumeDetailView(generics.RetrieveAPIView):
#     """Get detailed information about a specific resume"""
#     serializer_class = ResumeDetailSerializer
#     permission_classes = [IsAuthenticated]
    
#     def get_object(self):
#         return ResumeSelector.get_resume_by_id(
#             resume_id=self.kwargs['pk'],
#             user=self.request.user
#         )


# class ResumeUpdateView(generics.UpdateAPIView):
#     """Update resume details (title, active status)"""
#     serializer_class = ResumeUpdateSerializer
#     permission_classes = [IsAuthenticated]
    
#     def get_object(self):
#         return ResumeSelector.get_resume_by_id(
#             resume_id=self.kwargs['pk'],
#             user=self.request.user
#         )
    
#     def update(self, request, *args, **kwargs):
#         partial = kwargs.pop('partial', False)
#         instance = self.get_object()
#         serializer = self.get_serializer(instance, data=request.data, partial=partial)
#         serializer.is_valid(raise_exception=True)
        
#         with transaction.atomic():
#             # If setting this resume as active, deactivate others
#             if serializer.validated_data.get('is_active') == True:
#                 Resume.objects.filter(
#                     user=request.user, 
#                     is_active=True
#                 ).exclude(id=instance.id).update(is_active=False)
            
#             self.perform_update(serializer)
        
#         return Response({
#             'message': 'Resume updated successfully',
#             'resume': ResumeListSerializer(instance).data
#         })


# class ResumeDeleteView(generics.DestroyAPIView):
#     """Delete a resume"""
#     permission_classes = [IsAuthenticated]
    
#     def get_object(self):
#         return ResumeSelector.get_resume_by_id(
#             resume_id=self.kwargs['pk'],
#             user=self.request.user
#         )
    
#     def destroy(self, request, *args, **kwargs):
#         instance = self.get_object()
        
#         # Check if this is the active resume
#         was_active = instance.is_active
        
#         with transaction.atomic():
#             instance.delete()
            
#             # If we deleted the active resume, set another resume as active if available
#             if was_active:
#                 next_resume = Resume.objects.filter(user=request.user).first()
#                 if next_resume:
#                     next_resume.is_active = True
#                     next_resume.save()
        
#         return Response({
#             'message': 'Resume deleted successfully'
#         }, status=status.HTTP_200_OK)


# class ResumeReprocessView(generics.GenericAPIView):
#     """Reprocess a resume with the reader agent"""
#     serializer_class = ResumeReprocessSerializer
#     permission_classes = [IsAuthenticated]
    
#     def post(self, request, *args, **kwargs):
#         serializer = self.get_serializer(data=request.data, context={'request': request})
#         serializer.is_valid(raise_exception=True)
        
#         resume_id = serializer.validated_data['resume_id']
#         resume = ResumeSelector.get_resume_by_id(resume_id, request.user)
        
#         # Reset processing status
#         resume.is_processed = False
#         resume.processing_status = 'pending'
#         resume.processing_error = None
#         resume.save()
        
#         # Trigger Celery task
#         process_resume_task.delay(resume_id)
        
#         return Response({
#             'message': 'Resume reprocessing started',
#             'resume_id': resume_id
#         }, status=status.HTTP_202_ACCEPTED)


# class SetActiveResumeView(generics.GenericAPIView):
#     """Set a specific resume as active"""
#     serializer_class = SetActiveResumeSerializer
#     permission_classes = [IsAuthenticated]
    
#     def post(self, request, *args, **kwargs):
#         serializer = self.get_serializer(data=request.data, context={'request': request})
#         serializer.is_valid(raise_exception=True)
        
#         resume_id = serializer.validated_data['resume_id']
        
#         with transaction.atomic():
#             # Deactivate all resumes
#             Resume.objects.filter(user=request.user, is_active=True).update(is_active=False)
            
#             # Activate the selected resume
#             resume = ResumeSelector.get_resume_by_id(resume_id, request.user)
#             resume.is_active = True
#             resume.save()
        
#         return Response({
#             'message': 'Active resume updated successfully',
#             'active_resume': ResumeListSerializer(resume).data
#         })


# class ActiveResumeView(generics.RetrieveAPIView):
#     """Get the active resume for the user"""
#     serializer_class = ResumeDetailSerializer
#     permission_classes = [IsAuthenticated]
    
#     def get_object(self):
#         resume = ResumeSelector.get_active_resume(self.request.user)
#         if not resume:
#             raise generics.NotFound("No active resume found. Please upload a resume first.")
#         return resume


# class ResumeDataView(generics.RetrieveAPIView):
#     """Get structured data for a specific resume"""
#     serializer_class = ResumeDataSerializer
#     permission_classes = [IsAuthenticated]
    
#     def get_object(self):
#         resume = ResumeSelector.get_resume_by_id(
#             resume_id=self.kwargs['pk'],
#             user=self.request.user
#         )
#         data = ResumeDataSelector.get_data_by_resume(resume.id)
#         if not data:
#             raise generics.NotFound("No structured data found for this resume.")
#         return data


# class ResumeProcessingStatusView(generics.GenericAPIView):
#     """Check processing status of a resume"""
#     permission_classes = [IsAuthenticated]
    
#     def get(self, request, pk):
#         resume = ResumeSelector.get_resume_by_id(pk, request.user)
        
#         return Response({
#             'resume_id': resume.id,
#             'title': resume.title,
#             'is_processed': resume.is_processed,
#             'processing_status': resume.processing_status,
#             'processing_error': resume.processing_error,
#             'processing_started_at': resume.processing_started_at,
#             'processing_completed_at': resume.processing_completed_at
#         })