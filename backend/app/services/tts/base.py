"""Base class every TTS provider implements."""
from app.config import settings


class TTSProvider:
    name = "base"
    audio_ext = "mp3"  # file extension produced by synthesize()

    def is_configured(self) -> bool:
        return True

    def voices(self, lang: str = "km") -> list[dict]:
        """Return [{id, name, gender, language, note?}]."""
        raise NotImplementedError

    def synthesize(self, text: str, voice_id: str, speaking_rate: float = 1.0) -> bytes:
        raise NotImplementedError

    def preview(self, voice_id: str) -> bytes:
        """Short sample used by the mobile app's voice preview button."""
        return self.synthesize(
            "សួស្តី! នេះជាសំឡេង AI ភាសាខ្មែរ។",
            voice_id,
            1.0,
        )

    # -- small shared helpers -------------------------------------------------
    @staticmethod
    def _key_error(name: str) -> RuntimeError:
        return RuntimeError(
            f"{name} is not configured on the server. Set the corresponding "
            f"environment variable in backend/.env (keys never ship to the app)."
        )
