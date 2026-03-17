"""
ai_agent/job_analyzer.py

Rate-limit handling strategy:
  1. Try with gemini-2.5-flash (primary model)
  2. On 429 → wait the retry-delay from the error response, then retry
  3. After MAX_RETRIES on flash → switch to gemini-2.5-flash-lite (lite model)
  4. On 429 on lite → wait and retry up to MAX_RETRIES again
  5. After exhausting all retries on both models → raise RateLimitExhausted
     so the Celery task can catch it, log it, and tell the user to retry later

This class is designed to be instantiated ONCE per user session (not once
per job), so the HTTP client is reused across all jobs for that user.
"""

import logging
import os
import re
import time
from typing import Any, Dict, Optional

from agents import (
    Agent,
    AgentOutputSchema,
    AsyncOpenAI,
    OpenAIChatCompletionsModel,
    Runner,
    set_tracing_disabled,
)
from dotenv import load_dotenv

from backend.settings import BASE_DIR
from .schemas import JobAnalysisResult

load_dotenv(BASE_DIR / ".env")
set_tracing_disabled(True)

logger = logging.getLogger(__name__)

GEMINI_BASE_URL = os.getenv("BASE_URL")

# ── Rate-limit retry config ───────────────────────────────────────
MAX_RETRIES_PER_MODEL = 3       # max attempts on each model before giving up
DEFAULT_RETRY_WAIT    = 20      # seconds to wait if no retry delay in error
MAX_RETRY_WAIT        = 120     # cap on any single wait (2 minutes)

# Model cascade: try flash first, fall back to lite
MODEL_CASCADE = [
    "gemini-2.5-flash",
    "gemini-2.5-flash-lite",
]


class RateLimitExhausted(Exception):
    """
    Raised when ALL models have been tried and ALL retry attempts have
    been exhausted due to 429 quota errors. The Celery task catches this
    and returns a clear error message to the user.
    """
    pass


class JobAnalyzerAgent:
    """
    Analyzes jobs against a resume. Instantiate ONCE per user,
    then call analyze_job() for each job — the HTTP client is reused.

    Rate-limit handling:
      - On 429: parse the retry delay from the error, wait, retry
      - After MAX_RETRIES_PER_MODEL: switch to the next model in MODEL_CASCADE
      - After all models exhausted: raise RateLimitExhausted
    """

    def __init__(self, gemini_api_key: str):
        self.gemini_api_key = gemini_api_key
        self._models: dict[str, OpenAIChatCompletionsModel] = {}
        self._client: Optional[AsyncOpenAI] = None
        self._setup_client()

    def _setup_client(self):
        try:
            self._client = AsyncOpenAI(
                api_key=self.gemini_api_key,
                base_url=GEMINI_BASE_URL,
            )
            # Pre-build all model objects so we don't recreate them on retry
            for model_name in MODEL_CASCADE:
                self._models[model_name] = OpenAIChatCompletionsModel(
                    openai_client=self._client,
                    model=model_name,
                )
            logger.info("JobAnalyzerAgent initialized.")
        except Exception as e:
            logger.error(f"Failed to setup Gemini client: {e}")
            raise

    def analyze_job(
        self,
        job_data: Dict[str, Any],
        resume_data: Dict[str, Any],
    ) -> Optional[JobAnalysisResult]:
        """
        Analyze job vs resume with full retry + model-fallback logic.

        Returns JobAnalysisResult on success.
        Returns None on non-rate-limit errors.
        Raises RateLimitExhausted when all models and retries are exhausted.
        """
        agent_input = _build_prompt(job_data, resume_data)
        title = job_data.get("title", "Unknown")

        for model_name in MODEL_CASCADE:
            model = self._models[model_name]
            logger.info(f"Trying model '{model_name}' for job: {title}")

            for attempt in range(1, MAX_RETRIES_PER_MODEL + 1):
                try:
                    result = self._run_agent(model, agent_input, title)
                    logger.info(
                        f"✅ Analysis complete [{model_name}] "
                        f"'{title}' → {result.match_score:.1f}%"
                    )
                    return result

                except Exception as exc:
                    error_str = str(exc)

                    if _is_rate_limit_error(error_str):
                        wait_secs = _parse_retry_delay(error_str)
                        logger.warning(
                            f"⚠ 429 rate limit on '{model_name}' "
                            f"(attempt {attempt}/{MAX_RETRIES_PER_MODEL}). "
                            f"Waiting {wait_secs}s before retry..."
                        )

                        if attempt < MAX_RETRIES_PER_MODEL:
                            time.sleep(wait_secs)
                            continue  # retry same model
                        else:
                            logger.warning(
                                f"Model '{model_name}' exhausted all retries. "
                                f"Trying next model..."
                            )
                            break  # move to next model in cascade

                    else:
                        # Non-rate-limit error — log and return None (skip this job)
                        logger.error(
                            f"Non-rate-limit error analyzing '{title}': {exc}"
                        )
                        return None

        # All models and retries exhausted
        raise RateLimitExhausted(
            f"Gemini API quota exhausted for all models {MODEL_CASCADE}. "
            f"The free tier limit (20 req/day) has been reached. "
            f"Please retry tomorrow or upgrade your Gemini API plan. "
            f"To retry manually: POST /api/jobs/trigger-analysis/"
        )

    def _run_agent(
        self,
        model: OpenAIChatCompletionsModel,
        agent_input: str,
        title: str,
    ) -> JobAnalysisResult:
        """
        Run the agent with a specific model. Raises on any error.
        """
        agent = Agent(
            name="Job Match Analyzer",
            model=model,
            instructions="""
You are an expert Job-Resume Match Analyzer.

Given a JOB and a RESUME you must:
1. Calculate a match_score (0-100) based on skill overlap, experience relevance, and overall fit.
2. Identify missing_skills: skills/technologies required by the job that are absent from the resume.
3. Identify matching_skills: skills present in BOTH the job requirements and the resume.
4. Provide skill_recommendations: specific, actionable skills the candidate should add or improve.
5. Provide summary_recommendations: how the candidate should rewrite their professional summary for this job.
6. Provide language_recommendations: programming languages or frameworks missing from the resume but needed for this job.

IMPORTANT RULES:
- Only recommend improvements for skills, professional_summary, and languages.
- Base recommendations ONLY on what is in the job description.
- Do NOT recommend skills already present in the resume.
- Match score must be realistic — do not inflate it.
- Respond ONLY with structured JSON matching the output schema.
""",
            output_type=AgentOutputSchema(JobAnalysisResult, strict_json_schema=False),
        )

        result = Runner.run_sync(
            starting_agent=agent,
            input=agent_input,
        )
        return result.final_output


