import json
import shutil
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.config import settings
from app.db import get_db
from app.deps import get_current_user, get_owned_project
from app.models import Job, Project, Segment, User
from app.services.storage import probe_duration, project_dir, save_upload

router = APIRouter(prefix="/projects", tags=["projects"])

ALLOWED_VIDEO_EXT = {".mp4", ".mov", ".mkv", ".webm", ".avi", ".m4v"}


# ---------------------------------------------------------------- serializers
def serialize_user(user: User) -> dict:
    return {"id": user.id, "email": user.email, "created_at": user.created_at.isoformat()}


def serialize_segment(s: Segment) -> dict:
    return {
        "id": s.id,
        "index": s.index,
        "start": round(s.start, 3),
        "end": round(s.end, 3),
        "source_text": s.source_text,
        "translated_text": s.translated_text,
    }


def serialize_project(p: Project, with_segments: bool = False) -> dict:
    data = {
        "id": p.id,
        "title": p.title,
        "status": p.status,
        "source_lang": p.source_lang,
        "target_lang": p.target_lang,
        "duration": p.duration,
        "video_url": p.video_url,
        "voice_id": p.voice_id,
        "speech_rate": p.speech_rate,
        "result": json.loads(p.result_json) if p.result_json else None,
        "segment_count": len(p.segments),
        "created_at": p.created_at.isoformat(),
        "updated_at": p.updated_at.isoformat(),
    }
    if with_segments:
        data["segments"] = [serialize_segment(s) for s in p.segments]
    return data


def serialize_job(j: Job) -> dict:
    return {
        "id": j.id,
        "project_id": j.project_id,
        "kind": j.kind,
        "status": j.status,
        "progress": j.progress,
        "stage": j.stage,
        "error": j.error,
        "result": json.loads(j.result_json) if j.result_json else None,
        "created_at": j.created_at.isoformat(),
    }


