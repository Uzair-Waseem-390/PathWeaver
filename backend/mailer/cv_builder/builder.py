"""
mailer/cv_builder/builder.py

ResumeBuilder:
  - Takes a user's active ResumeData + a JobAnalysis (AI recommendations)
  - Merges them: overwrites only the three fields AI suggested
    (skills, professional_summary, languages)
  - Renders the chosen template with Jinja2
  - Exports to PDF with WeasyPrint
  - Saves the PDF to MEDIA_ROOT/built_resumes/<user_id>/
  - Returns the relative file path for DB storage

Template resolution order:
  1. User's preferred template (stored on their profile or passed explicitly)
  2. First active built-in template
  3. Hardcoded fallback: cv2.html (always present on disk)
"""

import logging
import os
from datetime import datetime
from pathlib import Path
from typing import Optional

from django.conf import settings
from jinja2 import DictLoader, Environment, FileSystemLoader

logger = logging.getLogger(__name__)

# Directory where built-in templates live on disk
BUILTIN_TEMPLATE_DIR = Path(__file__).resolve().parent / "templates"


class ResumeBuilder:
    """
    Builds a PDF resume by merging resume data with AI recommendations.
    """

    def build(
        self,
        user,
        resume_data_obj,
        job_analysis,
        template_obj=None,
    ) -> Optional[str]:
        """
        Merge resume data + AI recommendations → render template → export PDF.

        Args:
            user:             User model instance
            resume_data_obj:  ResumeData model instance (active resume)
            job_analysis:     JobAnalysis model instance (AI output)
            template_obj:     ResumeTemplate model instance (optional;
                              resolved automatically if None)

        Returns:
            Relative file path (str) on success, None on failure.
        """
        try:
            # ── 1. Resolve template ──────────────────────────────────
            template_obj = template_obj or _resolve_template(user)
            html_source, is_disk_template = _load_template_source(template_obj)

            # ── 2. Build merged data dict ────────────────────────────
            data = _build_data_dict(resume_data_obj, job_analysis)

            # ── 3. Render HTML ───────────────────────────────────────
            if is_disk_template:
                env = Environment(
                    loader=FileSystemLoader(str(BUILTIN_TEMPLATE_DIR))
                )
                tmpl = env.get_template(f"{template_obj.slug}.html")
            else:
                # Custom template stored in DB
                env = Environment(loader=DictLoader({"custom.html": html_source}))
                tmpl = env.get_template("custom.html")

            html_content = tmpl.render(**data)

            # ── 4. Export PDF ────────────────────────────────────────
            output_path = _get_output_path(user)
            _render_pdf(html_content, output_path)

            rel_path = os.path.relpath(output_path, settings.MEDIA_ROOT)
            logger.info(f"✅ Resume built: {rel_path}")
            return rel_path

        except Exception as exc:
            logger.error(f"ResumeBuilder failed for user {user.email}: {exc}")
            return None


# ─────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────

def _resolve_template(user):
    """
    Pick the best template for this user.
    Priority: user's preferred template → first active builtin → None (disk fallback)
    """
    from mailer.models import ResumeTemplate

    # Check if user has a preferred template saved
    preferred = (
        ResumeTemplate.objects.filter(owner=user, is_active=True)
        .order_by("-updated_at")
        .first()
    )
    if preferred:
        return preferred

    # Fall back to first active built-in
    builtin = ResumeTemplate.objects.filter(
        template_type="builtin", is_active=True
    ).first()
    if builtin:
        return builtin

    return None


def _load_template_source(template_obj) -> tuple[str, bool]:
    """
    Returns (html_source_or_slug, is_disk_template).
    is_disk_template=True  → template lives on disk, load by slug filename
    is_disk_template=False → template HTML is in DB
    """
    if template_obj is None:
        # Hard fallback — use cv2.html from disk
        return ("cv2", True)

    if template_obj.template_type == "builtin":
        return (template_obj.slug, True)

    # Custom template — HTML stored in DB
    return (template_obj.html_content, False)


