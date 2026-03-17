import requests
import base64
from pathlib import Path
from dotenv import load_dotenv
import os
import json
from datetime import datetime, timezone, timedelta
from email.utils import parsedate_to_datetime

print('Imports done')
BASE_DIR = Path(__file__).resolve().parent.parent
print('Base path set')

# Load environment variables
load_dotenv(BASE_DIR / '.env')
api_key = os.getenv('CAREER_API_KEY')
print('API key loaded')

# Keywords and locations
interested = ['backend', 'django', 'fastapi']
locations = ['remote', 'onsite']

# City & Country variables for onsite jobs
city = "Faisalabad"
country = "Pakistan"

# Encode API credentials for Basic Auth
credentials = f"{api_key}:"
encoded_credentials = base64.b64encode(credentials.encode()).decode()

headers = {
    "Authorization": f"Basic {encoded_credentials}",
    "Referer": "http://localhost",
    "User-Agent": "Mozilla/5.0"
}

# API endpoint
url = "http://public.api.careerjet.net/search"

# Load previous jobs to avoid duplicates
output_file = BASE_DIR / 'jobs_results.json'
if output_file.exists():
    with open(output_file, 'r', encoding='utf-8') as f:
        all_jobs = json.load(f)
    print(f"Loaded {len(all_jobs)} previously saved jobs")
else:
    all_jobs = []

# Keep track of existing job URLs
existing_job_urls = {job.get('url') for job in all_jobs if job.get('url')}

# 24-hour filter
now = datetime.now(timezone.utc)
yesterday = now - timedelta(days=1)

# Loop through keywords and locations
for keyword in interested:
    for loc in locations:
        page = 1
        while True:  # Loop through all pages
            # Set location based on type
            location_str = f"{city}, {country}" if loc == "onsite" else "remote"

            params = {
                "keywords": keyword,
                "location": location_str,
                "locale_code": "en_US",
                "page": page,
                "user_ip": "127.0.0.1",
                "user_agent": "Mozilla/5.0",
                "sort": "date"  # Sort by latest jobs
            }

            print(f"\nSearching for '{keyword}' jobs in '{location_str}' - page {page}")
            response = requests.get(url, headers=headers, params=params)
            
            if response.status_code != 200:
                print(f"Error {response.status_code} for {keyword} in {loc}")
                break

            data = response.json()
            jobs = data.get('jobs', [])
            if not jobs:
                break  # No more jobs

            new_jobs = []
            for job in jobs:
                job_url = job.get('url')
                if not job_url or job_url in existing_job_urls:
                    continue

                # Parse date and filter last 24 hours
                job_date_str = job.get('date')
                job_date = parsedate_to_datetime(job_date_str)  # Handles GMT format
                if job_date < yesterday:
                    continue

                new_jobs.append(job)
                existing_job_urls.add(job_url)

            if new_jobs:
                all_jobs.extend(new_jobs)
                # Print first 3 new jobs
                for i, job in enumerate(new_jobs[:3], 1):
                    print(f"{i}. {job.get('title')} - {job.get('location')}")

                print(f"New jobs added: {len(new_jobs)}")
            else:
                print("No new jobs found on this page")

            page += 1  # Next page

# Save all jobs to disk
with open(output_file, 'w', encoding='utf-8') as f:
    json.dump(all_jobs, f, ensure_ascii=False, indent=4)

print(f"\nTotal jobs saved now: {len(all_jobs)}")
print(f"File saved at: {output_file}")