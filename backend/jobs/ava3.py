"""
indeed_scraper.py
─────────────────────────────────────────────────────────────────────────────
Scrapes Indeed for jobs matching your interest keywords + location filters.
Mirrors the filter logic from the Rise API scraper:
  • 24-hour recency filter
  • Interest keyword matching  (title / description / skills)
  • Location filter            (remote  OR  onsite in city/country)
  • Deduplication via JSON seen-IDs store  →  no duplicate jobs across runs

Dependencies:
    pip install playwright
    playwright install chromium
─────────────────────────────────────────────────────────────────────────────
"""

import json
import re
import time
import random
import hashlib
from pathlib import Path
from datetime import datetime, timezone, timedelta

from playwright.sync_api import sync_playwright, TimeoutError as PWTimeout

# ── Paths ─────────────────────────────────────────────────────────────────────
BASE_DIR    = Path(__file__).resolve().parent.parent
OUTPUT_DIR  = BASE_DIR / "data" / "indeed_jobs"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

SEEN_IDS_FILE = OUTPUT_DIR / "seen_job_ids.json"   # deduplication store

# ── User config ───────────────────────────────────────────────────────────────
interested = ["backend", "django", "fastapi"]
locations  = ["remote", "onsite"]          # 'remote', 'onsite', or both

city    = "Faisalabad"
country = "Pakistan"

# Max pages to scrape per keyword  (Indeed shows ~15 jobs/page)
MAX_PAGES_PER_KEYWORD = 5

# ── Indeed search base URL ────────────────────────────────────────────────────
INDEED_BASE = "https://www.indeed.com"


# ══════════════════════════════════════════════════════════════════════════════
# Deduplication helpers
# ══════════════════════════════════════════════════════════════════════════════

def load_seen_ids() -> set:
    """Load previously saved job IDs from JSON store."""
    if SEEN_IDS_FILE.exists():
        with open(SEEN_IDS_FILE, "r", encoding="utf-8") as f:
            return set(json.load(f))
    return set()


def save_seen_ids(seen: set) -> None:
    """Persist the updated set of seen job IDs."""
    with open(SEEN_IDS_FILE, "w", encoding="utf-8") as f:
        json.dump(sorted(seen), f, indent=2)


def make_job_id(job: dict) -> str:
    """
    Stable unique ID for a job.
    Prefer Indeed's own job key; fall back to hash of title+company+url.
    """
    if job.get("indeed_key"):
        return job["indeed_key"]
    raw = f"{job.get('title','')}-{job.get('company','')}-{job.get('url','')}"
    return hashlib.md5(raw.encode()).hexdigest()


# ══════════════════════════════════════════════════════════════════════════════
# Date / recency helpers
# ══════════════════════════════════════════════════════════════════════════════

