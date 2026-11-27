"""Pytest fixtures: isolated media dir, in-process API client, generated test video."""
from __future__ import annotations

import os
import subprocess
import tempfile

import pytest

# Configure the app BEFORE it is imported (config reads env at import time).
_TMP = tempfile.mkdtemp(prefix="kiksma-tests-")
os.environ["MEDIA_DIR"] = _TMP
os.environ["DATABASE_URL"] = f"sqlite:///{_TMP}/test.db"
os.environ["SECRET_KEY"] = "test-secret-key"
os.environ["TTS_PROVIDER"] = "mock"
os.environ["TRANSLATION_PROVIDER"] = "openai"  # no key -> jobs fail with clear errors
os.environ["LLM_PROVIDER"] = "openai"
os.environ["CORS_ORIGINS"] = "*"
os.environ["WHISPER_MODEL"] = "tiny"

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

VIDEO_PATH = os.path.join(_TMP, "test_video.mp4")

HAVE_FFMPEG = subprocess.run(["which", "ffmpeg"], capture_output=True).returncode == 0


def _make_test_video() -> str:
    """2-second tone video: real container FFmpeg can decode (no speech)."""
    subprocess.run(
        [
            "ffmpeg", "-y", "-loglevel", "error",
            "-f", "lavfi", "-i", "sine=frequency=440:duration=2",
            "-f", "lavfi", "-i", "color=c=blue:s=320x240:d=2",
            "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-shortest",
            VIDEO_PATH,
        ],
        check=True, capture_output=True,
    )
    return VIDEO_PATH


@pytest.fixture(scope="session")
def test_video() -> str:
    if not HAVE_FFMPEG:
        pytest.skip("ffmpeg not available")
    return _make_test_video()


@pytest.fixture()
def client() -> TestClient:
    with TestClient(app) as c:
        yield c


@pytest.fixture()
def auth_headers(client: TestClient) -> dict:
    import uuid

    email = f"test_{uuid.uuid4().hex[:8]}@kiksma.app"
    r = client.post("/auth/register", json={"email": email, "password": "secret6"})
    assert r.status_code == 201, r.text
    token = r.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def project_with_video(client: TestClient, auth_headers: dict, test_video: str) -> dict:
    with open(test_video, "rb") as fh:
        r = client.post(
            "/projects",
            headers=auth_headers,
            files={"file": ("clip.mp4", fh, "video/mp4")},
            data={"title": "Test project"},
        )
    assert r.status_code == 201, r.text
    return r.json()
