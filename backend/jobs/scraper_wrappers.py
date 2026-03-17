"""
jobs/scraper_wrappers.py

Key design decision:
  Jobs are GLOBAL (not per-user). We scrape once with a union of all users'
  keywords/locations and save to the shared DB tables (JoinRiseJob, WeWorkRemotelyJob).

  Per-user relevance filtering happens at ANALYSIS time (job_analyzer agent),
  not at scrape time. This avoids running identical HTTP requests N times
  for N users.

  The only user-specific data is: what keywords to search for and whether
  to include remote/onsite filtering. We build a union set of all users'
  keywords so one scrape run captures everything any user might care about.
"""

import logging
from contextlib import redirect_stdout
from datetime import datetime
from io import StringIO

from django.utils import timezone

from .models import JoinRiseJob, WeWorkRemotelyJob
from user.models import User

# Import your tested scrapers — we DO NOT change their internal logic
from . import joinrise_jobs
from . import weworkremotely_scraper

logger = logging.getLogger(__name__)


# ─────────────────────────────────────────────────────────────────
# JoinRise wrapper
# ─────────────────────────────────────────────────────────────────

class JoinRiseScraperWrapper:

    @staticmethod
    def run_for_all_users(users) -> dict:
        """
        Build a union of all users' keywords + locations, run the scraper
        once, and save results to DB.

        Returns:
            { success, jobs_found, jobs_saved, output }
        """
        # ── Build union keyword / location sets ──────────────────
        all_keywords: list[str] = []
        has_remote = False
        has_onsite = False
        cities: list[str] = []
        countries: list[str] = []

        for u in users:
            kws = u.keywords if isinstance(u.keywords, list) else []
            for kw in kws:
                if kw and kw not in all_keywords:
                    all_keywords.append(kw)
            if u.city:
                cities.append(u.city)
                has_onsite = True
            if u.country:
                countries.append(u.country)
                has_onsite = True
            # If any user wants remote, include remote jobs
            has_remote = True  # JoinRise: always fetch remote too

        if not all_keywords:
            return {"success": True, "jobs_found": 0, "jobs_saved": 0, "output": "No keywords"}

        locations: list[str] = []
        if has_remote:
            locations.append("remote")
        if has_onsite:
            locations.append("onsite")
        if not locations:
            locations = ["remote"]

        # Use the first user's city/country as representative for onsite filter
        city = cities[0] if cities else ""
        country = countries[0] if countries else ""

        # ── Patch module globals (restore in finally) ────────────
        orig_interested = joinrise_jobs.interested[:]
        orig_locations = joinrise_jobs.locations[:]
        orig_city = joinrise_jobs.city
        orig_country = joinrise_jobs.country

        try:
            joinrise_jobs.interested = all_keywords
            joinrise_jobs.locations = locations
            joinrise_jobs.city = city
            joinrise_jobs.country = country

            output_buf = StringIO()
            with redirect_stdout(output_buf):
                fresh_jobs = joinrise_jobs.fetch_all_jobs()
                location_filtered = [
                    j for j in fresh_jobs if joinrise_jobs.matches_location(j)
                ]
                by_interest = joinrise_jobs.filter_by_interests(location_filtered)

                seen_ids: set[str] = set()
                final_jobs: list[dict] = []
                for keyword, jobs in by_interest.items():
                    for job in jobs:
                        jid = job.get("_id")
                        if jid and jid not in seen_ids:
                            seen_ids.add(jid)
                            structured = joinrise_jobs.structure_job(job)
                            structured["matched_keyword"] = keyword
                            final_jobs.append(structured)

            jobs_saved = JoinRiseScraperWrapper.save_jobs_to_db(final_jobs)

            return {
                "success": True,
                "jobs_found": len(final_jobs),
                "jobs_saved": jobs_saved,
                "output": output_buf.getvalue(),
            }

        except Exception as e:
            logger.error(f"JoinRise scraper error: {e}")
            return {"success": False, "error": str(e), "jobs_found": 0, "jobs_saved": 0}

        finally:
            joinrise_jobs.interested = orig_interested
            joinrise_jobs.locations = orig_locations
            joinrise_jobs.city = orig_city
            joinrise_jobs.country = orig_country

    @staticmethod
    def save_jobs_to_db(jobs: list[dict]) -> int:
        saved = 0
        for job_data in jobs:
            try:
                # Skip if already exists (dedup)
                if JoinRiseJob.objects.filter(job_id=job_data["id"]).exists():
                    continue

                created_at = datetime.fromisoformat(
                    job_data["created_at"].replace("Z", "+00:00")
                )

                JoinRiseJob.objects.create(
                    job_id=job_data["id"],
                    title=job_data["title"],
                    company=job_data["company"],
                    location=job_data.get("location"),
                    work_model=job_data.get("work_model"),
                    employment_type=job_data.get("employment"),
                    seniority=job_data.get("seniority"),
                    department=job_data.get("department"),
                    salary_min=job_data.get("salary_min"),
                    salary_max=job_data.get("salary_max"),
                    summary=job_data.get("summary"),
                    keywords=job_data.get("keywords", []),
                    skills=job_data.get("skills", []),
                    url=job_data["url"],
                    created_at=created_at,
                    matched_keyword=job_data.get("matched_keyword"),
                )
                saved += 1

            except Exception as e:
                logger.error(f"Error saving JoinRise job {job_data.get('id')}: {e}")

        return saved


