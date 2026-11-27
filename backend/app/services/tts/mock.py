"""Offline mock provider: synthesizes placeholder tones so the full pipeline
(transcribe -> translate -> TTS -> render) runs end-to-end with zero API keys."""
import io

from pydub import AudioSegment
from pydub.generators import Sine

from app.services.tts.base import TTSProvider


class MockTTS(TTSProvider):
    name = "mock"
    audio_ext = "wav"

    def voices(self, lang: str = "km") -> list[dict]:
        return [
            {"id": "mock-male", "name": "Mock Male (placeholder)", "gender": "male",
             "language": lang, "note": "Offline placeholder audio - no API key needed"},
            {"id": "mock-female", "name": "Mock Female (placeholder)", "gender": "female",
             "language": lang, "note": "Offline placeholder audio - no API key needed"},
        ]

    def synthesize(self, text: str, voice_id: str, speaking_rate: float = 1.0) -> bytes:
        freq = 185 if "female" in voice_id else 112
        ms = min(8000, max(800, int(len(text) * 85 / max(0.5, speaking_rate))))
        tone = Sine(freq).to_audio_segment(duration=ms).apply_gain(-12)
        tone = tone.fade_in(120).fade_out(250)
        buf = io.BytesIO()
        tone.export(buf, format="wav")
        return buf.getvalue()
