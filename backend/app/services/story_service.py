"""Story Summarizer: video transcript -> engaging Khmer story recap.

Uses the configured LLM (OpenAI-compatible) when available and falls back to
an extractive summary so the feature always returns something useful.
"""
import re

from app.config import settings
from app.models import Project, Story
from app.progress import set_job
from app.services.translation_service import _openai_chat  # reuse the chat helper

_SENTENCE_SPLIT = re.compile(r"(?<=[.!?\u17d4\u17d5\u17d6])\s+")


def summarize_project(project: Project, job, db) -> dict:
    if not project.segments:
        set_job(db, job, 2, "No transcript yet - running Whisper first")
        from app.services.whisper_service import transcribe_project

        transcribe_project(project, job, db)
        db.refresh(project)

    set_job(db, job, 60, "Building transcript")
    transcript = "\n".join(
        f"[{s.start:.1f}-{s.end:.1f}s] {s.source_text}" for s in project.segments
    )

    if settings.llm_provider == "openai" and settings.openai_api_key:
        set_job(db, job, 75, "Writing the story recap with the LLM")
        content = _openai_chat(
            [
                {"role": "system", "content": (
                    "You are a film recap writer for Khmer audiences. Summarize the "
                    "video transcript as an engaging story recap written in Khmer "
                    "(ភាសាខ្មែរ): 4-6 short paragraphs, plain text, no lists, "
                    "no markdown. Output only the recap."
                )},
                {"role": "user", "content": transcript[:12000]},
            ],
            json_mode=False,
        )
        summary = content.strip()
        provider = "openai"
    else:
        set_job(db, job, 75, "LLM not configured - using extractive summary")
        summary = _extractive_summary(transcript)
        provider = "extractive"

    db.add(Story(project_id=project.id, content=summary, provider=provider))
    db.commit()
    return {"summary": summary, "provider": provider}


def _extractive_summary(transcript: str, max_sentences: int = 6) -> str:
    sentences = [s.strip() for s in _SENTENCE_SPLIT.split(transcript) if s.strip()]
    if not sentences:
        return transcript[:800]
    if len(sentences) <= max_sentences:
        return "\n\n".join(sentences)
    step = len(sentences) / max_sentences
    picked = [sentences[int(i * step)] for i in range(max_sentences)]
    return "\n\n".join(picked)
