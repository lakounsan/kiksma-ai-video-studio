"""Whisper speech-to-text (faster-whisper) with incremental progress."""
from app.config import settings
from app.models import Project, Segment
from app.progress import set_job
from app.services.storage import project_dir

_model_cache: dict = {}


def get_model():
    from faster_whisper import WhisperModel

    key = (settings.whisper_model, settings.whisper_device, settings.whisper_compute_type)
    if key not in _model_cache:
        _model_cache[key] = WhisperModel(
            settings.whisper_model,
            device=settings.whisper_device,
            compute_type=settings.whisper_compute_type,
        )
    return _model_cache[key]


def transcribe_project(project: Project, job, db) -> dict:
    if not project.video_path or not __import__("os").path.exists(project.video_path):
        raise RuntimeError("Source video file is missing on the server.")

    set_job(db, job, 2, "Loading Whisper model (first run downloads it)")
    model = get_model()

    set_job(db, job, 5, f"Transcribing audio with {settings.whisper_model}")
    raw_segments, info = model.transcribe(project.video_path, vad_filter=True)
    collected = [
        {"start": float(s.start), "end": float(s.end), "text": s.text.strip()}
        for s in raw_segments
        if s.text and s.text.strip()
    ]
    if not collected:
        raise RuntimeError("No speech detected in this video.")

    db.query(Segment).filter(Segment.project_id == project.id).delete()
    n = len(collected)
    for i, seg in enumerate(collected):
        db.add(Segment(
            project_id=project.id,
            index=i,
            start=seg["start"],
            end=seg["end"],
            source_text=seg["text"],
        ))
        if (i + 1) % 25 == 0 or i + 1 == n:
            db.commit()
            set_job(db, job, 5 + 90 * (i + 1) / n, f"Transcribed {i + 1}/{n} segments")

    project.source_lang = info.language
    last_end = collected[-1]["end"]
    if project.duration is None or last_end > project.duration:
        project.duration = last_end
    db.commit()

    # Persist the plain transcript next to the source video for debugging.
    try:
        (project_dir(project.id) / "transcript.txt").write_text(
            "\n".join(f"[{seg['start']:.2f} - {seg['end']:.2f}] {seg['text']}" for seg in collected),
            encoding="utf-8",
        )
    except Exception:
        pass

    return {
        "language": info.language,
        "language_probability": round(float(info.language_probability or 0), 3),
        "segments": n,
    }
