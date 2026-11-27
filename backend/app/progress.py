"""Job progress helper - shared by the task engine and all AI services.

Kept in its own module to avoid circular imports.
"""
from app.models import Job


def set_job(db, job: Job, progress: int, stage: str | None = None) -> None:
    job.progress = max(0, min(100, int(progress)))
    if stage is not None:
        job.stage = stage[:200]
    db.add(job)
    db.commit()