def _build_data_dict(resume_data_obj, job_analysis) -> dict:
    """
    Build the template context by taking the user's resume data
    and OVERWRITING only the three fields AI recommended.

    This preserves all other resume data (experience, education,
    projects, certifications etc.) and only improves what AI suggested.
    """
    # ── Start with existing resume data ────────────────────────────
    skills   = list(resume_data_obj.skills or [])
    summary  = resume_data_obj.professional_summary or ""
    languages = list(resume_data_obj.languages or [])

    # ── Overwrite with AI recommendations ──────────────────────────
    if job_analysis.skill_recommendations:
        # Merge: keep existing skills, append new ones AI recommends
        existing_lower = {s.lower() for s in skills}
        for new_skill in job_analysis.skill_recommendations:
            if new_skill.lower() not in existing_lower:
                skills.append(new_skill)

    if job_analysis.summary_recommendations:
        # Replace summary entirely with AI-improved version
        summary = job_analysis.summary_recommendations

    if job_analysis.language_recommendations:
        existing_lang_lower = {l.lower() for l in languages}
        for lang in job_analysis.language_recommendations:
            if lang.lower() not in existing_lang_lower:
                languages.append(lang)

    # ── Build flat experience list ──────────────────────────────────
    experience = []
    for exp in (resume_data_obj.experience or []):
        experience.append({
            "role":        exp.get("title", ""),
            "company":     exp.get("company", ""),
            "duration":    exp.get("duration", ""),
            "location":    exp.get("location", ""),
            "description": _to_bullet_list(exp.get("description", "")),
        })

    # ── Build flat education list ───────────────────────────────────
    education = []
    for edu in (resume_data_obj.education or []):
        education.append({
            "degree":    edu.get("degree", ""),
            "institute": edu.get("institution", ""),
            "year":      edu.get("year", ""),
            "score":     edu.get("cgpa", edu.get("score", "")),
        })

    # ── Build projects list ─────────────────────────────────────────
    projects = []
    for proj in (resume_data_obj.projects or []):
        projects.append({
            "title":       proj.get("title", ""),
            "stack":       proj.get("stack", proj.get("technologies", "")),
            "duration":    proj.get("duration", ""),
            "description": _to_bullet_list(proj.get("description", "")),
        })

    job = job_analysis.get_job()

    return {
        # Identity
        "name":     resume_data_obj.full_name or "",
        "email":    resume_data_obj.email or "",
        "phone":    resume_data_obj.phone or "",
        "location": resume_data_obj.location or "",
        "linkedin": resume_data_obj.linkedin_url or "",
        "github":   "",   # not stored separately — user can add via custom template

        # AI-merged fields
        "skills":              skills,
        "professional_summary": summary,
        "languages":           languages,

        # Unchanged resume sections
        "experience":    experience,
        "education":     education,
        "projects":      projects,
        "certifications": resume_data_obj.certifications or [],
        "achievements":  [],   # cv2.html field — not in ResumeData, left empty

        # cv2.html flat fields
        "title":   "",   # job title under name — not stored, user fills via template
        "website": "",

        # Job context (available to template if desired)
        "job_title":   job.title   if job else "",
        "job_company": job.company if job else "",
        "job_url":     job.url     if job else "",
        "match_score": job_analysis.match_score,

        # Categorised skills for cv.html
        "technical_skills": {
            "Skills":    skills,
            "Languages": languages,
        },

        # Participation / achievements (cv2.html) — empty by default
        "participation": [],
    }


def _to_bullet_list(value) -> list:
    """Convert a string or list to a list of bullet strings."""
    if isinstance(value, list):
        return value
    if isinstance(value, str) and value.strip():
        return [value.strip()]
    return []


def _get_output_path(user) -> str:
    """
    Build the full output path for this user's PDF.
    e.g. MEDIA_ROOT/built_resumes/42/cv_20260317_235900.pdf
    """
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    user_dir  = os.path.join(settings.MEDIA_ROOT, "built_resumes", str(user.pk))
    os.makedirs(user_dir, exist_ok=True)
    return os.path.join(user_dir, f"cv_{timestamp}.pdf")


def _render_pdf(html_content: str, output_path: str) -> None:
    """Render HTML → PDF using WeasyPrint."""
    from weasyprint import HTML
    HTML(
        string=html_content,
        base_url=str(BUILTIN_TEMPLATE_DIR),
    ).write_pdf(output_path)