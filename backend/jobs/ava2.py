# import requests
# import json
# from pathlib import Path
# from datetime import datetime, timedelta

# print("Imports done")

# BASE_DIR = Path(__file__).resolve().parent.parent
# print("Base path set")

# # Keywords and locations
# keywords_list = ["backend", "django", "fastapi"]
# locations = ["remote", "onsite"]  # you can expand to city/country if needed

# # File to store jobs
# jobs_file = BASE_DIR / "rise_jobs_results.json"

# # Load existing jobs to avoid duplicates
# if jobs_file.exists():
#     with open(jobs_file, "r", encoding="utf-8") as f:
#         stored_jobs = json.load(f)
# else:
#     stored_jobs = []

# stored_ids = {job["_id"] for job in stored_jobs}

# # For filtering jobs from last 24 hours
# now = datetime.utcnow()
# last_24h = now - timedelta(days=1)

# new_jobs = []

# for keyword in keywords_list:
#     for loc in locations:
#         page = 1
#         while True:
#             print(f"\nSearching for '{keyword}' jobs in '{loc}' - page {page}")
#             url = f"https://api.joinrise.io/api/v1/jobs/public"
#             params = {
#                 "page": page,
#                 "limit": 20,
#                 "sort": "asc",
#                 "sortedBy": "createdAt",
#                 "includeDescription": True,
#                 "isTrending": True
#             }
#             response = requests.get(url, params=params)
#             if response.status_code != 200:
#                 print("Failed to fetch jobs:", response.status_code)
#                 break

#             data = response.json()
#             jobs = data.get("result", {}).get("jobs", [])

#             if not jobs:
#                 break

#             page_jobs_added = 0
#             for job in jobs:
#                 # Skip if already stored
#                 if job["_id"] in stored_ids:
#                     continue

#                 # Filter by location (basic contains match)
#                 job_location = job.get("locationAddress", "").lower()
#                 if loc == "remote" and "remote" not in job_location:
#                     continue
#                 if loc == "onsite" and "remote" in job_location:
#                     continue

#                 # Filter by last 24h
#                 created_at_str = job.get("createdAt")
#                 try:
#                     created_at = datetime.strptime(created_at_str, "%Y-%m-%dT%H:%M:%S.%fZ")
#                 except ValueError:
#                     # fallback for unexpected format
#                     created_at = datetime.strptime(created_at_str.split(".")[0], "%Y-%m-%dT%H:%M:%S")

#                 if created_at < last_24h:
#                     continue

#                 # Add job to new jobs
#                 new_jobs.append(job)
#                 stored_ids.add(job["_id"])
#                 page_jobs_added += 1

#                 print(f"New Job: {job.get('title')} - {job.get('locationAddress')}")

#             if page_jobs_added == 0:
#                 break  # no new jobs on this page
#             page += 1

# # Merge new jobs with stored jobs
# all_jobs = stored_jobs + new_jobs

# # Save to file
# with open(jobs_file, "w", encoding="utf-8") as f:
#     json.dump(all_jobs, f, indent=2)

# print(f"\nTotal new jobs saved: {len(new_jobs)}")
# print(f"File saved at: {jobs_file}")






import requests
import json
from pathlib import Path
from datetime import datetime, timezone, timedelta

# ── Config ────────────────────────────────────────────────────────────────────
BASE_DIR = Path(__file__).resolve().parent.parent
OUTPUT_DIR = BASE_DIR / "data" / "jobs"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

interested = ['backend', 'django', 'fastapi']
locations   = ['remote', 'onsite']   # can contain 'remote', 'onsite', or both

city    = "Faisalabad"
country = "Pakistan"

API_URL = "https://api.joinrise.io/api/v1/jobs/public"
BASE_PARAMS = {
    "limit"              : 20,
    "sort"               : "desc",
    "sortedBy"           : "createdAt",
    "includeDescription" : "true",
    "isTrending"         : "true",
}

# ── Helpers ───────────────────────────────────────────────────────────────────
def is_within_24h(created_at: str) -> bool:
    """Return True if the job was posted in the last 24 hours."""
    job_time   = datetime.fromisoformat(created_at.replace("Z", "+00:00"))
    cutoff     = datetime.now(timezone.utc) - timedelta(hours=24)
    return job_time >= cutoff


def matches_interest(job: dict, keyword: str) -> bool:
    """Check title, keyword list, and skill suggestions for the interest keyword."""
    kw = keyword.lower()

    title      = job.get("title", "").lower()
    keywords   = [k.lower() for k in job.get("descriptionBreakdown", {}).get("keywords", [])]
    skills     = [s.lower() for s in job.get("skills_suggest", [])]
    summary    = job.get("descriptionBreakdown", {}).get("oneSentenceJobSummary", "").lower()

    searchable = " ".join([title, summary] + keywords + skills)
    return kw in searchable


