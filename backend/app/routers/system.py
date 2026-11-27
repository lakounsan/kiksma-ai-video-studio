import glob
import shutil
from pathlib import Path

from fastapi import APIRouter

from app.config import settings
from app.services.tts import list_voices

router = APIRouter(tags=["system"])

_BUNDLED_FONT = Path(__file__).resolve().parents[1] / "fonts" / "NotoSansKhmer-Regular.ttf"


@router.get("/health")
def health() -> dict:
    """Unauthenticated diagnostics the mobile app uses for 'Test Connection'."""
    khmer_font = _BUNDLED_FONT.exists() or bool(glob.glob("/usr/share/fonts/**/*Khmer*", recursive=True))
    return {
        "status": "ok",
        "app": settings.app_name,
        "version": settings.version,
        "ffmpeg": shutil.which("ffmpeg") is not None,
        "khmer_font": khmer_font,
    }


@router.get("/config")
def config() -> dict:
    """Provider NAMES only - never API keys."""
    return {
        "tts_provider": settings.tts_provider,
        "translation_provider": settings.translation_provider,
        "llm_provider": settings.llm_provider,
        "whisper_model": settings.whisper_model,
        "max_upload_mb": settings.max_upload_mb,
    }


@router.get("/voices")
def voices(lang: str = "km") -> list[dict]:
    return list_voices(lang)
