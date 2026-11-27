"""Background job engine.

Jobs are executed by FastAPI BackgroundTasks (single-process deployments).
For horizontal scaling swap `run_job` for a Celery/RQ task - the contract
(job row + progress + result JSON) stays identical.
"""
import json
import traceback

from app.db import SessionLocal
from app.models import Job, Project
from app.services.renderer import render_project
from app.services.story_service import summarize_project
from app.services.translation_service import translate_project
from app.services.tts import tts_project
from app.services.whisper_service import transcribe_project

_FINAL_STATUS = {
    "transcribe": "transcribed",
    "translate": "translated",
    "tts": "dubbed",
    "render": "rendered",
}


def run_job(job_id: int) -> None:
    db = SessionLocal()
    try:
        job = db.get(Job, job_id)
        if job is None:
            return
        project = db.get(Project, job.project_id)
        if project is None:
            job.status = "failed"
            job.error = "Project disappeared"
            db.commit()
            return

        job.status = "running"
        db.commit()

        options = {}
        if job.options_json:
            options = json.loads(job.options_json)

        if job.kind == "transcribe":
            result = transcribe_project(project, job, db)
        elif job.kind == "translate":
            result = translate_project(project, job, db)
        elif job.kind == "tts":
            result = tts_project(project, job, db, options)
        elif job.kind == "render":
            result = render_project(project, job, db, options)
        elif job.kind == "story":
            result = summarize_project(project, job, db)
        else:
            raise ValueError(f"Unknown job kind: {job.kind}")

        job.status = "succeeded"
        job.progress = 100
        job.result_json = json.dumps(result, ensure_ascii=False)
        if job.kind in _FINAL_STATUS:
            project.status = _FINAL_STATUS[job.kind]
        db.commit()
    except Exception as exc:  # noqa: BLE001 - report any failure to the client
        db.rollback()
        db.expire_all()
        job = db.get(Job, job_id)
        if job is not None:
            job.status = "failed"
            job.error = f"{type(exc).__name__}: {exc}"[:2000]
            if job.kind != "story":
                project = db.get(Project, job.project_id)
                if project is not None:
                    project.status = "failed"
            db.commit()
        traceback.print_exc()
    finally:
        db.close()