def parse_posted_date(raw: str) -> datetime | None:
    """
    Convert Indeed's relative date string to an absolute UTC datetime.

    Indeed uses many formats, e.g.:
      "PostedToday"
      "Posted today"
      "PostedJust posted"
      "Posted 2 days ago"
      "EmployerActive 3 days ago"
      "Active 2 hours ago"
      "PostedActive 2 hours ago"
      "1 day ago"
      "30+ days ago"   ← treat as too old
    Returns None if it cannot be parsed or is clearly too old.
    """
    if not raw:
        return None

    # ── Normalise ─────────────────────────────────────────────────────────────
    # Strip common Indeed prefixes (case-insensitive)
    text = raw.strip()
    for prefix in ("PostedActive", "EmployerActive", "Posted", "Employer", "Active", "postedactive"):
        if text.lower().startswith(prefix.lower()):
            text = text[len(prefix):].strip()

    text = text.lower().strip()
    print(f"      [date-debug] raw='{raw}'  →  normalised='{text}'")

    # ── Keyword shortcuts ─────────────────────────────────────────────────────
    if text in ("just posted", "just now", "moments ago"):
        return datetime.now(timezone.utc) - timedelta(minutes=5)

    if text in ("today", "new", ""):
        # "" happens when prefix was the entire string e.g. "PostedToday" → ""
        return datetime.now(timezone.utc) - timedelta(hours=6)

    # catch "today" still embedded: "postedtoday" after strip → text == "today"
    if "today" in text and not re.search(r"\d", text):
        return datetime.now(timezone.utc) - timedelta(hours=6)

    # ── Numeric patterns ──────────────────────────────────────────────────────
    # "30+ days ago"  → too old
    if re.search(r"30\+", text):
        return None

    # "X minutes ago"
    m = re.search(r"(\d+)\s*minute", text)
    if m:
        return datetime.now(timezone.utc) - timedelta(minutes=int(m.group(1)))

    # "X hours ago"
    m = re.search(r"(\d+)\s*hour", text)
    if m:
        return datetime.now(timezone.utc) - timedelta(hours=int(m.group(1)))

    # "X days ago"
    m = re.search(r"(\d+)\s*day", text)
    if m:
        return datetime.now(timezone.utc) - timedelta(days=int(m.group(1)))

    # "X weeks ago"
    m = re.search(r"(\d+)\s*week", text)
    if m:
        return datetime.now(timezone.utc) - timedelta(weeks=int(m.group(1)))

    # ISO fallback
    try:
        return datetime.fromisoformat(raw.replace("Z", "+00:00"))
    except ValueError:
        pass

    # Unknown format — log and treat as too old to be safe
    print(f"      [date-debug] ⚠  could not parse date: '{raw}'")
    return None


def is_within_24h(raw_date: str) -> bool:
    """Return True if the job was posted within the last 24 hours."""
    dt = parse_posted_date(raw_date)
    if dt is None:
        return False
    cutoff = datetime.now(timezone.utc) - timedelta(hours=24)
    return dt >= cutoff


# ══════════════════════════════════════════════════════════════════════════════
# Interest / location filters   (identical logic to Rise API scraper)
# ══════════════════════════════════════════════════════════════════════════════

def matches_interest(job: dict, keyword: str) -> bool:
    """Check title, description, and skills for the interest keyword."""
    kw = keyword.lower()
    searchable = " ".join([
        job.get("title",       "").lower(),
        job.get("description", "").lower(),
        " ".join(job.get("skills", [])).lower(),
    ])
    return kw in searchable


def matches_location(job: dict) -> bool:
    """
    'remote'  → job's work_model or location text indicates remote.
    'onsite'  → job's location contains city or country.
    Both are OR-ed when both are in `locations`.
    """
    work_model = job.get("work_model", "").lower()
    address    = job.get("location",  "").lower()
    full_text  = (job.get("description", "") + " " + address).lower()

    for loc in locations:
        if loc == "remote":
            if (
                "remote" in work_model
                or "remote" in address
                or "work from home" in full_text
                or "wfh" in full_text
            ):
                return True
        if loc == "onsite":
            if city.lower() in address or country.lower() in address:
                return True
    return False


# ══════════════════════════════════════════════════════════════════════════════
# Playwright helpers
# ══════════════════════════════════════════════════════════════════════════════

def _random_sleep(lo: float = 1.5, hi: float = 3.5) -> None:
    time.sleep(random.uniform(lo, hi))


def _build_search_url(keyword: str, page: int = 0) -> str:
    """
    Build an Indeed search URL.
    - For 'remote' locations  → adds remote=1 param.
    - For 'onsite' only       → adds l=city,country.
    - For both                → no location param (broadest net).
    start= is Indeed's pagination offset (multiples of 10).
    """
    params = {
        "q"       : keyword,
        "sort"    : "date",
        "fromage" : "1",      # last 24 h  (Indeed's built-in filter)
        "start"   : page * 10,
    }

    has_remote = "remote" in [l.lower() for l in locations]
    has_onsite = "onsite" in [l.lower() for l in locations]

    if has_remote and not has_onsite:
        params["remotejob"] = "032b3046-06a3-4876-8dfd-474eb5e7ed11"  # Indeed's remote facet
    elif has_onsite and not has_remote:
        params["l"] = f"{city}, {country}"

    query = "&".join(f"{k}={v}" for k, v in params.items())
    return f"{INDEED_BASE}/jobs?{query}"


