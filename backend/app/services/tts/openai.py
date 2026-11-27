"""OpenAI Text-to-Speech (gpt-4o-mini-tts / tts-1). Khmer support is best-effort."""
import httpx

from app.config import settings
from app.services.tts.base import TTSProvider


class OpenAITTS(TTSProvider):
    name = "openai"
    audio_ext = "mp3"

    def is_configured(self) -> bool:
        return bool(settings.openai_api_key)

    def voices(self, lang: str = "km") -> list[dict]:
        return [
            {"id": "onyx", "name": "Onyx (male)", "gender": "male", "language": lang,
             "note": "Khmer is best-effort on OpenAI TTS"},
            {"id": "echo", "name": "Echo (male)", "gender": "male", "language": lang},
            {"id": "nova", "name": "Nova (female)", "gender": "female", "language": lang},
            {"id": "shimmer", "name": "Shimmer (female)", "gender": "female", "language": lang},
        ]

    def synthesize(self, text: str, voice_id: str, speaking_rate: float = 1.0) -> bytes:
        if not settings.openai_api_key:
            raise self._key_error("OpenAI TTS")
        r = httpx.post(
            f"{settings.openai_base_url}/audio/speech",
            headers={"Authorization": f"Bearer {settings.openai_api_key}"},
            json={
                "model": settings.openai_tts_model,
                "voice": voice_id,
                "input": text,
                "response_format": "mp3",
                "speed": max(0.25, min(4.0, speaking_rate)),
            },
            timeout=120,
        )
        if r.status_code >= 400:
            raise RuntimeError(f"OpenAI TTS error {r.status_code}: {r.text[:300]}")
        return r.content
