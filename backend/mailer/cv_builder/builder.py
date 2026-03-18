"""
mailer/cv_builder/builder.py

Template resolution order:
  1. Explicitly passed template_obj (e.g. from a manual trigger with template_id)
  2. User's saved preference (UserTemplatePreference) — works for builtin AND custom
  3. First active builtin (cv2 preferred)
  4. Hard fallback: cv2.html on disk

Builtin templates:  cv.html, cv2.html, cv3.html, cv4.html  (all in this directory)
Custom templates:   HTML stored in DB, rendered via DictLoader
"""

import logging
import os
from datetime import datetime
from pathlib import Path
from typing import Optional

from django.conf import settings
from jinja2 import DictLoader, Environment, FileSystemLoader

logger = logging.getLogger(__name__)

# Directory where built-in template files live
BUILTIN_TEMPLATE_DIR = Path(__file__).resolve().parent / "templates"

# All valid builtin slugs — update this when adding new templates
BUILTIN_SLUGS = {"cv", "cv2", "cv3", "cv4"}


class ResumeBuilder:
    """
    Builds a PDF resume by merging the user's active resume data
    with AI recommendations from a JobAnalysis object.
    """

    def build(
        self,
        user,
        resume_data_obj,
        job_analysis,
        template_obj=None,
    ) -> Optional[str]:
        """
        Merge data → render Jinja2 template → export PDF.

        Returns relative file path (str) on success, None on failure.
        """
        try:
            # ── 1. Resolve template ──────────────────────────────────
            template_obj = template_obj or _resolve_template(user)

            # ── 2. Build context dict ────────────────────────────────
            context = _build_context(resume_data_obj, job_analysis)

            # ── 3. Render HTML ───────────────────────────────────────
            html_content = _render_template(template_obj, context)

            # ── 4. Export PDF ────────────────────────────────────────
            output_path = _get_output_path(user)
            _write_pdf(html_content, output_path)

            rel_path = os.path.relpath(output_path, settings.MEDIA_ROOT)
            logger.info(f"✅ Resume built → {rel_path}")
            return rel_path

        except Exception as exc:
            logger.error(f"ResumeBuilder failed for {user.email}: {exc}")
            return None


# ─────────────────────────────────────────────────────────────────
# Template resolution
# ─────────────────────────────────────────────────────────────────

def _resolve_template(user):
    """
    Pick the best template for this user using this priority:
      1. UserTemplatePreference (covers both builtin and custom)
      2. First active builtin (cv2)
      3. None → caller falls back to cv2.html hard-coded slug
    """
    from mailer.models import UserTemplatePreference, ResumeTemplate

    # Check saved preference
    try:
        pref = UserTemplatePreference.objects.select_related("template").get(user=user)
        if pref.template and pref.template.is_active:
            return pref.template
    except UserTemplatePreference.DoesNotExist:
        pass

    # Fall back to cv2 builtin
    return ResumeTemplate.objects.filter(
        template_type="builtin", is_active=True, slug="cv2"
    ).first() or ResumeTemplate.objects.filter(
        template_type="builtin", is_active=True
    ).first()


def _render_template(template_obj, context: dict) -> str:
    """Render the Jinja2 template with the given context."""
    if template_obj is None or (
        template_obj.template_type == "builtin"
        and template_obj.slug in BUILTIN_SLUGS
    ):
        # Builtin: load from disk
        slug = template_obj.slug if template_obj else "cv2"
        env  = Environment(loader=FileSystemLoader(str(BUILTIN_TEMPLATE_DIR)))
        tmpl = env.get_template(f"{slug}.html")
    else:
        # Custom: HTML stored in DB
        if not template_obj.html_content:
            raise ValueError(f"Custom template '{template_obj.name}' has no HTML content.")
        env  = Environment(loader=DictLoader({"custom.html": template_obj.html_content}))
        tmpl = env.get_template("custom.html")

    return tmpl.render(**context)


# ─────────────────────────────────────────────────────────────────
# Context building
# ─────────────────────────────────────────────────────────────────