def _accept_cookies(page) -> None:
    """Dismiss cookie / consent banners if present."""
    try:
        btn = page.locator("button:has-text('Accept'), button:has-text('Agree'), #onetrust-accept-btn-handler")
        if btn.count():
            btn.first.click(timeout=3000)
            _random_sleep(0.5, 1.0)
    except Exception:
        pass


def _extract_job_cards(page) -> list[dict]:
    """
    Parse all job cards visible on the current search results page.

    Indeed frequently changes its CSS class names.  We use multiple selector
    strategies in priority order so at least one will match.
    """
    jobs = []

    # ── 1. Wait for at least one job result to appear ─────────────────────────
    try:
        page.wait_for_selector(
            "ul.css-zu9cdh, #mosaic-jobResults ul, div.job_seen_beacon, "
            "li[data-testid='slider_item'], td.resultContent",
            timeout=10000,
        )
    except PWTimeout:
        # Dump a snippet of the page so we can diagnose selector issues
        html_snippet = page.content()[:3000]
        print(f"    ⚠  Could not find job list. Page snippet:\n{html_snippet}\n")
        return []

    # ── 2. Try multiple card container selectors ──────────────────────────────
    CARD_SELECTORS = [
        "div.job_seen_beacon",                  # classic
        "li[data-testid='slider_item']",        # 2024 redesign
        "td.resultContent",                     # table layout variant
        "#mosaic-jobResults li.css-5lfssm",     # mosaic list
        "div[class*='jobCard']",                # generic fallback
    ]

    cards = None
    for sel in CARD_SELECTORS:
        candidate = page.locator(sel)
        if candidate.count() > 0:
            cards = candidate
            print(f"    Using card selector: '{sel}'  ({candidate.count()} cards)")
            break

    if cards is None or cards.count() == 0:
        print("    ⚠  No card selector matched. Dumping page title for debug:")
        print(f"       {page.title()}")
        return []

    count = cards.count()

    for i in range(count):
        try:
            card = cards.nth(i)

            # ── Title ─────────────────────────────────────────────────────────
            TITLE_SELS = [
                "h2.jobTitle span[title]",
                "h2.jobTitle a span",
                "[data-testid='jobTitle']",
                "h2 a span",
                "a.jcs-JobTitle span",
                "span[id^='jobTitle']",
            ]
            title = ""
            for ts in TITLE_SELS:
                el = card.locator(ts)
                if el.count():
                    title = el.first.inner_text(timeout=1500).strip()
                    if title:
                        break

            # ── Company ───────────────────────────────────────────────────────
            COMPANY_SELS = [
                "[data-testid='company-name']",
                "span[data-testid='company-name']",
                ".companyName",
                "span.css-1ioi40n",
                "[class*='companyName']",
            ]
            company = ""
            for cs in COMPANY_SELS:
                el = card.locator(cs)
                if el.count():
                    company = el.first.inner_text(timeout=1500).strip()
                    if company:
                        break

            # ── Location ──────────────────────────────────────────────────────
            LOC_SELS = [
                "[data-testid='text-location']",
                ".companyLocation",
                "div[data-testid='text-location']",
                "[class*='companyLocation']",
                "div.css-1restlb",
            ]
            location = ""
            for ls in LOC_SELS:
                el = card.locator(ls)
                if el.count():
                    location = el.first.inner_text(timeout=1500).strip()
                    if location:
                        break

            # ── Salary ────────────────────────────────────────────────────────
            SAL_SELS = [
                "[data-testid='attribute_snippet_testid']",
                ".salary-snippet-container",
                ".metadata",
                "[class*='salary']",
                "div.metadata div",
            ]
            salary = ""
            for ss in SAL_SELS:
                el = card.locator(ss)
                for j in range(el.count()):
                    t = el.nth(j).inner_text(timeout=1000).strip()
                    if any(c in t for c in ["$", "£", "€", "year", "hour", "month", "yr", "hr", "a year", "an hour"]):
                        salary = t
                        break
                if salary:
                    break

            # ── Posted date ───────────────────────────────────────────────────
            DATE_SELS = [
                "[data-testid='myJobsStateDate']",
                "span.date",
                ".css-qvloho",
                "span[class*='date']",
                "table.jobCardShelfContainer span.date",
                "div[class*='date']",
                # broad fallback: any span containing "posted" or "ago"
            ]
            raw_date = ""
            for ds in DATE_SELS:
                el = card.locator(ds)
                if el.count():
                    raw_date = el.first.inner_text(timeout=1500).strip()
                    if raw_date:
                        break

            # Last-resort: scan all spans for date-like text
            if not raw_date:
                all_spans = card.locator("span")
                for k in range(all_spans.count()):
                    t = all_spans.nth(k).inner_text(timeout=500).strip()
                    if re.search(r"(posted|ago|today|just|active|hour|day|minute)", t, re.I):
                        raw_date = t
                        break

            # ── Job URL + Indeed key ──────────────────────────────────────────
            LINK_SELS = [
                "h2.jobTitle a",
                "h2 a[data-jk]",
                "a[data-jk]",
                "a[id^='job_']",
                "a.jcs-JobTitle",
            ]
            href = ""
            indeed_key = ""
            for lsel in LINK_SELS:
                el = card.locator(lsel)
                if el.count():
                    href = el.first.get_attribute("href") or ""
                    jk   = el.first.get_attribute("data-jk") or ""
                    if not jk and href:
                        m = re.search(r"jk=([a-z0-9]+)", href)
                        jk = m.group(1) if m else ""
                    indeed_key = jk
                    if href:
                        if not href.startswith("http"):
                            href = INDEED_BASE + href
                        break

            if not title:
                print(f"    ⚠  Skipping card {i} — no title found")
                continue

            print(f"    Card {i}: title='{title}' | date='{raw_date}' | loc='{location}'")

            jobs.append({
                "indeed_key"  : indeed_key,
                "title"       : title,
                "company"     : company,
                "location"    : location,
                "salary"      : salary,
                "raw_date"    : raw_date,
                "url"         : href,
                "work_model"  : "remote" if "remote" in location.lower() else "",
                "description" : "",
                "skills"      : [],
            })

        except Exception as e:
            print(f"    ⚠  Card {i} parse error: {e}")
            continue

    return jobs


