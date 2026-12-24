from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field

from app.models import ApplicationStatus

EMAIL_PATTERN = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"


class UserRegister(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: str = Field(pattern=EMAIL_PATTERN, max_length=255)
    password: str = Field(min_length=6, max_length=128)


class UserLogin(BaseModel):
    email: str = Field(pattern=EMAIL_PATTERN)
    password: str = Field(min_length=1)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: str
    created_at: datetime


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class ResumeOut(BaseModel):
    id: int
    filename: str
    extracted_skills: list[str]
    text_preview: str
    uploaded_at: datetime


class JobCreate(BaseModel):
    company: str = Field(min_length=1, max_length=150)
    role_title: str = Field(min_length=1, max_length=150)
    source_url: str | None = Field(default=None, max_length=400)
    raw_posting: str = Field(min_length=10)
    required_skills: list[str] | None = None
    status: ApplicationStatus = ApplicationStatus.SAVED


class JobStatusUpdate(BaseModel):
    status: ApplicationStatus


class JobApplicationOut(BaseModel):
    id: int
    company: str
    role_title: str
    source_url: str | None
    mongo_doc_id: str | None
    required_skills: list[str]
    matched_skills: list[str]
    missing_skills: list[str]
    match_score: float
    match_status: str
    feedback: str | None
    status: str
    created_at: datetime
    updated_at: datetime


class SkillGapCountOut(BaseModel):
    skill: str
    count: int


class AnalyticsOut(BaseModel):
    total_jobs: int
    average_match_score: float
    status_counts: dict[str, int]
    top_missing_skills: list[SkillGapCountOut]
