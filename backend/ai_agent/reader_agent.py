import asyncio
from typing import Optional
from agents import Runner, set_tracing_disabled, Agent, AsyncOpenAI, OpenAIChatCompletionsModel, AgentOutputSchema
from .schemas import ResumeData
import logging
from dotenv import load_dotenv
from backend.settings import BASE_DIR
import os

load_dotenv(BASE_DIR / ".env")

set_tracing_disabled(True)

logger = logging.getLogger(__name__)

GEMINI_BASE_URL = os.getenv('BASE_URL')


class ReaderAgent:
    
    def __init__(self, gemini_api_key: str):
        self.gemini_api_key = gemini_api_key
        self._setup_client()
    
    def _setup_client(self):
        try:
            self.gemini_client = AsyncOpenAI(
                api_key=self.gemini_api_key,
                base_url=GEMINI_BASE_URL
            )
            self.gemini_model = OpenAIChatCompletionsModel(
                openai_client=self.gemini_client,
                model="gemini-2.5-flash"
            )
            self.gemini_model_lite = OpenAIChatCompletionsModel(
                openai_client=self.gemini_client,
                model="gemini-2.5-flash-lite"
            )
            logger.info("Reader Agent initialized successfully")
        except Exception as e:
            logger.error(f"Failed to setup Gemini client: {str(e)}")
            raise
    
    def analyze_resume(self, extracted_text: str) -> Optional[ResumeData]:
        try:
            resume_analysis_agent = Agent(
                name="Resume Analysis Agent",
                model=self.gemini_model,
                instructions="""
                You are an expert Resume Data Extraction Agent. Parse the resume text and extract structured information.
                
                Extract:
                1. Contact Information: full name, email, phone, location, LinkedIn and Github
                2. Skills: technical and professional skills (max 15)
                3. Experience: total years and each position (title, company, duration, description)
                4. Education: degrees, institutions, years, field of study
                5. Professional Summary: 2-3 sentence summary
                6. Certifications, languages, notable projects
                
                Rules:
                - Only extract information present in the text
                - Leave fields empty/null if not available
                - Calculate total years from date ranges if possible
                """,
                # ✅ THE FIX: AgentOutputSchema is the VALUE passed to output_type
                output_type=AgentOutputSchema(ResumeData, strict_json_schema=False),
            )
            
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
        try:
            resume_analysis_agent = Agent(
                name="Resume Analysis Agent",
                model=self.gemini_model_lite,
                instructions="""
                Extract structured information from this resume:
                - Skills (max 15)
                - Experience (total years and positions)
                - Education
                - Professional summary (2-3 sentences)
                - Contact information
                """,
                # ✅ Same fix for async version
                output_type=AgentOutputSchema(ResumeData, strict_json_schema=False),
            )
            result = await Runner.run(
                starting_agent=resume_analysis_agent,
                input=extracted_text
            )
            return result.final_output
            
        except Exception as e:
            logger.error(f"Error in async resume analysis: {str(e)}")
            return None


def analyze_resume_with_key(api_key: str, extracted_text: str) -> Optional[ResumeData]:
    agent = ReaderAgent(api_key)
    return agent.analyze_resume(extracted_text)