def _scrape_job_description(page, url: str) -> tuple[str, list[str]]:
    """
    Navigate to a job detail page and extract full description + skill chips.
    Returns (description_text, skills_list).
    """
    if not url:
        return "", []

    try:
        page.goto(url, wait_until="domcontentloaded", timeout=20000)
        _random_sleep(1.0, 2.0)

        # Full description
        desc_el  = page.locator("#jobDescriptionText, [data-testid='jobDescriptionText'], .jobsearch-jobDescriptionText")
        desc     = desc_el.first.inner_text(timeout=5000).strip() if desc_el.count() else ""

        # Skill chips / tags (if present)
        skill_el = page.locator(".js-match-insights-provider-tvvxwd, [data-testid='skillsList'] li, .jobsearch-ReqAndQualifications li")
        skills   = []
        for k in range(min(skill_el.count(), 20)):
            s = skill_el.nth(k).inner_text(timeout=1000).strip()
            if s:
                skills.append(s)

        return desc, skills

    except PWTimeout:
        print(f"    ⚠  Timeout loading job detail: {url}")
        return "", []
    except Exception as e:
        print(f"    ⚠  Description scrape error: {e}")
        return "", []


# ══════════════════════════════════════════════════════════════════════════════
# Main scraping orchestrator
# ══════════════════════════════════════════════════════════════════════════════

