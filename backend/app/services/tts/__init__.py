"""TTS provider abstraction.

All providers implement: voices(lang) -> list[dict], synthesize(text, voice_id,
speaking_rate) -> audio bytes, is_configured() -> bool.

The active provider is chosen with TTS_PROVIDER. When its key is missing the
registry falls back to the offline `mock` provider so demos never break.
"""
from app.config import settings
from app.progress import set_job
from app.services.storage import previews_dir, project_dir
from app.services.tts.azure import AzureTTS
from app.services.tts.base import TTSProvider
from app.services.tts.elevenlabs import ElevenLabsTTS
from app.services.tts.google import GoogleTTS
from app.services.tts.mock import MockTTS
from app.services.tts.openai import OpenAITTS

_REGISTRY: dict[str, type[TTSProvider]] = {
    "mock": MockTTS,
    "google": GoogleTTS,
    "openai": OpenAITTS,
    "elevenlabs": ElevenLabsTTS,
    "azure": AzureTTS,
}


def get_provider(name: str | None = None) -> tuple[TTSProvider, bool]:
    """Return (provider, fallback_used)."""
    key = (name or settings.tts_provider or "mock").lower()
    cls = _REGISTRY.get(key)
    if cls is None:
        raise ValueError(f"Unknown TTS_PROVIDER '{key}'. Available: {', '.join(_REGISTRY)}")
    provider = cls()
    if not provider.is_configured():
        return MockTTS(), True
    return provider, False


def list_voices(lang: str = "km") -> list[dict]:
    provider, fallback = get_provider()
    pdir = previews_dir()
    out = []
    for v in provider.voices(lang):
        ext = getattr(provider, "audio_ext", "mp3")
        fname = f"{provider.name}_{v['id']}.{ext}"
        fpath = pdir / fname
        if not fpath.exists():
            try:
                data = provider.preview(v["id"])
                if data:
                    fpath.write_bytes(data)
            except Exception:
                pass  # preview stays unavailable; the UI hides the play button
        entry = dict(v)
        entry["provider"] = "mock (fallback: provider key missing)" if fallback else provider.name
        entry["preview_url"] = f"/media/previews/{fname}" if fpath.exists() else None
        out.append(entry)
    return out


def synthesize_segment(project, segment, voice_id: str, rate: float):
    provider, _fallback = get_provider()
    ext = getattr(provider, "audio_ext", "mp3")
    d = project_dir(project.id) / "tts"
    d.mkdir(parents=True, exist_ok=True)
    path = d / f"seg_{segment.index}_{voice_id}.{ext}"
    if not path.exists():
        text = (segment.translated_text or segment.source_text or "").strip()
        if not text:
            raise RuntimeError(f"Segment {segment.index} has no text to voice.")
        path.write_bytes(provider.synthesize(text, voice_id, rate))
    return path


def tts_project(project, job, db, options: dict) -> dict:
    voice_id = options.get("voice_id") or project.voice_id
    if not voice_id:
        raise RuntimeError("No voice selected. Pass options.voice_id or set the project voice first.")
    rate = float(options.get("speech_rate") or project.speech_rate or 1.0)
    rate = max(0.5, min(2.0, rate))
    project.voice_id = voice_id
    project.speech_rate = rate
    db.commit()

    segments = list(project.segments)
    if not segments:
        raise RuntimeError("Nothing to voice: run transcription and translation first.")
    if not any((s.translated_text or "").strip() for s in segments):
        raise RuntimeError("No Khmer translation found. Run translation before generating voices.")

    provider, fallback = get_provider()
    set_job(db, job, 3, f"Preparing voice '{voice_id}' via {provider.name}")

    n = len(segments)
    for i, seg in enumerate(segments):
        if not (seg.translated_text or "").strip():
            continue
        synthesize_segment(project, seg, voice_id, rate)
        set_job(db, job, 5 + 90 * (i + 1) / n, f"Voicing segment {i + 1}/{n}")

    return {
        "provider": provider.name,
        "fallback": fallback,
        "voice_id": voice_id,
        "speech_rate": rate,
        "segments": n,
    }