# ─────────────────────────────────────────────────────────────────
# WeWorkRemotely wrapper
# ─────────────────────────────────────────────────────────────────

class WeWorkRemotelyScraperWrapper:

    @staticmethod
    def run_for_all_users(users) -> dict:
        """
        Build a union of all users' keywords, run the scraper once,
        and save results to DB.
        """
        all_keywords: list[str] = []
        for u in users:
            kws = u.keywords if isinstance(u.keywords, list) else []
            for kw in kws:
                if kw and kw not in all_keywords:
                    all_keywords.append(kw)

        if not all_keywords:
            return {"success": True, "jobs_found": 0, "jobs_saved": 0, "output": "No keywords"}

        orig_interested = weworkremotely_scraper.INTERESTED[:]

        try:
            weworkremotely_scraper.INTERESTED = all_keywords

            output_buf = StringIO()
            with redirect_stdout(output_buf):
                jobs = weworkremotely_scraper.scrape_wwr()

            jobs_saved = WeWorkRemotelyScraperWrapper.save_jobs_to_db(jobs)

            return {
                "success": True,
                "jobs_found": len(jobs),
                "jobs_saved": jobs_saved,
                "output": output_buf.getvalue(),
            }

        except Exception as e:
            logger.error(f"WWR scraper error: {e}")
            return {"success": False, "error": str(e), "jobs_found": 0, "jobs_saved": 0}

        finally:
            weworkremotely_scraper.INTERESTED = orig_interested

    @staticmethod
    def save_jobs_to_db(jobs: list[dict]) -> int:
        saved = 0
        for job_data in jobs:
            try:
                if WeWorkRemotelyJob.objects.filter(job_id=job_data["id"]).exists():
                    continue

                if job_data.get("posted_date"):
                    posted_date = datetime.fromisoformat(
                        job_data["posted_date"].replace("Z", "+00:00")
                    )
                else:
                    posted_date = timezone.now()

                WeWorkRemotelyJob.objects.create(
                    job_id=job_data["id"],
                    title=job_data["title"],
                    company=job_data["company"],
                    location=job_data.get("location"),
                    work_model=job_data.get("work_model", "remote"),
                    description=job_data["description"],
                    url=job_data["url"],
                    posted_date=posted_date,
                    source_feed=job_data.get("source"),
                )
                saved += 1

            except Exception as e:
                logger.error(f"Error saving WWR job {job_data.get('id')}: {e}")

        return saved