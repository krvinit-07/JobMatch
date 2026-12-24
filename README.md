# JobMatch

Full-stack job application tracker & resume skill-gap matcher built with **Next.js + TypeScript**, **FastAPI**, **PostgreSQL** (`psycopg` + SQLite local fallback), and optional **MongoDB** (`pymongo`) for raw job posting documents.

## Highlights

- **Resume Upload & Parsing:** Upload `.pdf`, `.txt`, or `.md` resumes (`pypdf`) and extract technical skills automatically.
- **Background Matching:** Uses FastAPI `BackgroundTasks` to match your resume against saved job postings asynchronously and generate actionable skill-gap feedback.
- **Application Funnel & Analytics:** Track `saved`, `applied`, `interview`, `offer`, and `rejected` statuses alongside average match score and top missing skills.
- **PostgreSQL + Optional MongoDB:** Relational tables via SQLAlchemy 2.0 (`DATABASE_URL`) and raw job posting persistence to MongoDB when `MONGODB_URI` is configured.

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
