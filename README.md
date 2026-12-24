# JobMatch

Full-stack job application tracker & resume skill-gap matcher built with **Next.js + TypeScript**, **FastAPI**, **PostgreSQL** (`psycopg` + SQLite local fallback), and optional **MongoDB** (`pymongo`) for raw job posting documents.

## Interface & Output Demo

![JobMatch Application Tracker & Skill Gap Dashboard](docs/screenshots/dashboard.png)

*Shown above: Parsed resume skills (`vinit_resume.txt`), application funnel summary (`Saved Jobs`, `Avg Match: 66.7%`, `Applied`, `Interviews`), circular match score rings, per-application matched vs. missing skill chips (`✓ Python`, `✓ FastAPI`, `Missing: PostgreSQL`, `Missing: Docker`), actionable gap feedback, and the `Top Skill Gaps Across Funnel` chart.*

## Key Engineering Highlights

- **Resume Upload & Skill Extraction:** Accepts `.pdf`, `.txt`, and `.md` resumes (`pypdf`) and parses normalized technical skills automatically.
- **Asynchronous Background Matching (`BackgroundTasks`):** Computes skill overlap, match percentage, missing skill tags, and priority gap feedback in FastAPI background workers whenever a resume is uploaded or a new posting is saved.
- **Application Funnel & Gap Analytics:** Tracks `saved`, `applied`, `interview`, `offer`, and `rejected` statuses alongside average match score and top missing skills across active targets.
- **Polyglot Persistence (`PostgreSQL + MongoDB`):** Relational tracking via SQLAlchemy 2.0 (`DATABASE_URL`) with optional raw posting archiving to MongoDB (`MONGODB_URI`).

## Quickstart

### Backend (`FastAPI`)
```powershell
cd backend
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m pytest -v
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

### Web (`Next.js + TypeScript`)
```powershell
cd web
npm.cmd install
npm.cmd run dev
```

## Core API Endpoints

- `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `GET /api/v1/auth/me` — JWT authentication
- `POST /api/v1/resumes/upload`, `GET /api/v1/resumes/latest` — Upload resume & inspect extracted skills
- `GET /api/v1/jobs`, `POST /api/v1/jobs` — List and save job postings with background resume matching
- `PATCH /api/v1/jobs/{job_id}/status` — Update application pipeline status (`saved`, `applied`, `interview`, `offer`, `rejected`)
- `GET /api/v1/analytics/summary` — Funnel breakdown, average match score, and top missing skills