def _build_context(resume_data_obj, job_analysis) -> dict:
    """
    Merge the user's active resume data with AI recommendations.
    Only overwrites: skills, professional_summary, languages.
    Everything else (experience, education, projects…) is unchanged.
    """
    # ── Start with existing data ────────────────────────────────────
    skills    = list(resume_data_obj.skills or [])
    summary   = resume_data_obj.professional_summary or ""
    languages = list(resume_data_obj.languages or [])

    # ── Merge AI recommendations ────────────────────────────────────
    # Skills: append new ones, never duplicate
    existing_skills_lower = {s.lower() for s in skills}
    for new_skill in (job_analysis.skill_recommendations or []):
        if new_skill.lower() not in existing_skills_lower:
            skills.append(new_skill)
            existing_skills_lower.add(new_skill.lower())

    # Summary: replace with AI version if provided
    if job_analysis.summary_recommendations:
        summary = job_analysis.summary_recommendations

    # Languages: append new ones, never duplicate
    existing_lang_lower = {l.lower() for l in languages}
    for lang in (job_analysis.language_recommendations or []):
        if lang.lower() not in existing_lang_lower:
            languages.append(lang)
            existing_lang_lower.add(lang.lower())

    # ── Flatten experience ──────────────────────────────────────────
    experience = []
    for exp in (resume_data_obj.experience or []):
        experience.append({
            "role":        exp.get("title", ""),
            "company":     exp.get("company", ""),
            "duration":    exp.get("duration", ""),
            "location":    exp.get("location", ""),
            "description": _to_list(exp.get("description", "")),
        })

    # ── Flatten education ───────────────────────────────────────────
    education = []
    for edu in (resume_data_obj.education or []):
        education.append({
            "degree":    edu.get("degree", ""),
            "institute": edu.get("institution", edu.get("institute", "")),
            "year":      edu.get("year", ""),
            "score":     edu.get("cgpa", edu.get("score", "")),
            "location":  edu.get("location", ""),
            "coursework": edu.get("coursework", []),
        })

    # ── Flatten projects ────────────────────────────────────────────
    projects = []
    for proj in (resume_data_obj.projects or []):
        projects.append({
            "title":       proj.get("title", ""),
            "stack":       proj.get("stack", proj.get("technologies", "")),
            "duration":    proj.get("duration", ""),
            "link":        proj.get("link", proj.get("url", "")),
            "description": _to_list(proj.get("description", "")),
        })

    job = job_analysis.get_job()

    return {
        # ── Identity ────────────────────────────────────────────────
        "name":     resume_data_obj.full_name or "",
        "email":    resume_data_obj.email or "",
        "phone":    resume_data_obj.phone or "",
        "location": resume_data_obj.location or "",
        "linkedin": resume_data_obj.linkedin_url or "",
        "github":   "",
        "portfolio": "",
        "website":  "",

        # ── AI-merged fields ─────────────────────────────────────────
        "skills":               skills,
        "languages":            languages,
        "professional_summary": summary,

        # ── Unchanged sections ───────────────────────────────────────
        "experience":      experience,
        "education":       education,
        "projects":        projects,
        "certifications":  resume_data_obj.certifications or [],
        "achievements":    [],
        "participation":   [],

        # ── Categorised skills dict (for cv.html) ────────────────────
        "technical_skills": {
            "Skills":    skills,
            "Languages": languages,
        },

        # ── Job context (optional use in template) ───────────────────
        "title":       "",           # job title under name — fill via template
        "job_title":   job.title   if job else "",
        "job_company": job.company if job else "",
        "job_url":     job.url     if job else "",
        "match_score": job_analysis.match_score,
    }


def _to_list(value) -> list:
    if isinstance(value, list):
        return value
    if isinstance(value, str) and value.strip():
        return [value.strip()]
    return []


# ─────────────────────────────────────────────────────────────────
# PDF export
# ─────────────────────────────────────────────────────────────────

def _get_output_path(user) -> str:
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    user_dir  = os.path.join(settings.MEDIA_ROOT, "built_resumes", str(user.pk))
    os.makedirs(user_dir, exist_ok=True)
    return os.path.join(user_dir, f"cv_{timestamp}.pdf")


def _write_pdf(html_content: str, output_path: str) -> None:
    from weasyprint import HTML
    HTML(
        string=html_content,
        base_url=str(BUILTIN_TEMPLATE_DIR),
    ).write_pdf(output_path)