# ─────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────

def _is_rate_limit_error(error_str: str) -> bool:
    """Return True if the error is a Gemini 429 / quota error."""
    return (
        "429" in error_str
        or "RESOURCE_EXHAUSTED" in error_str
        or "quota" in error_str.lower()
        or "rate limit" in error_str.lower()
        or "Too Many Requests" in error_str
    )


def _parse_retry_delay(error_str: str) -> int:
    """
    Extract the retry delay (in seconds) from a Gemini 429 error message.
    Falls back to DEFAULT_RETRY_WAIT if not found.
    Caps at MAX_RETRY_WAIT.
    """
    # Gemini returns: 'retryDelay': '18s'  or  'Please retry in 18.3s'
    patterns = [
        r"retryDelay['\"]?\s*:\s*['\"]?(\d+(?:\.\d+)?)s",
        r"retry in (\d+(?:\.\d+)?)s",
        r"retry after (\d+(?:\.\d+)?) seconds",
        r"(\d+(?:\.\d+)?)\s*seconds",
    ]
    for pattern in patterns:
        match = re.search(pattern, error_str, re.IGNORECASE)
        if match:
            delay = int(float(match.group(1))) + 2  # add 2s buffer
            return min(delay, MAX_RETRY_WAIT)

    return DEFAULT_RETRY_WAIT


def _build_prompt(job_data: Dict[str, Any], resume_data: Dict[str, Any]) -> str:
    return f"""
=== JOB DETAILS ===
Title      : {job_data.get('title', 'N/A')}
Company    : {job_data.get('company', 'N/A')}
Description: {job_data.get('description') or job_data.get('summary') or 'N/A'}
Skills     : {job_data.get('skills', [])}
Keywords   : {job_data.get('keywords', [])}

=== RESUME DETAILS ===
Name                : {resume_data.get('full_name', 'N/A')}
Skills              : {resume_data.get('skills', [])}
Professional Summary: {resume_data.get('professional_summary', 'N/A')}
Languages           : {resume_data.get('languages', [])}
Experience          : {resume_data.get('experience', [])}
Education           : {resume_data.get('education', [])}

Please analyze the above job against the resume and produce a structured result.
"""


# ─────────────────────────────────────────────────────────────────
# Public convenience function (used by tasks.py)
# ─────────────────────────────────────────────────────────────────

def analyze_job_with_key(
    api_key: str,
    job_data: Dict[str, Any],
    resume_data: Dict[str, Any],
    agent: Optional["JobAnalyzerAgent"] = None,
) -> Optional[JobAnalysisResult]:
    """
    Convenience wrapper. Pass an existing `agent` instance to reuse the
    HTTP client across multiple jobs (recommended for batch analysis).
    If no agent is passed, a new one is created (backwards compatible).
    """
    if agent is None:
        agent = JobAnalyzerAgent(api_key)
    return agent.analyze_job(job_data, resume_data)