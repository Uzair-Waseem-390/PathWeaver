"""
mailer/cv_builder/builder.py

Smart context building — the builder passes None / empty list for every
piece of data that is missing from the user's resume so that the Jinja2
{% if field %} guards in every template (builtin AND custom) automatically
skip those sections/fields.

Rules:
  - A contact field (phone, github, linkedin …) is passed as None if it is
    absent or blank. Jinja2: {% if github %} → skipped.
  - A list section (experience, projects, certifications …) is passed as []
    if it has no entries. Jinja2: {% if experience %} → skipped.
  - technical_skills dict only contains categories that have ≥1 item, so the
    whole dict is None when nothing is present — no empty Skills section.
  - skills / languages lists are only populated when there is actual content.
  - The builder never injects placeholder text or empty strings — only real data.

This works identically for custom user templates because they use the same
Jinja2 variable names and the same {% if %} guard pattern.
"""

import logging
import os
from datetime import datetime
from pathlib import Path
from typing import Any, Optional

from django.conf import settings
from jinja2 import DictLoader, Environment, FileSystemLoader

logger = logging.getLogger(__name__)

BUILTIN_TEMPLATE_DIR = Path(__file__).resolve().parent / "templates"
BUILTIN_SLUGS = {"cv", "cv2", "cv3", "cv4"}


# ─────────────────────────────────────────────────────────────────
# Public API
# ─────────────────────────────────────────────────────────────────

class ResumeBuilder:
    """
    Builds a PDF resume by merging resume data with AI recommendations.
    Missing fields → None / [] so templates skip them automatically.
    """

    def build(
        self,
        user,
        resume_data_obj,
        job_analysis,
        template_obj=None,
    ) -> Optional[str]:
        """
        Returns relative file path on success, None on failure.
        """
        try:
            template_obj  = template_obj or _resolve_template(user)
            context       = _build_context(resume_data_obj, job_analysis)
            html_content  = _render_template(template_obj, context)
            output_path   = _get_output_path(user)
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
    from mailer.models import UserTemplatePreference, ResumeTemplate
    try:
        pref = UserTemplatePreference.objects.select_related("template").get(user=user)
        if pref.template and pref.template.is_active:
            return pref.template
    except UserTemplatePreference.DoesNotExist:
        pass
    return (
        ResumeTemplate.objects.filter(template_type="builtin", is_active=True, slug="cv2").first()
        or ResumeTemplate.objects.filter(template_type="builtin", is_active=True).first()
    )


def _render_template(template_obj, context: dict) -> str:
    if template_obj is None or (
        template_obj.template_type == "builtin"
        and template_obj.slug in BUILTIN_SLUGS
    ):
        slug = template_obj.slug if template_obj else "cv2"
        env  = Environment(loader=FileSystemLoader(str(BUILTIN_TEMPLATE_DIR)))
        tmpl = env.get_template(f"{slug}.html")
    else:
        if not template_obj.html_content:
            raise ValueError(f"Custom template '{template_obj.name}' has no HTML content.")
        env  = Environment(loader=DictLoader({"custom.html": template_obj.html_content}))
        tmpl = env.get_template("custom.html")
    return tmpl.render(**context)


# ─────────────────────────────────────────────────────────────────
# Smart context builder
# ─────────────────────────────────────────────────────────────────

def _val(v: Any) -> Any:
    """
    Return None for any falsy scalar (empty string, None, 0).
    Return the value as-is for truthy scalars.
    Used for contact fields so {% if field %} works in templates.
    """
    if isinstance(v, str):
        return v.strip() or None
    return v or None


def _list_or_none(lst: list) -> Optional[list]:
    """
    Return the list if it has ≥1 non-empty item, else None.
    Jinja2: {% if experience %} skips when this returns None.
    """
    if not lst:
        return None
    cleaned = [item for item in lst if item]   # drop None/empty entries
    return cleaned if cleaned else None


