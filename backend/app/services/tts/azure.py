"""Azure Speech TTS via REST (token + SSML). Configure AZURE_VOICE_FEMALE /
AZURE_VOICE_MALE with real voice names from your region's voice list."""
from xml.sax.saxutils import escape

import httpx

from app.config import settings
from app.services.tts.base import TTSProvider


class AzureTTS(TTSProvider):
    name = "azure"
    audio_ext = "mp3"

    def is_configured(self) -> bool:
        return bool(settings.azure_speech_key and settings.azure_speech_region)

    def voices(self, lang: str = "km") -> list[dict]:
        out = []
        if settings.azure_voice_female:
            out.append({"id": settings.azure_voice_female, "name": f"{settings.azure_voice_female} (female)",
                        "gender": "female", "language": lang})
        if settings.azure_voice_male:
            out.append({"id": settings.azure_voice_male, "name": f"{settings.azure_voice_male} (male)",
                        "gender": "male", "language": lang})
        return out

    def _token(self) -> str:
        r = httpx.post(
            f"https://{settings.azure_speech_region}.api.cognitive.microsoft.com/sts/v1.0/issueToken",
            headers={"Ocp-Apim-Subscription-Key": settings.azure_speech_key},
            timeout=60,
        )
        if r.status_code >= 400:
            raise RuntimeError(f"Azure token error {r.status_code}: {r.text[:200]}")
        return r.text

    def synthesize(self, text: str, voice_id: str, speaking_rate: float = 1.0) -> bytes:
        if not self.is_configured():
            raise self._key_error("Azure Speech (AZURE_SPEECH_KEY / AZURE_SPEECH_REGION)")
        ssml = (
            "<speak version='1.0' xml:lang='km-KH'>"
            f"<voice name='{escape(voice_id)}'>"
            f"<prosody rate='{int(speaking_rate * 100)}%'>{escape(text)}</prosody>"
            "</voice></speak>"
        )
        r = httpx.post(
            f"https://{settings.azure_speech_region}.voice.speech.microsoft.com/cognitiveservices/v1",
            headers={
                "Authorization": f"Bearer {self._token()}",
                "Content-Type": "application/ssml+xml",
                "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
            },
            content=ssml.encode("utf-8"),
            timeout=120,
        )
        if r.status_code >= 400:
            raise RuntimeError(f"Azure TTS error {r.status_code}: {r.text[:300]}")
        return r.content