def scrape_indeed() -> dict[str, list[dict]]:
    """
    For each interest keyword:
      1. Fetch search result pages (up to MAX_PAGES_PER_KEYWORD)
      2. Filter by 24 h recency
      3. Filter by location
      4. Scrape full description for survivors
      5. Deduplicate against seen_ids store

    Returns { keyword: [structured_job, ...] }
    """
    seen_ids    = load_seen_ids()
    by_keyword  : dict[str, list[dict]] = {kw: [] for kw in interested}
    new_seen    : set = set()

    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            headless=True,
            args=[
                "--no-sandbox",
                "--disable-blink-features=AutomationControlled",
                "--disable-dev-shm-usage",
            ],
        )
        context = browser.new_context(
            user_agent=(
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/123.0.0.0 Safari/537.36"
            ),
            viewport={"width": 1366, "height": 768},
            locale="en-US",
        )
        # Hide webdriver fingerprint
        context.add_init_script(
            "Object.defineProperty(navigator, 'webdriver', {get: () => undefined})"
        )

        search_page = context.new_page()
        detail_page = context.new_page()

        for keyword in interested:
            print(f"\n{'─'*60}")
            print(f"  Keyword: [{keyword}]")
            print(f"{'─'*60}")

            for pg in range(MAX_PAGES_PER_KEYWORD):
                url = _build_search_url(keyword, page=pg)
                print(f"  Page {pg + 1}: {url}")

                try:
                    search_page.goto(url, wait_until="domcontentloaded", timeout=25000)
                except PWTimeout:
                    print("    ⚠  Page load timeout — skipping")
                    break

                _accept_cookies(search_page)
                _random_sleep(1.5, 2.5)

                cards = _extract_job_cards(search_page)
                print(f"  Found {len(cards)} cards on page {pg + 1}")

                if not cards:
                    print("  No cards found — stopping keyword pagination")
                    break

                # ── Recency filter ────────────────────────────────────────
                recent = [c for c in cards if is_within_24h(c["raw_date"])]
                print(f"  After 24 h filter: {len(recent)}")

                # If none on this page are recent, stop paginating this keyword
                if not recent:
                    print("  No fresh jobs on this page — stopping pagination")
                    break

                # ── Location filter ───────────────────────────────────────
                loc_filtered = [c for c in recent if matches_location(c)]
                print(f"  After location filter: {len(loc_filtered)}")

                for job in loc_filtered:
                    jid = make_job_id(job)

                    # Skip if already seen in a previous run
                    if jid in seen_ids:
                        print(f"    ↩  Skip duplicate: {job['title']} @ {job['company']}")
                        continue

                    # Skip if already collected this run
                    if jid in new_seen:
                        continue

                    # ── Scrape full description ───────────────────────────
                    print(f"    → Fetching: {job['title']} @ {job['company']}")
                    desc, skills = _scrape_job_description(detail_page, job["url"])
                    job["description"] = desc
                    job["skills"]      = skills if skills else job["skills"]

                    # Re-check interest keyword against full description
                    if not matches_interest(job, keyword):
                        print(f"    ✗  Interest mismatch after full description check")
                        continue

                    job["matched_keyword"] = keyword
                    job["scraped_at"]      = datetime.now(timezone.utc).isoformat()
                    job["posted_date"]     = job.pop("raw_date", "")

                    by_keyword[keyword].append(job)
                    new_seen.add(jid)
                    print(f"    ✓  Saved: {job['title']} @ {job['company']}")

                    _random_sleep(2.0, 4.0)   # polite delay between detail pages

                _random_sleep(2.0, 3.5)        # delay between search pages

        browser.close()

    # Persist all newly seen IDs
    save_seen_ids(seen_ids | new_seen)
    return by_keyword


