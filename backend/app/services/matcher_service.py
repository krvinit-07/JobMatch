import io
import json
import re
from pypdf import PdfReader
from sqlalchemy import select
from sqlalchemy.orm import sessionmaker

from app.models import JobApplication, MatchStatus, Resume

KNOWN_SKILLS: dict[str, list[str]] = {
    "Python": [r"\bpython\b"],
    "TypeScript": [r"\btypescript\b"],
    "JavaScript": [r"\bjavascript\b"],
    "React": [r"\breact(?:\.js)?\b"],
    "Next.js": [r"\bnext(?:\.js|js)?\b"],
    "FastAPI": [r"\bfastapi\b"],
    "Django": [r"\bdjango\b"],
    "Flask": [r"\bflask\b"],
    "Node.js": [r"\bnode(?:\.js)?\b"],
    "PostgreSQL": [r"\bpostgres(?:ql)?\b"],
    "MongoDB": [r"\bmongodb\b"],
    "SQL": [r"\bsql\b", r"\bsqlite\b"],
    "Flutter": [r"\bflutter\b"],
    "Dart": [r"\bdart\b"],
    "Kotlin": [r"\bkotlin\b"],
    "Docker": [r"\bdocker\b"],
    "Kubernetes": [r"\bkubernetes\b", r"\bk8s\b"],
    "Redis": [r"\bredis\b"],
    "REST APIs": [r"\brest(?:ful)?\s*apis?\b"],
    "GraphQL": [r"\bgraphql\b"],
    "Git": [r"\bgit\b", r"\bgithub\b"],
    "PyTorch": [r"\bpytorch\b"],
    "TensorFlow": [r"\btensorflow\b"],
    "Scikit-learn": [r"\bscikit-learn\b", r"\bsklearn\b"],
    "OpenCV": [r"\bopencv\b"],
    "Verilog": [r"\bverilog\b"],
    "C++": [r"\bc\+\+\b"],
}


def extract_text_from_upload(filename: str, raw_bytes: bytes) -> str:
    lower = filename.lower()
    if lower.endswith(".pdf"):
        reader = PdfReader(io.BytesIO(raw_bytes))
        return "\n".join(page.extract_text() or "" for page in reader.pages).strip()
    return raw_bytes.decode("utf-8", errors="ignore").strip()


def extract_skills(text: str) -> list[str]:
    found: list[str] = []
    for canonical, patterns in KNOWN_SKILLS.items():
        if any(re.search(pat, text, flags=re.IGNORECASE) for pat in patterns):
            found.append(canonical)
    return found


def generate_feedback(*, role_title: str, score: float, matched: list[str], missing: list[str]) -> str:
    if not missing:
        return (
            f"Strong fit ({score:.0f}%) for {role_title}: your resume covers all listed skills "
            f"({', '.join(matched)}). Highlight measurable impact metrics from these projects."
        )
    top_missing = ", ".join(missing[:4])
    matched_txt = ", ".join(matched) if matched else "core fundamentals"
    return (
        f"Match score {score:.0f}% for {role_title}. Strong overlap in {matched_txt}. "
        f"Priority gaps to address or build into a quick demo: {top_missing}."
    )


def _apply_match_to_job(job: JobApplication, resume_skills: set[str]) -> None:
    required: list[str] = json.loads(job.required_skills_json)
    if not required:
        job.matched_skills_json = "[]"
        job.missing_skills_json = "[]"
        job.match_score = 0.0
        job.match_status = MatchStatus.COMPLETED.value
        job.feedback = "No structured required skills found in posting; add required skills to compute gap score."
        return

    matched = [skill for skill in required if skill in resume_skills]
    missing = [skill for skill in required if skill not in resume_skills]
    score = round((len(matched) / len(required)) * 100.0, 1)

    job.matched_skills_json = json.dumps(matched)
    job.missing_skills_json = json.dumps(missing)
    job.match_score = score
    job.match_status = MatchStatus.COMPLETED.value
    job.feedback = generate_feedback(role_title=job.role_title, score=score, matched=matched, missing=missing)


def run_job_match_background(job_id: int, session_factory: sessionmaker) -> None:
    db = session_factory()
    try:
        job = db.get(JobApplication, job_id)
        if job is None:
            return
        latest_resume = db.scalar(
            select(Resume)
            .where(Resume.user_id == job.user_id)
            .order_by(Resume.uploaded_at.desc(), Resume.id.desc())
            .limit(1)
        )
        resume_skills = set(json.loads(latest_resume.extracted_skills_json)) if latest_resume else set()
        _apply_match_to_job(job, resume_skills)
        db.commit()
    finally:
        db.close()


def run_user_rematch_background(user_id: int, session_factory: sessionmaker) -> None:
    db = session_factory()
    try:
        latest_resume = db.scalar(
            select(Resume)
            .where(Resume.user_id == user_id)
            .order_by(Resume.uploaded_at.desc(), Resume.id.desc())
            .limit(1)
        )
        resume_skills = set(json.loads(latest_resume.extracted_skills_json)) if latest_resume else set()
        jobs = db.scalars(select(JobApplication).where(JobApplication.user_id == user_id)).all()
        for job in jobs:
            _apply_match_to_job(job, resume_skills)
        db.commit()
    finally:
        db.close()
