import json
from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, Request, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from app.database import SessionLocal, get_db
from app.models import Resume, User
from app.schemas import ResumeOut
from app.security import get_current_user
from app.services.matcher_service import extract_skills, extract_text_from_upload, run_user_rematch_background

router = APIRouter(prefix="/api/v1/resumes", tags=["Resumes"])


def _to_resume_out(resume: Resume) -> ResumeOut:
    return ResumeOut(
        id=resume.id,
        filename=resume.filename,
        extracted_skills=json.loads(resume.extracted_skills_json),
        text_preview=resume.extracted_text[:280],
        uploaded_at=resume.uploaded_at,
    )


@router.post("/upload", response_model=ResumeOut, status_code=status.HTTP_201_CREATED)
async def upload_resume(
    request: Request,
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ResumeOut:
    filename = file.filename or "resume.txt"
    if not filename.lower().endswith((".pdf", ".txt", ".md")):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Supported resume formats are .pdf, .txt, and .md",
        )

    raw_bytes = await file.read()
    extracted_text = extract_text_from_upload(filename, raw_bytes)
    if not extracted_text:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Could not extract text from resume")

    skills = extract_skills(extracted_text)
    resume = Resume(
        user_id=current_user.id,
        filename=filename,
        extracted_text=extracted_text,
        extracted_skills_json=json.dumps(skills),
    )
    db.add(resume)
    db.commit()
    db.refresh(resume)

    # Use overridden session factory if running under tests, otherwise SessionLocal.
    factory: sessionmaker = getattr(request.app.state, "bg_session_factory", SessionLocal)
    background_tasks.add_task(run_user_rematch_background, current_user.id, factory)
    return _to_resume_out(resume)


@router.get("/latest", response_model=ResumeOut | None)
def get_latest_resume(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ResumeOut | None:
    resume = db.scalar(
        select(Resume)
        .where(Resume.user_id == current_user.id)
        .order_by(Resume.uploaded_at.desc(), Resume.id.desc())
        .limit(1)
    )
    return _to_resume_out(resume) if resume else None