# ══════════════════════════════════════════════════════════════════════════════
# Output / storage
# ══════════════════════════════════════════════════════════════════════════════

def structure_job(job: dict) -> dict:
    """Return a clean, consistent dict for storage (mirrors Rise API scraper)."""
    return {
        "id"              : make_job_id(job),
        "indeed_key"      : job.get("indeed_key", ""),
        "title"           : job.get("title", ""),
        "company"         : job.get("company", ""),
        "location"        : job.get("location", ""),
        "work_model"      : job.get("work_model", ""),
        "salary"          : job.get("salary", ""),
        "posted_date"     : job.get("posted_date", ""),
        "scraped_at"      : job.get("scraped_at", ""),
        "description"     : job.get("description", ""),
        "skills"          : job.get("skills", []),
        "url"             : job.get("url", ""),
        "matched_keyword" : job.get("matched_keyword", ""),
        "source"          : "indeed",
    }


def save_results(by_keyword: dict[str, list[dict]]) -> None:
    """
    Saves two files per run (named  indeed_jobs_*):
      1. indeed_jobs_TIMESTAMP.json          — all unique jobs, flat list
      2. indeed_jobs_by_keyword_TIMESTAMP.json — separated by keyword
    """
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")

    # ── Deduplicate across keywords ───────────────────────────────────────────
    seen_this_save : set  = set()
    all_jobs       : list = []

    for kw, jobs in by_keyword.items():
        for job in jobs:
            jid = make_job_id(job)
            if jid not in seen_this_save:
                seen_this_save.add(jid)
                all_jobs.append(structure_job(job))

    # ── File 1: flat list ─────────────────────────────────────────────────────
    main_file = OUTPUT_DIR / f"indeed_jobs_{timestamp}.json"
    with open(main_file, "w", encoding="utf-8") as f:
        json.dump(
            {
                "source"     : "indeed.com",
                "scraped_at" : datetime.now(timezone.utc).isoformat(),
                "filters"    : {
                    "interests" : interested,
                    "locations" : locations,
                    "city"      : city,
                    "country"   : country,
                },
                "total"      : len(all_jobs),
                "jobs"       : all_jobs,
            },
            f,
            indent=2,
            ensure_ascii=False,
        )

    # ── File 2: keyword breakdown ─────────────────────────────────────────────
    breakdown_file = OUTPUT_DIR / f"indeed_jobs_by_keyword_{timestamp}.json"
    with open(breakdown_file, "w", encoding="utf-8") as f:
        json.dump(
            {kw: [structure_job(j) for j in jobs] for kw, jobs in by_keyword.items()},
            f,
            indent=2,
            ensure_ascii=False,
        )

    print(f"\n{'═'*60}")
    print(f"  ✅  {len(all_jobs)} unique jobs saved")
    print(f"  📄  {main_file}")
    print(f"  📄  {breakdown_file}")
    print(f"{'═'*60}")


# ══════════════════════════════════════════════════════════════════════════════
# Entry point
# ══════════════════════════════════════════════════════════════════════════════

def main():
    print("═" * 60)
    print("  Indeed Job Scraper")
    print(f"  Keywords  : {interested}")
    print(f"  Locations : {locations}  (city={city}, country={country})")
    print(f"  Output    : {OUTPUT_DIR}")
    print("═" * 60)

    by_keyword = scrape_indeed()

    total = sum(len(v) for v in by_keyword.values())
    print(f"\n  Scrape complete — {total} new jobs collected")
    for kw, jobs in by_keyword.items():
        print(f"    [{kw}] → {len(jobs)} jobs")

    save_results(by_keyword)


if __name__ == "__main__":
    main()