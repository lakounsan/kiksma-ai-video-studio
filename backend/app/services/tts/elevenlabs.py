"""ElevenLabs multilingual TTS. Khmer quality varies by voice."""
import httpx

from app.config import settings
from app.services.tts.base import TTSProvider


class ElevenLabsTTS(TTSProvider):
    name = "elevenlabs"
    audio_ext = "mp3"

    def is_configured(self) -> bool:
        return bool(settings.elevenlabs_api_key)

    def voices(self, lang: str = "km") -> list[dict]:
        if not self.is_configured():
            return []
        try:
            r = httpx.get(
                "https://api.elevenlabs.io/v1/voices",
                headers={"xi-api-key": settings.elevenlabs_api_key},
                timeout=60,
            )
            r.raise_for_status()
        except Exception as exc:  # noqa: BLE001
            raise RuntimeError(f"ElevenLabs voice list failed: {exc}") from exc
        out = []
        for v in r.json().get("voices", [])[:8]:
            gender = (v.get("labels") or {}).get("gender", "female")
            if gender not in ("male", "female"):
                gender = "female"
            out.append({
                "id": v["voice_id"],
                "name": v.get("name", "ElevenLabs voice"),
                "gender": gender,
                "language": lang,
                "note": "ElevenLabs multilingual v2 - verify Khmer quality per voice",
            })
        return out

    def synthesize(self, text: str, voice_id: str, speaking_rate: float = 1.0) -> bytes:
        if not settings.elevenlabs_api_key:
            raise self._key_error("ElevenLabs (ELEVENLABS_API_KEY)")
        # speaking_rate is handled at render level for this provider
        r = httpx.post(
            f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}",
            params={"output_format": "mp3_44100_128"},
            headers={"xi-api-key": settings.elevenlabs_api_key},
            json={"text": text, "model_id": "eleven_multilingual_v2"},
            timeout=180,
        )
        if r.status_code >= 400:
            raise RuntimeError(f"ElevenLabs error {r.status_code}: {r.text[:300]}")
        return r.content
