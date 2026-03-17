"""
weworkremotely_scraper.py
─────────────────────────────────────────────────────────────────────────────
Scrapes We Work Remotely via their public RSS feeds.
No browser needed — pure requests + XML parsing.

  • Keyword filtering  (title / description)
  • 24-hour recency filter
  • Deduplication via JSON store
  • Single output file per run

RSS feed URLs (no auth required):
    https://weworkremotely.com/categories/remote-programming-jobs.rss
    https://weworkremotely.com/categories/remote-back-end-programming.rss
    https://weworkremotely.com/remote-jobs.rss  (all jobs)

Dependencies:
    pip install requests
─────────────────────────────────────────────────────────────────────────────
"""

import json
import re
import time
import hashlib
import random
import xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime
from pathlib import Path
from datetime import datetime, timezone, timedelta

import requests

# ══════════════════════════════════════════════════════════════════════════════
# CONFIG
# ══════════════════════════════════════════════════════════════════════════════

INTERESTED = ["backend", "django", "fastapi", "python"]

# WWR RSS feed URLs to poll
FEEDS = [
    "https://weworkremotely.com/categories/remote-programming-jobs.rss",
    "https://weworkremotely.com/categories/remote-back-end-programming.rss",
    "https://weworkremotely.com/remote-jobs.rss",
]

DATE_FAIL_OPEN = True

# ══════════════════════════════════════════════════════════════════════════════
# PATHS
# ══════════════════════════════════════════════════════════════════════════════

BASE_DIR      = Path(__file__).resolve().parent.parent
OUTPUT_DIR    = BASE_DIR / "data" / "wwr_jobs"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
SEEN_IDS_FILE = OUTPUT_DIR / "seen_job_ids.json"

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


def make_job_id(guid: str) -> str:
    return hashlib.md5(guid.encode()).hexdigest()

# ══════════════════════════════════════════════════════════════════════════════
# DATE FILTER
# ══════════════════════════════════════════════════════════════════════════════

def parse_rss_date(date_str: str) -> datetime | None:
    """Parse RFC-2822 date from RSS <pubDate>."""
    if not date_str:
        return datetime.now(timezone.utc) if DATE_FAIL_OPEN else None
    try:
        dt = parsedate_to_datetime(date_str)
        return dt.astimezone(timezone.utc)
    except Exception:
        return datetime.now(timezone.utc) if DATE_FAIL_OPEN else None


def is_within_24h(date_str: str) -> bool:
    dt = parse_rss_date(date_str)
    if dt is None:
        return False
    cutoff = datetime.now(timezone.utc) - timedelta(hours=24)
    return dt >= cutoff

# ══════════════════════════════════════════════════════════════════════════════
# KEYWORD FILTER
# ══════════════════════════════════════════════════════════════════════════════

def matches_any_interest(title: str, description: str) -> bool:
    blob = f"{title} {description}".lower()
    return any(kw.lower() in blob for kw in INTERESTED)

# ══════════════════════════════════════════════════════════════════════════════
# HTML → plain text (descriptions in RSS are HTML)
# ══════════════════════════════════════════════════════════════════════════════

def strip_html(html: str) -> str:
    text = re.sub(r"<[^>]+>", " ", html or "")
    text = re.sub(r"&amp;",  "&",  text)
    text = re.sub(r"&lt;",   "<",  text)
    text = re.sub(r"&gt;",   ">",  text)
    text = re.sub(r"&nbsp;", " ",  text)
    text = re.sub(r"\s+",    " ",  text)
    return text.strip()

# ══════════════════════════════════════════════════════════════════════════════
# FETCH & PARSE RSS
# ══════════════════════════════════════════════════════════════════════════════

HEADERS = {
    "User-Agent": "Mozilla/5.0 (compatible; job-aggregator/1.0)",
    "Accept":     "application/rss+xml, application/xml, text/xml",
}


