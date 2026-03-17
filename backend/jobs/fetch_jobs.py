"""
indeed_scraper.py  — fixed edition
─────────────────────────────────────────────────────────────────────────────
Fixes applied vs. the original:
  1. DATE FILTER loosened  — Indeed no longer embeds date text in cards;
     if the raw_date is blank or unparseable the job is now KEPT
     (DATE_FAIL_OPEN=True by default).  The 24 h server-side filter
     (fromage=1) already handles recency — our client filter is just a
     belt-and-suspenders check.
  2. CLOUDFLARE bypass — longer random delays, stealth JS patches,
     realistic browser args, and a per-keyword retry with a fresh page
     on "Just a moment..." detection.
  3. SINGLE OUTPUT FILE — only one JSON file is written per run (the
     flat all-jobs list).  The per-keyword breakdown is embedded inside
     it as a `by_keyword` key rather than a separate file.
  4. DEDUPLICATION — same seen_job_ids.json mechanism; jobs already
     saved in previous runs are skipped.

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

# ══════════════════════════════════════════════════════════════════════════════
# CONFIG  ← edit these
# ══════════════════════════════════════════════════════════════════════════════

INTERESTED = ["backend", "django", "fastapi"]

# "remote" | "onsite" | "both" | "any"
LOCATION_MODE = "any"

CITY    = "Faisalabad"
COUNTRY = "Pakistan"

MAX_PAGES_PER_KEYWORD = 3

# True  → keep jobs whose date is missing / unparseable (recommended)
# False → drop them
DATE_FAIL_OPEN = True

# ══════════════════════════════════════════════════════════════════════════════
# PATHS
# ══════════════════════════════════════════════════════════════════════════════

BASE_DIR      = Path(__file__).resolve().parent.parent
OUTPUT_DIR    = BASE_DIR / "data" / "indeed_jobs"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
SEEN_IDS_FILE = OUTPUT_DIR / "seen_job_ids.json"

INDEED_BASE = "https://www.indeed.com"

# ══════════════════════════════════════════════════════════════════════════════
# STEALTH SCRIPT  (injected before every page load)
# ══════════════════════════════════════════════════════════════════════════════

_STEALTH_JS = """
() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
    Object.defineProperty(navigator, 'plugins',   { get: () => [1,2,3,4,5] });
    Object.defineProperty(navigator, 'languages', { get: () => ['en-US','en'] });
    window.chrome = { runtime: {} };
    const origQuery = window.navigator.permissions.query;
    window.navigator.permissions.query = (params) =>
        params.name === 'notifications'
            ? Promise.resolve({ state: Notification.permission })
            : origQuery(params);
}
"""

# ══════════════════════════════════════════════════════════════════════════════
# DEDUPLICATION
# ══════════════════════════════════════════════════════════════════════════════

def load_seen_ids() -> set:
    if SEEN_IDS_FILE.exists():
        with open(SEEN_IDS_FILE, "r", encoding="utf-8") as f:
            return set(json.load(f))
    return set()


def save_seen_ids(seen: set) -> None:
    with open(SEEN_IDS_FILE, "w", encoding="utf-8") as f:
        json.dump(sorted(seen), f, indent=2)


def make_job_id(job: dict) -> str:
    if job.get("indeed_key"):
        return job["indeed_key"]
    raw = f"{job.get('title','')}-{job.get('company','')}-{job.get('url','')}"
    return hashlib.md5(raw.encode()).hexdigest()


# ══════════════════════════════════════════════════════════════════════════════
# DATE PARSING
# ══════════════════════════════════════════════════════════════════════════════

def parse_posted_date(raw: str) -> datetime | None:
    """
    Return a UTC datetime, or None if the job is definitely too old.
    On anything ambiguous + DATE_FAIL_OPEN=True → return now (keep the job).
    """
    now = datetime.now(timezone.utc)

    if not raw or not raw.strip():
        return now if DATE_FAIL_OPEN else None

    text = raw.strip().lower()

    # Strip leading label words
    for prefix in ("postedactive", "employeractive", "posted", "employer", "active"):
        if text.startswith(prefix):
            text = text[len(prefix):].strip()
            break

    # After stripping, empty → treat as "today"
    if not text:
        return now - timedelta(hours=4)

    # "30+ days ago" → definitely stale
    if re.search(r"30\s*\+", text):
        return None

    # Keyword matches
    if text in ("today", "new", "just posted", "just now", "moments ago"):
        return now - timedelta(hours=2)
    if "today" in text and not re.search(r"\d", text):
        return now - timedelta(hours=6)

    # Numeric offsets
    m = re.search(r"(\d+)\s*minute", text)
    if m:
        return now - timedelta(minutes=int(m.group(1)))
    m = re.search(r"(\d+)\s*hour", text)
    if m:
        return now - timedelta(hours=int(m.group(1)))
    m = re.search(r"(\d+)\s*day", text)
    if m:
        return now - timedelta(days=int(m.group(1)))
    m = re.search(r"(\d+)\s*week", text)
    if m:
        return now - timedelta(weeks=int(m.group(1)))

    # ISO fallback
    try:
        return datetime.fromisoformat(raw.strip().replace("Z", "+00:00"))
    except ValueError:
        pass

    print(f"      [date] unknown format: {raw!r} — {'keeping' if DATE_FAIL_OPEN else 'dropping'}")
    return now if DATE_FAIL_OPEN else None


def is_within_24h(raw_date: str) -> bool:
    dt = parse_posted_date(raw_date)
    if dt is None:
        return False
    cutoff = datetime.now(timezone.utc) - timedelta(hours=24)
    ok = dt >= cutoff
    if not ok:
        print(f"      [date] dropped (too old): {raw_date!r}")
    return ok


# ══════════════════════════════════════════════════════════════════════════════
# FILTERS
# ══════════════════════════════════════════════════════════════════════════════

def matches_interest(job: dict, keyword: str) -> bool:
    kw = keyword.lower()
    blob = " ".join([
        job.get("title", "").lower(),
        job.get("description", "").lower(),
        " ".join(job.get("skills", [])).lower(),
    ])
    return kw in blob


def matches_location(job: dict) -> bool:
    if LOCATION_MODE == "any":
        return True
    addr      = job.get("location", "").lower()
    full_text = (job.get("description", "") + " " + addr).lower()
    is_remote = (
        "remote" in addr
        or "work from home" in full_text
        or "wfh" in full_text
        or job.get("work_model", "").lower() == "remote"
    )
    is_local = CITY.lower() in addr or COUNTRY.lower() in addr
    if LOCATION_MODE == "remote": return is_remote
    if LOCATION_MODE == "onsite": return is_local
    if LOCATION_MODE == "both":   return is_remote or is_local
    return True


# ══════════════════════════════════════════════════════════════════════════════
# PLAYWRIGHT HELPERS
# ══════════════════════════════════════════════════════════════════════════════

def _sleep(lo=1.5, hi=3.5):
    time.sleep(random.uniform(lo, hi))


def _build_url(keyword: str, page: int = 0) -> str:
    params = {
        "q":       keyword,
        "sort":    "date",
        "fromage": "1",       # server-side last-24 h filter
        "start":   page * 10,
    }
    if LOCATION_MODE == "remote":
        params["remotejob"] = "032b3046-06a3-4876-8dfd-474eb5e7ed11"
    elif LOCATION_MODE == "onsite":
        params["l"] = f"{CITY}, {COUNTRY}"
    qs = "&".join(f"{k}={v}" for k, v in params.items())
    return f"{INDEED_BASE}/jobs?{qs}"


def _is_cloudflare_page(page) -> bool:
    title = page.title().lower()
    return any(w in title for w in ["just a moment", "captcha", "blocked", "robot", "denied", "unusual"])


def _dismiss_overlays(page) -> None:
    for sel in [
        "button:has-text('Accept')", "button:has-text('Agree')",
        "button:has-text('No thanks')", "button:has-text('Close')",
        "#onetrust-accept-btn-handler", "[aria-label='Close']",
        "button[data-testid='indeed-close-button']",
    ]:
        try:
            btn = page.locator(sel)
            if btn.count():
                btn.first.click(timeout=2000)
                _sleep(0.3, 0.8)
        except Exception:
            pass


# ── Selector lists ────────────────────────────────────────────────────────────

CARD_SELS = [
    "div.job_seen_beacon",
    "li[data-testid='slider_item']",
    "td.resultContent",
    "#mosaic-jobResults li.css-5lfssm",
    "li.css-5lfssm",
    "div[class*='jobCard']",
    "div[class*='job_seen']",
    "div[data-testid='jobListing']",
]
TITLE_SELS = [
    "h2.jobTitle span[title]", "h2.jobTitle a span",
    "[data-testid='jobTitle']", "h2 a span",
    "a.jcs-JobTitle span", "span[id^='jobTitle']", "h2 span",
]
COMPANY_SELS = [
    "[data-testid='company-name']", "span[data-testid='company-name']",
    ".companyName", "span.css-1ioi40n", "[class*='companyName']",
]
LOC_SELS = [
    "[data-testid='text-location']", "div[data-testid='text-location']",
    ".companyLocation", "[class*='companyLocation']", "div.css-1restlb",
]
SAL_SELS = [
    "[data-testid='attribute_snippet_testid']", ".salary-snippet-container",
    "[class*='salary']", "div.metadata div", ".metadata",
]
DATE_SELS = [
    "[data-testid='myJobsStateDate']", "span.date", ".css-qvloho",
    "span[class*='date']", "div[class*='date']",
    "table.jobCardShelfContainer span.date",
]
LINK_SELS = [
    "h2.jobTitle a", "h2 a[data-jk]", "a[data-jk]",
    "a[id^='job_']", "a.jcs-JobTitle", "h2 a",
]


def _first_text(card, selectors, timeout=1500) -> str:
    for sel in selectors:
        try:
            el = card.locator(sel)
            if el.count():
                t = el.first.inner_text(timeout=timeout).strip()
                if t:
                    return t
        except Exception:
            pass
    return ""


def _extract_cards(page) -> list[dict]:
    try:
        page.wait_for_selector(", ".join(CARD_SELS[:5]), timeout=12000)
    except PWTimeout:
        print(f"    ⚠  Timeout waiting for cards")
        return []

    cards_loc = None
    for sel in CARD_SELS:
        loc = page.locator(sel)
        if loc.count() > 0:
            cards_loc = loc
            print(f"    Using card selector: {sel!r}  ({loc.count()} cards)")
            break

    if not cards_loc:
        snippet = page.content()[:1500]
        print(f"    ⚠  Could not find job list. Page snippet:\n{snippet}\n")
        return []

    jobs  = []
    total = cards_loc.count()

    for i in range(total):
        try:
            card     = cards_loc.nth(i)
            title    = _first_text(card, TITLE_SELS)
            company  = _first_text(card, COMPANY_SELS)
            location = _first_text(card, LOC_SELS)

            # salary
            salary = ""
            for sel in SAL_SELS:
                try:
                    el = card.locator(sel)
                    for j in range(el.count()):
                        t = el.nth(j).inner_text(timeout=800).strip()
                        if any(c in t for c in ["$","£","€","year","hour","month","yr","hr"]):
                            salary = t
                            break
                    if salary:
                        break
                except Exception:
                    pass

            # date — dedicated selectors first, then span fallback
            raw_date = _first_text(card, DATE_SELS, timeout=1000)
            if not raw_date:
                try:
                    spans = card.locator("span")
                    for k in range(spans.count()):
                        t = spans.nth(k).inner_text(timeout=400).strip()
                        if re.search(r"(posted|ago|today|just|active|hour|day|minute)", t, re.I):
                            raw_date = t
                            break
                except Exception:
                    pass

            # link + indeed_key
            href = indeed_key = ""
            for sel in LINK_SELS:
                try:
                    el = card.locator(sel)
                    if el.count():
                        href = el.first.get_attribute("href") or ""
                        jk   = el.first.get_attribute("data-jk") or ""
                        if not jk and href:
                            m = re.search(r"jk=([a-zA-Z0-9]+)", href)
                            jk = m.group(1) if m else ""
                        indeed_key = jk
                        if href and not href.startswith("http"):
                            href = INDEED_BASE + href
                        if href:
                            break
                except Exception:
                    pass

            if not title:
                continue

            print(f"    Card {i:>2}: title={title[:55]!r} | date={raw_date!r} | loc={location!r}")

            jobs.append({
                "indeed_key": indeed_key,
                "title":      title,
                "company":    company,
                "location":   location,
                "salary":     salary,
                "raw_date":   raw_date,
                "url":        href,
                "work_model": "remote" if "remote" in location.lower() else "",
                "description": "",
                "skills":     [],
            })

        except Exception as exc:
            print(f"    ⚠  Card {i} error: {exc}")

    return jobs


def _scrape_description(page, url: str) -> tuple[str, list[str]]:
    if not url:
        return "", []
    try:
        page.goto(url, wait_until="domcontentloaded", timeout=20000)
        _sleep(1.0, 2.5)

        desc = ""
        for sel in [
            "#jobDescriptionText",
            "[data-testid='jobDescriptionText']",
            ".jobsearch-jobDescriptionText",
            "#JobDescriptionContainer",
            "div[class*='jobDescription']",
        ]:
            el = page.locator(sel)
            if el.count():
                desc = el.first.inner_text(timeout=5000).strip()
                if desc:
                    break

        skills = []
        for sel in [
            ".js-match-insights-provider-tvvxwd",
            "[data-testid='skillsList'] li",
            ".jobsearch-ReqAndQualifications li",
            "[class*='skills'] li",
        ]:
            el = page.locator(sel)
            if el.count():
                for k in range(min(el.count(), 25)):
                    s = el.nth(k).inner_text(timeout=800).strip()
                    if s:
                        skills.append(s)
                if skills:
                    break

        return desc, skills

    except PWTimeout:
        print(f"    ⚠  Timeout on detail page: {url[:80]}")
        return "", []
    except Exception as exc:
        print(f"    ⚠  Description error: {exc}")
        return "", []


# ══════════════════════════════════════════════════════════════════════════════
# MAIN SCRAPER
# ══════════════════════════════════════════════════════════════════════════════

def scrape_indeed() -> dict[str, list[dict]]:
    seen_ids   = load_seen_ids()
    by_keyword = {kw: [] for kw in INTERESTED}
    new_seen:  set = set()

    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            headless=True,
            args=[
                "--no-sandbox",
                "--disable-blink-features=AutomationControlled",
                "--disable-dev-shm-usage",
                "--disable-setuid-sandbox",
                "--window-size=1366,768",
                "--disable-extensions",
                "--disable-plugins-discovery",
            ],
        )

        def _new_context():
            ctx = browser.new_context(
                user_agent=(
                    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                    "AppleWebKit/537.36 (KHTML, like Gecko) "
                    "Chrome/124.0.0.0 Safari/537.36"
                ),
                viewport={"width": 1366, "height": 768},
                locale="en-US",
                timezone_id="America/New_York",
                extra_http_headers={
                    "Accept-Language": "en-US,en;q=0.9",
                    "Accept":          "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
                },
            )
            ctx.add_init_script(_STEALTH_JS)
            return ctx

        ctx       = _new_context()
        search_pg = ctx.new_page()
        detail_pg = ctx.new_page()

        for keyword in INTERESTED:
            print(f"\n{'─'*62}")
            print(f"  Keyword: [{keyword}]")
            print(f"{'─'*62}")

            for pg_num in range(MAX_PAGES_PER_KEYWORD):
                url = _build_url(keyword, page=pg_num)
                print(f"\n  Page {pg_num+1}: {url}")

                # ── load page with Cloudflare retry ──────────────────────────
                cf_retries = 2
                loaded     = False
                for attempt in range(cf_retries + 1):
                    try:
                        search_pg.goto(url, wait_until="domcontentloaded", timeout=30000)
                    except PWTimeout:
                        print("    ⚠  Page load timeout")
                        break

                    _dismiss_overlays(search_pg)

                    if _is_cloudflare_page(search_pg):
                        print(f"    ⚠  Cloudflare challenge (attempt {attempt+1}/{cf_retries+1})")
                        if attempt < cf_retries:
                            wait = random.uniform(8, 15)
                            print(f"    Waiting {wait:.0f}s then retrying with fresh context …")
                            time.sleep(wait)
                            # Rotate context to get fresh cookies/fingerprint
                            ctx.close()
                            ctx       = _new_context()
                            search_pg = ctx.new_page()
                            detail_pg = ctx.new_page()
                        else:
                            print("    Cloudflare not bypassed after retries — skipping keyword")
                        break
                    else:
                        loaded = True
                        break

                if not loaded:
                    continue     # next keyword

                _sleep(2.5, 4.5)   # human-paced delay after page loads
                print(f"    Page title: {search_pg.title()!r}")

                cards = _extract_cards(search_pg)
                print(f"  Found {len(cards)} cards on page {pg_num+1}")

                if not cards:
                    print("  No cards found — stopping keyword pagination")
                    break

                # ── 24 h filter ──────────────────────────────────────────────
                # NOTE: with DATE_FAIL_OPEN=True, cards whose date is blank
                # are KEPT.  The server already filtered with fromage=1.
                recent = [c for c in cards if is_within_24h(c["raw_date"])]
                print(f"  After 24 h filter: {len(recent)}/{len(cards)}")

                if not recent:
                    print("  No fresh jobs on this page — stopping pagination")
                    break

                # ── location filter ──────────────────────────────────────────
                loc_ok = [c for c in recent if matches_location(c)]
                print(f"  After location filter ({LOCATION_MODE!r}): {len(loc_ok)}/{len(recent)}")

                # ── per-job processing ───────────────────────────────────────
                for job in loc_ok:
                    jid = make_job_id(job)

                    if jid in seen_ids or jid in new_seen:
                        print(f"    SKIP duplicate: {job['title'][:50]}")
                        continue

                    print(f"    → Fetching detail: {job['title'][:50]} @ {job['company']}")
                    desc, skills = _scrape_description(detail_pg, job["url"])
                    job["description"] = desc
                    if skills:
                        job["skills"] = skills

                    if not matches_interest(job, keyword):
                        print(f"    SKIP: keyword {keyword!r} not in description")
                        continue

                    job["matched_keyword"] = keyword
                    job["scraped_at"]      = datetime.now(timezone.utc).isoformat()
                    job["posted_date"]     = job.pop("raw_date", "")

                    by_keyword[keyword].append(job)
                    new_seen.add(jid)
                    print(f"    ✓ SAVED: {job['title'][:50]} @ {job['company']}")

                    _sleep(2.5, 5.0)    # be polite between detail requests

                _sleep(3.0, 5.5)        # between pages

        browser.close()

    save_seen_ids(seen_ids | new_seen)
    return by_keyword


# ══════════════════════════════════════════════════════════════════════════════
# OUTPUT  — single JSON file
# ══════════════════════════════════════════════════════════════════════════════

def structure_job(job: dict) -> dict:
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
    """Write ONE file that contains both the flat list and per-keyword breakdown."""
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")

    seen_save: set  = set()
    all_jobs:  list = []
    for jobs in by_keyword.values():
        for job in jobs:
            jid = make_job_id(job)
            if jid not in seen_save:
                seen_save.add(jid)
                all_jobs.append(structure_job(job))

    output_path = OUTPUT_DIR / f"indeed_jobs_{timestamp}.json"
    with open(output_path, "w", encoding="utf-8") as fh:
        json.dump(
            {
                "source"     : "indeed.com",
                "scraped_at" : datetime.now(timezone.utc).isoformat(),
                "filters"    : {
                    "interests"     : INTERESTED,
                    "location_mode" : LOCATION_MODE,
                    "city"          : CITY,
                    "country"       : COUNTRY,
                },
                "total"      : len(all_jobs),
                "jobs"       : all_jobs,                               # flat list
                "by_keyword" : {                                        # breakdown
                    kw: [structure_job(j) for j in jobs]
                    for kw, jobs in by_keyword.items()
                },
            },
            fh, indent=2, ensure_ascii=False,
        )

    print(f"\n{'═'*62}")
    print(f"  ✅  {len(all_jobs)} unique jobs saved")
    print(f"  📄  {output_path}")
    print(f"  📁  {OUTPUT_DIR}")
    print(f"{'═'*62}")


# ══════════════════════════════════════════════════════════════════════════════
# ENTRY POINT
# ══════════════════════════════════════════════════════════════════════════════

def main():
    print("=" * 62)
    print("  Indeed Job Scraper (fixed)")
    print(f"  Keywords      : {INTERESTED}")
    print(f"  Location mode : {LOCATION_MODE!r}  (city={CITY}, country={COUNTRY})")
    print(f"  Date fail-open: {DATE_FAIL_OPEN}")
    print(f"  Output        : {OUTPUT_DIR}")
    print("=" * 62)

    by_keyword = scrape_indeed()

    total = sum(len(v) for v in by_keyword.values())
    print(f"\n  Scrape complete — {total} new jobs collected")
    for kw, jobs in by_keyword.items():
        print(f"    [{kw}] → {len(jobs)} jobs")

    save_results(by_keyword)


if __name__ == "__main__":
    main()