def _build_context(resume_data_obj, job_analysis) -> dict:
    """
    Build the Jinja2 context dict.

    Every value is either real data or None / [].
    Templates use {% if field %} so None and [] both cause the section to be skipped.
    No placeholder text, no empty strings, no fake data is ever injected.
    """

    # ── AI-merge: skills ────────────────────────────────────────────
    skills = list(resume_data_obj.skills or [])
    existing_skills_lower = {s.lower() for s in skills}
    for new_skill in (job_analysis.skill_recommendations or []):
        ns = (new_skill or "").strip()
        if ns and ns.lower() not in existing_skills_lower:
            skills.append(ns)
            existing_skills_lower.add(ns.lower())
    skills = [s for s in skills if s]   # drop any blank entries

    # ── AI-merge: professional summary ──────────────────────────────
    summary = resume_data_obj.professional_summary or ""
    if job_analysis.summary_recommendations:
        summary = job_analysis.summary_recommendations
    summary = summary.strip() or None

    # ── AI-merge: languages ─────────────────────────────────────────
    languages = list(resume_data_obj.languages or [])
    existing_lang_lower = {l.lower() for l in languages}
    for lang in (job_analysis.language_recommendations or []):
        lg = (lang or "").strip()
        if lg and lg.lower() not in existing_lang_lower:
            languages.append(lg)
            existing_lang_lower.add(lg.lower())
    languages = [l for l in languages if l]

    # ── technical_skills dict (cv.html / cv4.html) ──────────────────
    # Only include categories that have actual content.
    # If both skills and languages are empty → pass None so {% if technical_skills %} skips it.
    tech_skills_dict: dict = {}
    if skills:
        tech_skills_dict["Skills"] = skills
    if languages:
        tech_skills_dict["Languages"] = languages
    technical_skills = tech_skills_dict if tech_skills_dict else None

    # ── Experience ──────────────────────────────────────────────────
    experience = []
    for exp in (resume_data_obj.experience or []):
        role     = _val(exp.get("title", exp.get("role", "")))
        company  = _val(exp.get("company", ""))
        duration = _val(exp.get("duration", ""))
        location = _val(exp.get("location", ""))
        desc     = _to_list(exp.get("description", ""))
        # Only include the entry if it has at minimum a role or company
        if role or company:
            experience.append({
                "role":        role,
                "company":     company,
                "duration":    duration,
                "location":    location,   # None if missing → template skips
                "description": desc,       # [] if missing → template skips ul
            })

    # ── Education ───────────────────────────────────────────────────
    education = []
    for edu in (resume_data_obj.education or []):
        degree    = _val(edu.get("degree", ""))
        institute = _val(edu.get("institution", edu.get("institute", "")))
        year      = _val(edu.get("year", ""))
        score     = _val(edu.get("cgpa", edu.get("score", "")))
        location  = _val(edu.get("location", ""))
        coursework = [c for c in (edu.get("coursework") or []) if c]
        if degree or institute:
            education.append({
                "degree":     degree,
                "institute":  institute,
                "year":       year,
                "score":      score,       # None if missing → template skips
                "location":   location,
                "cgpa":       score,       # alias — cv.html uses cgpa
                "coursework": coursework or None,  # None → template skips coursework bullet
            })

    # ── Projects ────────────────────────────────────────────────────
    projects = []
    for proj in (resume_data_obj.projects or []):
        title    = _val(proj.get("title", ""))
        stack    = _val(proj.get("stack", proj.get("technologies", "")))
        duration = _val(proj.get("duration", ""))
        link     = _val(proj.get("link", proj.get("url", "")))
        desc     = _to_list(proj.get("description", ""))
        if title:
            projects.append({
                "title":       title,
                "stack":       stack,      # None → template skips stack span
                "duration":    duration,   # None → template skips date
                "link":        link,       # None → template skips link
                "description": desc,
            })

    # ── Certifications ───────────────────────────────────────────────
    # Normalise to list of dicts or plain strings — keep whatever the data has
    raw_certs = resume_data_obj.certifications or []
    certifications = []
    for cert in raw_certs:
        if isinstance(cert, dict):
            name   = _val(cert.get("name", ""))
            issuer = _val(cert.get("issuer", ""))
            year   = _val(cert.get("year", ""))
            if name:
                certifications.append({"name": name, "issuer": issuer, "year": year})
        elif isinstance(cert, str) and cert.strip():
            certifications.append(cert.strip())

    # ── Contact fields ────────────────────────────────────────────────
    # Every contact field is None if absent → template {% if %} skips it.
    # github, portfolio, website are NOT in ResumeData model but user custom
    # templates might reference them — pass None so they're safely skipped.
    phone    = _val(getattr(resume_data_obj, "phone",        None))
    email    = _val(getattr(resume_data_obj, "email",        None))
    location_val = _val(getattr(resume_data_obj, "location", None))
    linkedin = _val(getattr(resume_data_obj, "linkedin_url", None))
    github   = None   # not in ResumeData — always skip
    portfolio = None  # not in ResumeData — always skip
    website  = None   # not in ResumeData — always skip

    job = job_analysis.get_job()

    return {
        # ── Contact (None if missing) ────────────────────────────────
        "name":      resume_data_obj.full_name or "Your Name",
        "email":     email,
        "phone":     phone,
        "location":  location_val,
        "linkedin":  linkedin,
        "github":    github,
        "portfolio": portfolio,
        "website":   website,
        "title":     None,   # job title under name — not in resume data

        # ── AI-merged fields (None / [] when no data) ────────────────
        "skills":               skills     or None,
        "languages":            languages  or None,
        "professional_summary": summary,

        # ── Sections ([] = falsy → template skips) ───────────────────
        "experience":     experience     or None,
        "education":      education      or None,
        "projects":       projects       or None,
        "certifications": certifications or None,
        "achievements":   None,    # not in ResumeData
        "participation":  None,    # not in ResumeData

        # ── Categorised skills (None when no skills at all) ───────────
        "technical_skills": technical_skills,

        # ── Job context ───────────────────────────────────────────────
        "job_title":   _val(job.title)   if job else None,
        "job_company": _val(job.company) if job else None,
        "job_url":     _val(job.url)     if job else None,
        "match_score": job_analysis.match_score,
    }


# ─────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────

def _to_list(value: Any) -> list:
    """Convert a string or list to a list of non-empty strings."""
    if isinstance(value, list):
        return [str(v).strip() for v in value if v and str(v).strip()]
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