def fetch_feed(url: str) -> list[dict]:
    print(f"  GET {url}")
    try:
        r = requests.get(url, headers=HEADERS, timeout=20)
        r.raise_for_status()
    except Exception as exc:
        print(f"    ⚠  Fetch failed: {exc}")
        return []

    try:
        root = ET.fromstring(r.content)
    except ET.ParseError as exc:
        print(f"    ⚠  XML parse error: {exc}")
        return []

    # Handle optional namespace
    ns = ""
    if root.tag.startswith("{"):
        ns = root.tag.split("}")[0] + "}"

    items = root.findall(f".//{ns}item") or root.findall(".//item")
    print(f"    → {len(items)} items found")

    jobs = []
    for item in items:
        def txt(tag):
            el = item.find(f"{ns}{tag}") or item.find(tag)
            return (el.text or "").strip() if el is not None else ""

        # WWR encodes company + title together in <title>: "Company: Role"
        raw_title = txt("title")
        if ": " in raw_title:
            company, title = raw_title.split(": ", 1)
        else:
            company, title = "", raw_title

        # Description may be in <description> or <content:encoded>
        desc_html = (
            txt("description")
            or (item.find("{http://purl.org/rss/1.0/modules/content/}encoded") or item.find("encoded") or ET.Element("x")).text
            or ""
        )
        description = strip_html(desc_html)

        # Region / location often in <region> or inside description
        region_el = item.find(f"{ns}region") or item.find("region")
        location  = (region_el.text or "Remote").strip() if region_el is not None else "Remote"

        guid    = txt("guid") or txt("link")
        link    = txt("link")
        pub_date= txt("pubDate")

        jobs.append({
            "guid"        : guid,
            "title"       : title,
            "company"     : company.strip(),
            "location"    : location,
            "description" : description,
            "url"         : link,
            "pub_date"    : pub_date,
        })

    return jobs

# ══════════════════════════════════════════════════════════════════════════════
# NORMALISE
# ══════════════════════════════════════════════════════════════════════════════

def normalise(raw: dict) -> dict:
    pub = parse_rss_date(raw.get("pub_date", ""))
    return {
        "id"          : make_job_id(raw["guid"]),
        "title"       : raw["title"],
        "company"     : raw["company"],
        "location"    : raw["location"],
        "work_model"  : "remote",
        "salary"      : "",
        "description" : raw["description"],
        "url"         : raw["url"],
        "posted_date" : pub.isoformat() if pub else "",
        "scraped_at"  : datetime.now(timezone.utc).isoformat(),
        "source"      : "weworkremotely",
    }

# ══════════════════════════════════════════════════════════════════════════════
# MAIN
# ══════════════════════════════════════════════════════════════════════════════

def scrape_wwr() -> list[dict]:
    seen_ids = load_seen_ids()
    new_seen: set  = set()
    results:  list = []

    raw_all: list = []
    seen_guids: set = set()

    for feed_url in FEEDS:
        items = fetch_feed(feed_url)
        for item in items:
            g = item["guid"]
            if g and g not in seen_guids:
                seen_guids.add(g)
                raw_all.append(item)
        time.sleep(random.uniform(1.0, 2.5))

    print(f"\n  Total unique raw jobs across all feeds: {len(raw_all)}")

    for raw in raw_all:
        if not is_within_24h(raw["pub_date"]):
            print(f"  SKIP (old): {raw['title'][:50]}")
            continue

        if not matches_any_interest(raw["title"], raw["description"]):
            continue

        job = normalise(raw)
        jid = job["id"]

        if jid in seen_ids or jid in new_seen:
            print(f"  SKIP duplicate: {job['title'][:50]}")
            continue

        new_seen.add(jid)
        results.append(job)
        print(f"  ✓ {job['title'][:55]} @ {job['company']}")

    save_seen_ids(seen_ids | new_seen)
    return results

# ══════════════════════════════════════════════════════════════════════════════
# SAVE — single file
# ══════════════════════════════════════════════════════════════════════════════

def save_results(jobs: list[dict]) -> None:
    ts   = datetime.now().strftime("%Y%m%d_%H%M%S")
    path = OUTPUT_DIR / f"wwr_jobs_{ts}.json"

    with open(path, "w", encoding="utf-8") as f:
        json.dump(
            {
                "source"     : "weworkremotely.com",
                "scraped_at" : datetime.now(timezone.utc).isoformat(),
                "filters"    : {"interests": INTERESTED},
                "total"      : len(jobs),
                "jobs"       : jobs,
            },
            f, indent=2, ensure_ascii=False,
        )

    print(f"\n{'═'*62}")
    print(f"  ✅  {len(jobs)} jobs saved")
    print(f"  📄  {path}")
    print(f"{'═'*62}")


def main():
    print("=" * 62)
    print("  We Work Remotely Scraper")
    print(f"  Keywords : {INTERESTED}")
    print(f"  Feeds    : {len(FEEDS)}")
    print("=" * 62)
    jobs = scrape_wwr()
    print(f"\n  Total collected: {len(jobs)}")
    save_results(jobs)


if __name__ == "__main__":
    main()