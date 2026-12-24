from collections import Counter
import json
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from app.database import SessionLocal, get_db
from app.models import ApplicationStatus, JobApplication, User
from app.schemas import AnalyticsOut, JobApplicationOut, JobCreate, JobStatusUpdate, SkillGapCountOut
from app.security import get_current_user
from app.services.matcher_service import extract_skills, run_job_match_background
from app.services.mongo_store import save_raw_job_posting

router = APIRouter(tags=["Job Applications & Analytics"])


def _to_job_out(job: JobApplication) -> JobApplicationOut:
    return JobApplicationOut(
        id=job.id,
        company=job.company,
        role_title=job.role_title,
        source_url=job.source_url,
        mongo_doc_id=job.mongo_doc_id,
        required_skills=json.loads(job.required_skills_json),
        matched_skills=json.loads(job.matched_skills_json),
        missing_skills=json.loads(job.missing_skills_json),
        match_score=job.match_score,
        match_status=job.match_status,
        feedback=job.feedback,
        status=job.status,
        created_at=job.created_at,
        updated_at=job.updated_at,
    )


@router.get("/api/v1/jobs", response_model=list[JobApplicationOut])
def list_jobs(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[JobApplicationOut]:
    jobs = db.scalars(
        select(JobApplication)
        .where(JobApplication.user_id == current_user.id)
        .order_by(JobApplication.created_at.desc(), JobApplication.id.desc())
    ).all()
    return [_to_job_out(j) for j in jobs]


@router.post("/api/v1/jobs", response_model=JobApplicationOut, status_code=status.HTTP_201_CREATED)
def create_job(
    request: Request,
    payload: JobCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> JobApplicationOut:
    required = payload.required_skills if payload.required_skills else extract_skills(payload.raw_posting)
    mongo_id = save_raw_job_posting(
        user_id=current_user.id,
        company=payload.company.strip(),
        role_title=payload.role_title.strip(),
        raw_posting=payload.raw_posting,
    )

    job = JobApplication(
        user_id=current_user.id,
        company=payload.company.strip(),
        role_title=payload.role_title.strip(),
        source_url=payload.source_url.strip() if payload.source_url else None,
        raw_posting=payload.raw_posting,
        mongo_doc_id=mongo_id,
        required_skills_json=json.dumps(required),
        status=payload.status.value,
    )
    db.add(job)
    db.commit()
    db.refresh(job)

    factory: sessionmaker = getattr(request.app.state, "bg_session_factory", SessionLocal)
    background_tasks.add_task(run_job_match_background, job.id, factory)
    return _to_job_out(job)


@router.patch("/api/v1/jobs/{job_id}/status", response_model=JobApplicationOut)
def update_job_status(
    job_id: int,
    payload: JobStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> JobApplicationOut:
    job = db.get(JobApplication, job_id)
    if job is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job application not found")
    if job.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Cannot edit another user's job")

    job.status = payload.status.value
    db.commit()
    db.refresh(job)
    return _to_job_out(job)


@router.get("/api/v1/analytics/summary", response_model=AnalyticsOut)
def get_analytics(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> AnalyticsOut:
    jobs = db.scalars(select(JobApplication).where(JobApplication.user_id == current_user.id)).all()
    counts = {s.value: 0 for s in ApplicationStatus}
    missing_counter: Counter[str] = Counter()

    for job in jobs:
        counts[job.status] = counts.get(job.status, 0) + 1
        for skill in json.loads(job.missing_skills_json):
            missing_counter[skill] += 1

    avg_score = round(sum(j.match_score for j in jobs) / len(jobs), 1) if jobs else 0.0
    return AnalyticsOut(
        total_jobs=len(jobs),
        average_match_score=avg_score,
        status_counts=counts,
        top_missing_skills=[
            SkillGapCountOut(skill=skill, count=cnt)
            for skill, cnt in missing_counter.most_common(6)
        ],
    )
