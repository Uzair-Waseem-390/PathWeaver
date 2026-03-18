from pydantic import BaseModel, Field
from typing import List, Optional, Annotated

class Position(BaseModel):
    title: str = Field(..., description="Job title/position")
    company: str = Field(..., description="Company name")
    years: str = Field(..., description="Duration (e.g., '2018-2023' or '2 years')")
    description: Optional[str] = Field(None, description="Brief description of responsibilities")

class Experience(BaseModel):
    total_years: Optional[float] = Field(None, description="Total years of professional experience")
    positions: List[Position] = Field(default_factory=list, description="List of positions held")

class Education(BaseModel):
    degree: str = Field(..., description="Degree or certification name")
    institution: str = Field(..., description="School/University name")
    year: Optional[str] = Field(None, description="Graduation year or period")
    field: Optional[str] = Field(None, description="Field of study")

class Contact(BaseModel):
    name: Optional[str] = Field(None, description="Full name")
    email: Optional[str] = Field(None, description="Email address")
    phone: Optional[str] = Field(None, description="Phone number")
    location: Optional[str] = Field(None, description="City/State/Location")
    linkedin: Optional[str] = Field(None, description="LinkedIn profile URL")
    github: Optional[str] = Field(None, description="Github profile URL")

class ResumeData(BaseModel):
    contact: Contact = Field(default_factory=Contact, description="Contact information")
    skills: Annotated[List[str], Field(max_length=15)] = Field(
        default_factory=list, 
        description="Technical/professional skills (max 15 items)."
    )
    experience: Experience = Field(default_factory=Experience, description="Professional work experience.")
    education: List[Education] = Field(default_factory=list, description="Educational degrees or certifications.")
    summary: str = Field("", description="Brief professional summary (2-3 sentences).")
    certifications: List[str] = Field(default_factory=list, description="Professional certifications")
    languages: List[str] = Field(default_factory=list, description="Languages known")
    projects: List[dict] = Field(default_factory=list, description="Notable projects")




class JobAnalysisResult(BaseModel):
    """
    Structured output from the Job Analyzer Agent.
 
    Agent ONLY recommends improvements in three areas:
      - skills (skill_recommendations)
      - professional_summary (summary_recommendations)
      - languages (language_recommendations)
    """
 
    match_score: float = Field(
        ...,
        ge=0,
        le=100,
        description="Match score percentage (0-100)",
    )
    missing_skills: List[str] = Field(
        default_factory=list,
        description="Skills required by the job but absent from the resume",
    )
    matching_skills: List[str] = Field(
        default_factory=list,
        description="Skills present in both the job requirements and the resume",
    )
    skill_recommendations: List[str] = Field(
        default_factory=list,
        description="Specific skills the candidate should add or improve",
    )
    summary_recommendations: str = Field(
        "",
        description="How to rewrite the professional summary to better target this job",
    )
    language_recommendations: List[str] = Field(
        default_factory=list,
        description="Programming languages or frameworks to add/improve",
    )