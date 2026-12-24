from datetime import datetime, timezone
from pymongo import MongoClient

from app.config import get_settings


def save_raw_job_posting(*, user_id: int, company: str, role_title: str, raw_posting: str) -> str | None:
    """
    Persist raw unstructured job post to MongoDB when MONGODB_URI is configured.
    Returns the inserted MongoDB ObjectId string, or None when running without MongoDB.
    """
    settings = get_settings()
    if not settings.mongodb_uri:
        return None

    client = MongoClient(settings.mongodb_uri, serverSelectionTimeoutMS=2000)
    try:
        collection = client[settings.mongodb_db]["raw_job_postings"]
        res = collection.insert_one({
            "user_id": user_id,
            "company": company,
            "role_title": role_title,
            "raw_posting": raw_posting,
            "saved_at": datetime.now(timezone.utc),
        })
        return str(res.inserted_id)
    finally:
        client.close()