# ---------------------------------------------------------------- CRUD
@router.post("", status_code=201)
async def create_project(
    file: UploadFile = File(...),
    title: str = Form(""),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    filename = file.filename or "video.mp4"
    ext = Path(filename).suffix.lower()
    if ext not in ALLOWED_VIDEO_EXT:
        raise HTTPException(status_code=400, detail=f"Unsupported video type '{ext}'. Allowed: mp4, mov, mkv, webm, avi, m4v")

    project = Project(
        user_id=user.id,
        title=(title.strip() or Path(filename).stem)[:200] or "Untitled project",
        status="uploaded",
        target_lang="km",
    )
    db.add(project)
    db.flush()

    pdir = project_dir(project.id)
    path, size = await save_upload(pdir, f"source{ext}", file, settings.max_upload_mb * 1024 * 1024)
    if size == 0:
        shutil.rmtree(pdir, ignore_errors=True)
        raise HTTPException(status_code=400, detail="Uploaded file is empty")

    project.video_path = str(path)
    project.video_url = f"/media/projects/{project.id}/{path.name}"
    project.duration = probe_duration(str(path))
    db.commit()
    db.refresh(project)
    return serialize_project(project)


@router.get("")
def list_projects(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> list[dict]:
    projects = (
        db.query(Project)
        .filter(Project.user_id == user.id)
        .order_by(Project.updated_at.desc())
        .all()
    )
    return [serialize_project(p) for p in projects]


@router.get("/{project_id}")
def get_project(project_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    project = get_owned_project(project_id, user, db)
    return serialize_project(project, with_segments=True)


class ProjectPatch(BaseModel):
    title: str | None = Field(default=None, max_length=200)
    voice_id: str | None = None
    speech_rate: float | None = Field(default=None, ge=0.5, le=2.0)
    target_lang: str | None = Field(default=None, max_length=16)


@router.patch("/{project_id}")
def update_project(
    project_id: int,
    body: ProjectPatch,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    project = get_owned_project(project_id, user, db)
    if body.title is not None and body.title.strip():
        project.title = body.title.strip()
    if body.voice_id is not None:
        project.voice_id = body.voice_id
    if body.speech_rate is not None:
        project.speech_rate = body.speech_rate
    if body.target_lang is not None:
        project.target_lang = body.target_lang
    db.commit()
    db.refresh(project)
    return serialize_project(project, with_segments=True)


@router.delete("/{project_id}", status_code=204)
def delete_project(project_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> None:
    from app.models import Story  # local import keeps module dependencies tidy

    project = get_owned_project(project_id, user, db)
    db.query(Job).filter(Job.project_id == project.id).delete()
    db.query(Story).filter(Story.project_id == project.id).delete()
    db.delete(project)
    db.commit()
    shutil.rmtree(project_dir(project_id), ignore_errors=True)


# ---------------------------------------------------------------- segments
class SegmentPatch(BaseModel):
    translated_text: str | None = Field(default=None, max_length=2000)


@router.patch("/{project_id}/segments/{segment_id}")
def update_segment(
    project_id: int,
    segment_id: int,
    body: SegmentPatch,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    project = get_owned_project(project_id, user, db)
    segment = db.get(Segment, segment_id)
    if segment is None or segment.project_id != project.id:
        raise HTTPException(status_code=404, detail="Segment not found")
    segment.translated_text = (body.translated_text or "").strip() or None
    db.commit()
    db.refresh(segment)
    return serialize_segment(segment)


# ---------------------------------------------------------------- exports
def _srt_time(seconds: float) -> str:
    seconds = max(0.0, seconds)
    h = int(seconds // 3600)
    m = int(seconds % 3600 // 60)
    s = seconds % 60
    return f"{h:02d}:{m:02d}:{s:06.3f}".replace(".", ",")


@router.get("/{project_id}/export/srt")
def export_srt(project_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> Response:
    project = get_owned_project(project_id, user, db)
    if not project.segments:
        raise HTTPException(status_code=400, detail="No transcript yet. Run transcription first.")
    lines = []
    for i, seg in enumerate(project.segments, start=1):
        text = (seg.translated_text or seg.source_text or "").strip()
        lines.append(f"{i}\n{_srt_time(seg.start)} --> {_srt_time(seg.end)}\n{text}\n")
    return Response(
        "\n".join(lines),
        media_type="application/x-subrip; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="kiksma_project_{project.id}.srt"'},
    )


# ---------------------------------------------------------------- job launcher
JobKind = Literal["transcribe", "translate", "tts", "render"]


class JobIn(BaseModel):
    kind: JobKind
    options: dict = Field(default_factory=dict)


_STAGE_BY_KIND = {
    "transcribe": ("transcribing", "transcribed"),
    "translate": ("translating", "translated"),
    "tts": ("dubbing", "dubbed"),
    "render": ("rendering", "rendered"),
}


@router.post("/{project_id}/jobs", status_code=202)
def create_job(
    project_id: int,
    body: JobIn,
    background: BackgroundTasks,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    from app.tasks import run_job  # deferred import: tasks import routers' serializers

    project = get_owned_project(project_id, user, db)

    running = (
        db.query(Job)
        .filter(Job.project_id == project.id, Job.status.in_(["queued", "running"]))
        .first()
    )
    if running:
        raise HTTPException(status_code=409, detail="Another job is already running for this project. Try again when it finishes.")

    has_segments = len(project.segments) > 0
    translated = [s for s in project.segments if (s.translated_text or "").strip()]
    kind = body.kind

    if kind == "transcribe":
        pass  # allowed from any state (re-run replaces the transcript)
    elif kind == "translate" and not has_segments:
        raise HTTPException(status_code=400, detail="Run transcription first - there is no transcript to translate.")
    elif kind == "tts":
        if not translated:
            raise HTTPException(status_code=400, detail="Run translation first - there is no Khmer text to voice.")
        if not (body.options.get("voice_id") or project.voice_id):
            raise HTTPException(status_code=400, detail="Select a voice before generating the voiceover.")
    elif kind == "render" and not translated:
        raise HTTPException(status_code=400, detail="Render needs translated subtitles. Run translation first.")

    job = Job(project_id=project.id, kind=kind, status="queued", progress=0,
              options_json=json.dumps(body.options))
    db.add(job)
    if kind in _STAGE_BY_KIND:
        project.status = _STAGE_BY_KIND[kind][0]
    db.commit()
    db.refresh(job)

    background.add_task(run_job, job.id)
    return serialize_job(job)
