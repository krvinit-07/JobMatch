from fastapi.testclient import TestClient

from tests.conftest import register_user


def test_resume_upload_background_matching_and_analytics(client: TestClient) -> None:
    assert client.get("/health").json() == {"status": "ok"}

    _, token = register_user(client, full_name="Vinit Kumar", email="vinit@jm.test")
    _, other_token = register_user(client, full_name="Other", email="other@jm.test")

    # 1. Save job posting before resume upload
    job_res = client.post(
        "/api/v1/jobs",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "company": "Codemonk",
            "role_title": "Full-Stack Developer Intern",
            "raw_posting": "Looking for Python, FastAPI, PostgreSQL, React, TypeScript, and Docker experience.",
        },
    )
    assert job_res.status_code == 201
    job_id = job_res.json()["id"]

    # 2. Upload resume (.txt) -> BackgroundTasks recomputes matches automatically
    resume_bytes = b"Skills: Python, FastAPI, React, TypeScript, Git, SQLite"
    up_res = client.post(
        "/api/v1/resumes/upload",
        headers={"Authorization": f"Bearer {token}"},
        files={"file": ("vinit_resume.txt", resume_bytes, "text/plain")},
    )
    assert up_res.status_code == 201
    assert set(up_res.json()["extracted_skills"]) >= {"Python", "FastAPI", "React", "TypeScript"}

    # 3. Verify background match updated matched_skills, missing_skills, and feedback
    jobs = client.get("/api/v1/jobs", headers={"Authorization": f"Bearer {token}"}).json()
    assert len(jobs) == 1
    j = jobs[0]
    assert j["match_status"] == "completed"
    assert set(j["matched_skills"]) == {"Python", "FastAPI", "React", "TypeScript"}
    assert set(j["missing_skills"]) == {"PostgreSQL", "Docker"}
    assert j["match_score"] == 66.7
    assert "PostgreSQL" in (j["feedback"] or "")

    # 4. Ownership check and status update
    assert (
        client.patch(
            f"/api/v1/jobs/{job_id}/status",
            headers={"Authorization": f"Bearer {other_token}"},
            json={"status": "applied"},
        ).status_code
        == 403
    )

    upd = client.patch(
        f"/api/v1/jobs/{job_id}/status",
        headers={"Authorization": f"Bearer {token}"},
        json={"status": "interview"},
    )
    assert upd.status_code == 200
    assert upd.json()["status"] == "interview"

    # 5. Analytics summary
    analytics = client.get("/api/v1/analytics/summary", headers={"Authorization": f"Bearer {token}"}).json()
    assert analytics["total_jobs"] == 1
    assert analytics["average_match_score"] == 66.7
    assert analytics["status_counts"]["interview"] == 1
    assert {item["skill"] for item in analytics["top_missing_skills"]} == {"PostgreSQL", "Docker"}
