# PathWeaver — AI Job Automation System

PathWeaver finds remote jobs for you, scores each one against your resume with an LLM, then builds a tailored resume PDF and emails it. Scraping, analysis, resume building and mailing all run as Celery background tasks, so the API answers instantly with a task ID that the frontend polls.

**Stack:** Django 6 · Django REST Framework · Celery · Redis · PostgreSQL · React 18 (Vite) · Gemini through the OpenAI Agents SDK · Playwright · Jinja2 + WeasyPrint

---

## What it does

1. **Resume parsing.** Upload a PDF or DOCX. A Celery task extracts the text and an LLM agent turns it into validated, structured data (contact, skills, experience, education, projects). Re-processing is tracked with `ResumeVersion`.
2. **Job scraping.** Playwright-based scrapers collect listings from JoinRise and WeWorkRemotely, using each user's saved keywords. A 24-hour guard inside the task prevents duplicate runs, and every run is logged (`ScraperRunLog`).
3. **AI job analysis.** Each new job is compared with the user's active resume. The agent returns a typed result: a `match_score` (0–100), matching and missing skills, and recommendations for skills, professional summary and languages.
4. **Resume tailoring and mailing.** A finished analysis chains into a resume build (Jinja2 template rendered to PDF) and then an email send. Every send is recorded in `MailLog` and can be resent or triggered manually.
5. **Dashboards.** React pages for jobs, resumes and the mailer, with task-status polling.

## Architecture

```
React (Vite) ──JWT──▶ Django REST API ──.delay()──▶ Celery workers ──▶ Gemini (structured output)
                           │                              │
                      PostgreSQL ◀────────────────────────┤
                                                          └──▶ Redis (broker + result backend)
```

| App | Responsibility |
|---|---|
| `user` | Custom user model, profile, preferences, JWT auth (SimpleJWT) |
| `resume` | Upload, text extraction, LLM parsing, versions, active-resume selection |
| `jobs` | Scrapers, job models, analysis tasks, run logs, task-status endpoint |
| `mailer` | Resume templates, PDF build, SMTP sending, mail logs |
| `ai_agent` | Pydantic schemas, reader agent, job analyzer agent, file-text utilities |

Design points:

- **Structured output.** Agents return Pydantic models (`ResumeData`, `JobAnalysisResult`), so only validated data reaches the database.
- **Model fallback.** The agents try `gemini-2.5-flash`, retry, then fall back to `gemini-2.5-flash-lite`. A rate-limit hit is caught, logged to the database and reported to the user as "retry later".
- **Bring your own key.** Each user supplies their own Gemini API key. It is stored encrypted with Fernet and decrypted only when a task needs it.
- **Instant responses.** Views dispatch the task and return `202` with a `task_id`. The client polls `task-status/<task_id>/`.
- **Per-user agent reuse.** One analyzer agent is created per user per run and reused for all of that user's jobs, which avoids rebuilding the HTTP client for each job.
- **No Celery Beat.** The 24-hour guard lives inside the tasks, so a single worker process is enough.

## API overview

All routes are under `/api/`. Auth uses a JWT access token plus a refresh token.

| Prefix | Examples |
|---|---|
| `auth/` | `register/`, `login/`, `logout/`, `token/refresh/`, `me/`, `me/change-password/`, `me/preferences/` |
| `resumes/` | `upload/`, `active/`, `set-active/`, `<id>/reprocess/`, `<id>/status/`, `<id>/data/` |
| `jobs/` | `joinrise/recent/`, `wwr/recent/`, `analyses/`, `analyses/high-score/`, `trigger-scraper/`, `trigger-analysis/`, `task-status/<task_id>/`, `status/` |
| `mailer/` | `templates/`, `built-resumes/`, `trigger-build/<analysis_id>/`, `trigger-mail/<id>/`, `mail-logs/` |

## Getting started

**Prerequisites:** Python 3.14+, [uv](https://docs.astral.sh/uv/), PostgreSQL, Redis, Node.js 18+.

```bash
git clone https://github.com/Uzair-Waseem-390/PathWeaver.git
cd PathWeaver

# 1. Python environment (creates .venv from uv.lock)
uv sync
uv run playwright install chromium   # browser used by the scrapers
```

**2. Backend environment.** Create `backend/.env`:

```env
SECRET_KEY=change-me
DEBUG=True
# generate with: python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
FERNET_KEY=<generated key>

# Database
ENGINE=django.db.backends.postgresql
NAME=pathweaver
USER=postgres
PASSWORD=your-password
HOST=localhost
PORT=5432

# Outgoing mail (Gmail SMTP, use an app password)
EMAIL_HOST_USER=you@gmail.com
EMAIL_HOST_PASSWORD=your-app-password
```

The Celery broker and result backend are set in `backend/backend/settings.py` to `redis://localhost:6379/0`. Edit them there if your Redis runs elsewhere.

**3. Run the backend** (with Redis running):

```bash
cd backend
uv run python manage.py migrate
uv run python manage.py createsuperuser
uv run python manage.py runserver                    # API on http://localhost:8000
```

In a second terminal:

```bash
cd backend
uv run celery -A backend worker --loglevel=info      # background tasks
```

**4. Run the frontend:**

```bash
cd frontend
npm install
npm run dev
```

The frontend calls `http://localhost:8000` by default. To change it, create `frontend/.env`:

```env
VITE_API_BASE_URL=http://localhost:8000
```

**5. Try it.** Register, add your Gemini API key and job keywords in the profile, upload a resume, then trigger a scrape from the job dashboard.

## Project structure

```
PathWeaver/
├── backend/
│   ├── ai_agent/      # reader + analyzer agents, Pydantic schemas
│   ├── backend/       # settings, urls, celery.py
│   ├── jobs/          # scrapers, models, tasks, selectors, views
│   ├── mailer/        # templates, PDF builder, mail tasks
│   ├── resume/        # upload, parsing task, versions
│   └── user/          # auth, profile, preferences
├── frontend/          # React + Vite dashboards
├── pyproject.toml     # dependencies (managed with uv)
└── uv.lock
```

## Notes

- Scrapers depend on the markup of third-party sites, so they may need maintenance when those sites change.
- `.env` files and local Redis dumps (`dump.rdb`) are git-ignored.
