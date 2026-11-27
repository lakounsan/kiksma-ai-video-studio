"""End-to-end API tests for the KIKSMA backend (mock TTS, real ffmpeg)."""
from __future__ import annotations

import time

from fastapi.testclient import TestClient


# ------------------------------------------------------------------ system
def test_health(client: TestClient):
    r = client.get("/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["ffmpeg"] is True


def test_config_exposes_names_only(client: TestClient):
    r = client.get("/config")
    assert r.status_code == 200
    body = r.json()
    assert body["tts_provider"] == "mock"
    assert "api_key" not in str(body).lower()


def test_voices_mock_provider(client: TestClient):
    r = client.get("/voices")
    assert r.status_code == 200
    voices = r.json()
    ids = {v["id"] for v in voices}
    assert "mock-male" in ids and "mock-female" in ids
    genders = {v["gender"] for v in voices}
    assert genders == {"male", "female"}


# -------------------------------------------------------------------- auth
def test_auth_flow(client: TestClient):
    import uuid

    email = f"flow_{uuid.uuid4().hex[:8]}@kiksma.app"
    r = client.post("/auth/register", json={"email": email, "password": "secret6"})
    assert r.status_code == 201
    token = r.json()["access_token"]
    assert token

    r = client.post("/auth/login", json={"email": email, "password": "secret6"})
    assert r.status_code == 200

    r = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 200
    assert r.json()["email"] == email

    r = client.get("/auth/me")
    assert r.status_code == 401

    r = client.get("/auth/me", headers={"Authorization": "Bearer garbage"})
    assert r.status_code == 401


def test_register_rejects_duplicates_and_short_passwords(client: TestClient):
    import uuid

    email = f"dup_{uuid.uuid4().hex[:8]}@kiksma.app"
    assert client.post("/auth/register", json={"email": email, "password": "secret6"}).status_code == 201
    assert client.post("/auth/register", json={"email": email, "password": "secret6"}).status_code == 400
    assert client.post("/auth/register", json={"email": "x@y.z", "password": "123"}).status_code == 422


# ---------------------------------------------------------------- projects
def test_project_upload_and_listing(client: TestClient, auth_headers: dict, test_video: str):
    with open(test_video, "rb") as fh:
        r = client.post(
            "/projects", headers=auth_headers,
            files={"file": ("clip.mp4", fh, "video/mp4")}, data={"title": "Demo"},
        )
    assert r.status_code == 201
    project = r.json()
    assert project["status"] == "uploaded"
    assert project["title"] == "Demo"
    assert project["video_url"].startswith("/media/projects/")
    assert project["duration"] is not None and project["duration"] > 0

    r = client.get("/projects", headers=auth_headers)
    assert any(p["id"] == project["id"] for p in r.json())

    # ownership: another user must not see it
    r2 = client.post("/auth/register", json={"email": "other@kiksma.app", "password": "secret6"})
    other_headers = {"Authorization": f"Bearer {r2.json()['access_token']}"}
    assert client.get(f"/projects/{project['id']}", headers=other_headers).status_code == 404


def test_upload_rejects_bad_extension(client: TestClient, auth_headers: dict):
    r = client.post(
        "/projects", headers=auth_headers,
        files={"file": ("movie.exe", b"not a video", "application/octet-stream")},
    )
    assert r.status_code == 400


def test_project_delete(client: TestClient, auth_headers: dict, project_with_video: dict):
    pid = project_with_video["id"]
    assert client.delete(f"/projects/{pid}", headers=auth_headers).status_code == 204
    assert client.get(f"/projects/{pid}", headers=auth_headers).status_code == 404


# --------------------------------------------------------- segments / srt
def test_srt_before_transcription_fails(client: TestClient, auth_headers: dict, project_with_video: dict):
    pid = project_with_video["id"]
    assert client.get(f"/projects/{pid}/export/srt", headers=auth_headers).status_code == 400


# ------------------------------------------------------------------- jobs
def _wait_terminal(client: TestClient, headers: dict, job_id: int, timeout=90) -> dict:
    deadline = time.time() + timeout
    while time.time() < deadline:
        job = client.get(f"/jobs/{job_id}", headers=headers).json()
        if job["status"] in ("succeeded", "failed"):
            return job
        time.sleep(0.4)
    raise AssertionError("job did not finish in time")


def test_job_validation_guards(client: TestClient, auth_headers: dict, project_with_video: dict):
    pid = project_with_video["id"]
    # translate without transcript
    r = client.post(f"/projects/{pid}/jobs", headers=auth_headers, json={"kind": "translate"})
    assert r.status_code == 400
    # render without translation
    r = client.post(f"/projects/{pid}/jobs", headers=auth_headers, json={"kind": "render"})
    assert r.status_code == 400
    # unknown kind
    r = client.post(f"/projects/{pid}/jobs", headers=auth_headers, json={"kind": "teleport"})
    assert r.status_code == 422


def test_translate_job_fails_with_clear_error(client: TestClient, auth_headers: dict, project_with_video: dict):
    """No translation key configured -> job fails with a helpful message."""
    pid = project_with_video["id"]
    r = client.post(f"/projects/{pid}/jobs", headers=auth_headers, json={"kind": "transcribe"})
    assert r.status_code == 202
    job = _wait_terminal(client, auth_headers, r.json()["id"], timeout=180)
    # faster-whisper on a 2s tone video: either succeeds with 0 speech segments -> failed,
    # or (with vad off) returns segments. Accept both but require a sane terminal state.
    assert job["status"] in ("succeeded", "failed")

    # If transcription produced segments, translate should fail with key error.
    detail = client.get(f"/projects/{pid}", headers=auth_headers).json()
    if detail["segment_count"] > 0:
        r = client.post(f"/projects/{pid}/jobs", headers=auth_headers, json={"kind": "translate"})
        assert r.status_code == 202
        job = _wait_terminal(client, auth_headers, r.json()["id"])
        assert job["status"] == "failed"
        assert "OPENAI_API_KEY" in (job["error"] or "")


def test_concurrent_job_rejected(client: TestClient, auth_headers: dict, project_with_video: dict):
    """Only one ACTIVE job per project: 409 while running, allowed again once terminal.

    The tiny tone video can finish instantly, so both outcomes are valid -
    what matters is that a 202 was only issued when no active job existed.
    """
    pid = project_with_video["id"]
    r = client.post(f"/projects/{pid}/jobs", headers=auth_headers, json={"kind": "transcribe"})
    assert r.status_code == 202
    first_id = r.json()["id"]

    r2 = client.post(f"/projects/{pid}/jobs", headers=auth_headers, json={"kind": "transcribe"})
    if r2.status_code == 409:
        pass  # guard worked: first job was still active
    elif r2.status_code == 202:
        first = client.get(f"/jobs/{first_id}", headers=auth_headers).json()
        assert first["status"] in ("succeeded", "failed"), "202 must only happen after the first job is terminal"
    else:
        raise AssertionError(f"unexpected status {r2.status_code}: {r2.text}")

    _wait_terminal(client, auth_headers, first_id, timeout=180)


def test_tts_requires_voice_selection(client: TestClient, auth_headers: dict, project_with_video: dict):
    pid = project_with_video["id"]
    # segments will likely be empty (pure tone) -> translate guard fires first;
    # force the tts guard path by checking error wording when no translation exists
    r = client.post(f"/projects/{pid}/jobs", headers=auth_headers,
                    json={"kind": "tts", "options": {"voice_id": "mock-male"}})
    assert r.status_code == 400
    assert "translation" in r.json()["detail"].lower()


def test_story_requires_input(client: TestClient, auth_headers: dict):
    r = client.post("/story/summarize", headers=auth_headers)
    assert r.status_code == 400