def matches_location(job: dict) -> bool:
    """
    - 'remote'  → workModel is Remote
    - 'onsite'  → locationAddress contains city or country
    Both are OR-ed if both are in the `locations` list.
    """
    work_model = job.get("descriptionBreakdown", {}).get("workModel", "").lower()
    address    = job.get("locationAddress", "").lower()

    for loc in locations:
        if loc == "remote" and work_model == "remote":
            return True
        if loc == "onsite" and (
            city.lower() in address or country.lower() in address
        ):
            return True
    return False


# ── Fetch & filter ────────────────────────────────────────────────────────────
def fetch_all_jobs() -> list[dict]:
    """Page through the API until jobs older than 24 h appear."""
    all_jobs = []
    page = 1

    while True:
        params = {**BASE_PARAMS, "page": page}
        resp   = requests.get(API_URL, params=params, timeout=15)
        resp.raise_for_status()

        data = resp.json()
        jobs = data.get("result", {}).get("jobs", [])
        if not jobs:
            break

        fresh = [j for j in jobs if is_within_24h(j["createdAt"])]
        all_jobs.extend(fresh)

        # If any job on this page is older than 24 h, stop fetching
        if len(fresh) < len(jobs):
            print(f"  Reached jobs older than 24 h on page {page}. Stopping.")
            break

        page += 1
        print(f"  Fetched page {page - 1} — {len(fresh)} fresh jobs so far ({len(all_jobs)} total)")

    return all_jobs


def filter_by_interests(jobs: list[dict]) -> dict[str, list[dict]]:
    """
    For each keyword in `interested`, collect matching jobs.
    Returns  { 'backend': [...], 'django': [...], 'fastapi': [...] }
    """
    results: dict[str, list[dict]] = {}

    for keyword in interested:
        matched = [j for j in jobs if matches_interest(j, keyword)]
        results[keyword] = matched
        print(f"  [{keyword}] → {len(matched)} jobs matched")

    return results


def structure_job(job: dict) -> dict:
    """Return a clean, flat representation of a job for storage."""
    bd = job.get("descriptionBreakdown", {})
    return {
        "id"          : job.get("_id"),
        "title"       : job.get("title"),
        "company"     : job.get("owner", {}).get("companyName"),
        "location"    : job.get("locationAddress"),
        "work_model"  : bd.get("workModel"),
        "employment"  : bd.get("employmentType"),
        "seniority"   : job.get("seniority"),
        "department"  : job.get("department"),
        "salary_min"  : bd.get("salaryRangeMinYearly"),
        "salary_max"  : bd.get("salaryRangeMaxYearly"),
        "summary"     : bd.get("oneSentenceJobSummary"),
        "keywords"    : bd.get("keywords", []),
        "skills"      : job.get("skills_suggest", []),
        "url"         : job.get("url"),
        "created_at"  : job.get("createdAt"),
    }


# ── Main ──────────────────────────────────────────────────────────────────────
def main():
    print("=== Fetching fresh jobs (last 24 h) ===")
    fresh_jobs = fetch_all_jobs()
    print(f"Total fresh jobs fetched: {len(fresh_jobs)}\n")

    print("=== Applying location filter ===")
    location_filtered = [j for j in fresh_jobs if matches_location(j)]
    print(f"Jobs after location filter: {len(location_filtered)}\n")

    print("=== Filtering by interests ===")
    by_interest = filter_by_interests(location_filtered)

    # ── Deduplicate across all keywords ──────────────────────────────────────
    seen_ids    : set[str] = set()
    final_jobs  : list[dict] = []

    for keyword, jobs in by_interest.items():
        for job in jobs:
            jid = job.get("_id")
            if jid not in seen_ids:
                seen_ids.add(jid)
                structured        = structure_job(job)
                structured["matched_keyword"] = keyword   # track which keyword matched
                final_jobs.append(structured)

    print(f"\nUnique jobs after dedup: {len(final_jobs)}")

    # ── Save structured output ────────────────────────────────────────────────
    timestamp   = datetime.now().strftime("%Y%m%d_%H%M%S")
    output_file = OUTPUT_DIR / f"jobs_{timestamp}.json"

    with open(output_file, "w", encoding="utf-8") as f:
        json.dump(
            {
                "fetched_at"     : datetime.now(timezone.utc).isoformat(),
                "filters"        : {
                    "interests"  : interested,
                    "locations"  : locations,
                    "city"       : city,
                    "country"    : country,
                },
                "total"          : len(final_jobs),
                "jobs"           : final_jobs,
            },
            f,
            indent=2,
            ensure_ascii=False,
        )

    # Also save a per-keyword breakdown
    breakdown_file = OUTPUT_DIR / f"jobs_by_keyword_{timestamp}.json"
    with open(breakdown_file, "w", encoding="utf-8") as f:
        json.dump(
            {k: [structure_job(j) for j in v] for k, v in by_interest.items()},
            f,
            indent=2,
            ensure_ascii=False,
        )

    print(f"\n✅ Saved {len(final_jobs)} jobs → {output_file}")
    print(f"✅ Keyword breakdown   → {breakdown_file}")


if __name__ == "__main__":
    main()