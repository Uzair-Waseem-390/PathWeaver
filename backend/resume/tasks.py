from celery import shared_task
from django.utils import timezone
import logging
from .models import Resume, ResumeData
from ai_agent.reader_agent import analyze_resume_with_key
from ai_agent.utils import extract_text_from_file
from user.selectors import UserSelector

logger = logging.getLogger(__name__)


@shared_task(bind=True, max_retries=3)
def process_resume_task(self, resume_id):
    """
    Celery task to process a resume with the reader agent
    """
    logger.info(f"Starting to process resume ID: {resume_id}")
    
    try:
        # Get resume
        resume = Resume.objects.select_related('user').get(id=resume_id)
        
        # Update status to processing
        resume.processing_status = 'processing'
        resume.processing_started_at = timezone.now()
        resume.save()
        
        # Get user's Gemini API key
        user = resume.user
        gemini_key = user.gemini_api_key
        
        if not gemini_key:
            error_msg = "User has not provided Gemini API key"
            logger.error(error_msg)
            resume.processing_status = 'failed'
            resume.processing_error = error_msg
            resume.processing_completed_at = timezone.now()
            resume.save()
            return {'error': error_msg}
        
        # Extract text from file
        logger.info(f"Extracting text from file: {resume.file_name}")
        with resume.file.open('rb') as file:
            extracted_text = extract_text_from_file(file)
        
        if not extracted_text:
            error_msg = "Failed to extract text from resume file"
            logger.error(error_msg)
            resume.processing_status = 'failed'
            resume.processing_error = error_msg
            resume.processing_completed_at = timezone.now()
            resume.save()
            return {'error': error_msg}
        
        # Analyze with reader agent
        logger.info("Sending to reader agent for analysis")
        resume_data = analyze_resume_with_key(gemini_key, extracted_text)
        
        if not resume_data:
            error_msg = "Reader agent failed to analyze resume"
            logger.error(error_msg)
            resume.processing_status = 'failed'
            resume.processing_error = error_msg
            resume.processing_completed_at = timezone.now()
            resume.save()
            return {'error': error_msg}
        
        # Save or update structured data
        structured_data, created = ResumeData.objects.update_or_create(
            resume=resume,
            defaults={
                'full_name': resume_data.contact.name if resume_data.contact else None,
                'email': resume_data.contact.email if resume_data.contact else None,
                'phone': resume_data.contact.phone if resume_data.contact else None,
                'location': resume_data.contact.location if resume_data.contact else None,
                'linkedin_url': resume_data.contact.linkedin if resume_data.contact else None,
                'github_url': resume_data.contact.github if resume_data.contact else None,
                'skills': resume_data.skills,
                'total_experience_years': resume_data.experience.total_years if resume_data.experience else None,
                'professional_summary': resume_data.summary,
                'education': [edu.dict() for edu in resume_data.education],
                'experience': [pos.dict() for pos in resume_data.experience.positions] if resume_data.experience else [],
                'certifications': resume_data.certifications,
                'languages': resume_data.languages,
                'projects': resume_data.projects,
                'raw_extracted_text': extracted_text[:5000]  # Store first 5000 chars as sample
            }
        )
        
        # Update resume status
        resume.is_processed = True
        resume.processing_status = 'completed'
        resume.processing_error = None
        resume.processing_completed_at = timezone.now()
        resume.save()
        
        logger.info(f"Successfully processed resume ID: {resume_id}")
        
        return {
            'success': True,
            'resume_id': resume_id,
            'data_id': structured_data.id,
            'created': created
        }
        
    except Resume.DoesNotExist:
        error_msg = f"Resume with ID {resume_id} not found"
        logger.error(error_msg)
        return {'error': error_msg}
        
    except Exception as e:
        logger.error(f"Error processing resume {resume_id}: {str(e)}")
        
        # Update resume status on failure
        try:
            resume = Resume.objects.get(id=resume_id)
            resume.processing_status = 'failed'
            resume.processing_error = str(e)
            resume.processing_completed_at = timezone.now()
            resume.save()
        except:
            pass
        
        # Retry the task
        try:
            self.retry(countdown=60)  # Retry after 60 seconds
        except Exception as retry_error:
            logger.error(f"Max retries exceeded for resume {resume_id}: {str(retry_error)}")
            return {'error': str(e)}


@shared_task
def cleanup_old_resumes():
    """Cleanup old unprocessed resumes (optional)"""
    from datetime import timedelta
    
    threshold = timezone.now() - timedelta(days=7)
    old_resumes = Resume.objects.filter(
        created_at__lt=threshold,
        is_processed=False
    )
    
    count = old_resumes.count()
    old_resumes.delete()
    
    logger.info(f"Cleaned up {count} old unprocessed resumes")
    return {'cleaned': count}