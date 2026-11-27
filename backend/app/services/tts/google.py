"""Google Cloud Text-to-Speech - native km-KH voices (recommended for Khmer)."""
import base64

import httpx

from app.config import settings
from app.services.tts.base import TTSProvider


class GoogleTTS(TTSProvider):
    name = "google"
    audio_ext = "mp3"

    def is_configured(self) -> bool:
        return bool(settings.google_tts_api_key)

    def voices(self, lang: str = "km") -> list[dict]:
        if lang != "km":
            return []
        return [
            {"id": "km-KH-Standard-A", "name": "Khmer Standard A", "gender": "female",
             "language": "km-KH", "note": "Native Khmer voice (Google Cloud)"},
            {"id": "km-KH-Standard-B", "name": "Khmer Standard B", "gender": "male",
             "language": "km-KH", "note": "Native Khmer voice (Google Cloud)"},
            {"id": "km-KH-Standard-C", "name": "Khmer Standard C", "gender": "female",
             "language": "km-KH"},
            {"id": "km-KH-Standard-D", "name": "Khmer Standard D", "gender": "male",
             "language": "km-KH"},
        ]

    def synthesize(self, text: str, voice_id: str, speaking_rate: float = 1.0) -> bytes:
        if not settings.google_tts_api_key:
            raise self._key_error("Google Cloud TTS (GOOGLE_TTS_API_KEY)")
        r = httpx.post(
            "https://texttospeech.googleapis.com/v1/text:synthesize",
            params={"key": settings.google_tts_api_key},
            json={
                "input": {"text": text},
                "voice": {"languageCode": "km-KH", "name": voice_id},
                "audioConfig": {"audioEncoding": "MP3", "speakingRate": max(0.25, min(4.0, speaking_rate))},
            },
            timeout=120,
        )
        if r.status_code >= 400:
            raise RuntimeError(f"Google TTS error {r.status_code}: {r.text[:300]}")
        return base64.b64decode(r.json()["audioContent"])
