import asyncio
from typing import Optional
from agents import Runner, set_tracing_disabled, Agent, AsyncOpenAI, OpenAIChatCompletionsModel
from .schemas import ResumeData
import logging

# Disable tracing for development
set_tracing_disabled(True)

logger = logging.getLogger(__name__)

# Gemini API configuration
GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai/"


class ReaderAgent:
    """
    Reader Agent for parsing and extracting structured data from resumes
    Uses user's own Gemini API key for processing
    """
    
    def __init__(self, gemini_api_key: str):
        """
        Initialize the Reader Agent with user's Gemini API key
        
        Args:
            gemini_api_key: User's Gemini API key
        """
        self.gemini_api_key = gemini_api_key
        self._setup_client()
    
    def _setup_client(self):
        """Setup the Gemini client and models"""
        try:
            self.gemini_client = AsyncOpenAI(
                api_key=self.gemini_api_key,
                base_url=GEMINI_BASE_URL
            )
            
            # Primary model for detailed analysis
            self.gemini_model = OpenAIChatCompletionsModel(
                openai_client=self.gemini_client,
                model="gemini-1.5-pro"  # Using stable model
            )
            
            # Lite model for faster processing if needed
            self.gemini_model_lite = OpenAIChatCompletionsModel(
                openai_client=self.gemini_client,
                model="gemini-1.5-flash"
            )
            
            logger.info("Reader Agent initialized successfully")
        except Exception as e:
            logger.error(f"Failed to setup Gemini client: {str(e)}")
            raise
    
    def analyze_resume(self, extracted_text: str) -> Optional[ResumeData]:
        """
        Analyze resume text and extract structured information
        
        Args:
            extracted_text: Raw text extracted from resume PDF/DOCX
            
        Returns:
            ResumeData object with structured information
        """
        try:
            # Create the analysis agent
            resume_analysis_agent = Agent(
                name="Resume Analysis Agent",
                model=self.gemini_model,
                instructions="""
                You are an expert **Resume Data Extraction Agent**. Your task is to parse resume text and extract structured information.
                
                ### Extraction Requirements:
                
                1. **Contact Information**:
                   - Full name
                   - Email address
                   - Phone number
                   - Location (city, state)
                   - LinkedIn profile (if available)
                
                2. **Skills**:
                   - Extract technical and professional skills
                   - Focus on specific technologies, tools, and methodologies
                   - Maximum 15 most relevant skills
                
                3. **Experience**:
                   - Calculate total years of professional experience
                   - For each position, extract:
                     * Job title
                     * Company name
                     * Duration (e.g., "Jan 2020 - Dec 2022")
                     * Key responsibilities (brief)
                
                4. **Education**:
                   - List all degrees and certifications
                   - Include institution names
                   - Graduation years if available
                   - Field of study
                
                5. **Professional Summary**:
                   - Generate a concise 2-3 sentence summary
                   - Highlight key expertise and career level
                
                6. **Additional Information**:
                   - Professional certifications
                   - Languages known
                   - Notable projects
                
                ### Rules:
                - Be accurate and only extract information present in the text
                - If information is not available, leave fields empty/null
                - For total years, calculate from date ranges if possible
                - Prioritize most recent and relevant information
                
                Your output MUST strictly follow the provided JSON schema.
                """,
                output_type=ResumeData,
            )
            
            # Run the agent synchronously
            logger.info("Starting resume analysis...")
            result = Runner.run_sync(
                starting_agent=resume_analysis_agent,
                input=extracted_text
            )
            
            logger.info("Resume analysis completed successfully")
            return result.final_output
            
        except Exception as e:
            logger.error(f"Error analyzing resume: {str(e)}")
            return None
    
    async def analyze_resume_async(self, extracted_text: str) -> Optional[ResumeData]:
        """
        Async version of analyze_resume
        """
        try:
            resume_analysis_agent = Agent(
                name="Resume Analysis Agent",
                model=self.gemini_model_lite,  # Use lite model for async
                instructions="""
                Extract structured information from this resume:
                - Skills (max 15)
                - Experience (total years and positions)
                - Education
                - Professional summary (2-3 sentences)
                - Contact information
                """,
                output_type=ResumeData,
            )
            
            result = await Runner.run(
                starting_agent=resume_analysis_agent,
                input=extracted_text
            )
            
            return result.final_output
            
        except Exception as e:
            logger.error(f"Error in async resume analysis: {str(e)}")
            return None


# Convenience function for sync usage
def analyze_resume_with_key(api_key: str, extracted_text: str) -> Optional[ResumeData]:
    """
    Convenience function to analyze resume with given API key
    
    Args:
        api_key: User's Gemini API key
        extracted_text: Raw text from resume
        
    Returns:
        ResumeData object or None if failed
    """
    agent = ReaderAgent(api_key)
    return agent.analyze_resume(extracted_text)