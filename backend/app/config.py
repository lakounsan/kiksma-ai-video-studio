from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """All configuration comes from environment variables / .env.

    Provider API keys live ONLY here (server side) - they are never sent
    to the mobile app. The /config endpoint exposes provider NAMES only.
    """

    app_name: str = "KIKSMA AI Video Studio API"
    version: str = "1.0.0"

    # Security
    secret_key: str = "change-me-to-a-long-random-string"
    access_token_expire_minutes: int = 60 * 24 * 7  # 7 days

    # Storage
    database_url: str = "sqlite:///./kiksma.db"
    media_dir: str = "./media"
    max_upload_mb: int = 500
    cors_origins: str = "*"

    # Whisper speech-to-text
    whisper_model: str = "small"
    whisper_device: str = "cpu"
    whisper_compute_type: str = "int8"

    # Provider selection
    tts_provider: str = "mock"
    translation_provider: str = "openai"
    llm_provider: str = "openai"

    # OpenAI (translation + TTS + story LLM)
    openai_api_key: str = ""
    openai_base_url: str = "https://api.openai.com/v1"
    openai_tts_model: str = "gpt-4o-mini-tts"
    llm_model: str = "gpt-4o-mini"

    # Google Cloud (TTS + Translate)
    google_tts_api_key: str = ""
    google_translate_api_key: str = ""

    # ElevenLabs TTS
    elevenlabs_api_key: str = ""

    # Azure Speech (voice names must be configured by the operator)
    azure_speech_key: str = ""
    azure_speech_region: str = ""
    azure_voice_female: str = ""
    azure_voice_male: str = ""

    # LibreTranslate (self-hosted translation)
    libretranslate_url: str = ""
    libretranslate_api_key: str = ""

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


settings = Settings()
