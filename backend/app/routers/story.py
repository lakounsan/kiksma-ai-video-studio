import json
from pathlib import Path

from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, Query, UploadFile
from sqlalchemy.orm import Session

from app.config import settings
from app.db import get_db
from app.deps import get_current_user
from app.models import Project, User
from app.routers.projects import ALLOWED_VIDEO_EXT, serialize_job
from app.services.storage import probe_duration, project_dir, save_upload

router = APIRouter(tags=["story"])


@router.post("/story/summarize", status_code=202)
async def summarize(
    background: BackgroundTasks,
    project_id: int | None = Query(default=None),
    file: UploadFile | None = File(default=None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Summarize a video's story in Khmer.

    Either pass `project_id` (query param) to reuse an existing project, or
    upload a new video file. Both paths run as a background `story` job that
    transcribes (if needed) and then generates the recap.
    """
    from app.tasks import run_job

    if project_id is not None:
        project = db.get(Project, project_id)
        if project is None or project.user_id != user.id:
            raise HTTPException(status_code=404, detail="Project not found")
    elif file is not None:
        filename = file.filename or "story.mp4"
        ext = Path(filename).suffix.lower()
        if ext not in ALLOWED_VIDEO_EXT:
            raise HTTPException(status_code=400, detail=f"Unsupported video type '{ext}'.")
        project = Project(
            user_id=user.id,
            title=(f"Story: {Path(filename).stem}")[:200],
            status="uploaded",
            target_lang="km",
        )
        db.add(project)
        db.flush()
        pdir = project_dir(project.id)
        path, size = await save_upload(pdir, f"source{ext}", file, settings.max_upload_mb * 1024 * 1024)
        if size == 0:
            raise HTTPException(status_code=400, detail="Uploaded file is empty")
        project.video_path = str(path)
        project.video_url = f"/media/projects/{project.id}/{path.name}"
        project.duration = probe_duration(str(path))
        db.flush()
    else:
        raise HTTPException(status_code=400, detail="Provide either a video file or an existing project_id.")

    job = _create_story_job(db, project)
    db.commit()
    db.refresh(job)
    background.add_task(run_job, job.id)
    return serialize_job(job)


def _create_story_job(db: Session, project: Project):
    from app.models import Job

    running = (
        db.query(Job)
        .filter(Job.project_id == project.id, Job.status.in_(["queued", "running"]))
        .first()
    )
    if running:
        raise HTTPException(status_code=409, detail="A job is already running for this project.")
    return Job(project_id=project.id, kind="story", status="queued", progress=0,
               options_json=json.dumps({}))
