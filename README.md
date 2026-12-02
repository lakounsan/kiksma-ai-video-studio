# KIKSMA AI Video Studio

Mobile-first AI video dubbing studio built for Khmer (ភាសាខ្មែរ) creators. Upload any video, and KIKSMA transcribes the speech, translates it to Khmer, voices it with AI male/female voices, burns synced subtitles, and renders a ready-to-share MP4 — all from your phone.

Built with **Expo (React Native + TypeScript)** on the front end and **FastAPI (Python)** on the back end. Every button in the app is wired to a real API: real upload progress, real job polling, real file downloads.

```
Upload video (gallery / files, with progress)
        |
        v
Whisper speech-to-text  ->  auto language detection
        |
        v
AI translation -> Khmer (editable timestamped subtitles)
        |
        v
TTS Khmer voices (male / female, speed control, previews)
        |
        v
FFmpeg render (dubbed audio + burned subtitles)
        |
        v
Export MP4 (720p / 1080p)  +  SRT  +  dub audio track
```

## Repository layout

```
kiksma-ai-video-studio/
├── mobile/                  Expo React Native app (Android + iOS)
│   ├── App.tsx
│   ├── app.json / eas.json  Expo + EAS Build configuration
│   └── src/
│       ├── config/          Configurable API base URL (env + in-app override)
│       ├── theme/           Dark navy / violet design system
│       ├── components/      Reusable UI component library
│       ├── screens/         All 14 screens
│       ├── services/        Typed API client (axios) — no secrets on device
│       ├── context/         Auth + current-project state
│       ├── hooks/           Job polling, utilities
│       └── navigation/      Root navigator, tabs, stack routes
├── backend/                 FastAPI service
│   └── app/
│       ├── routers/         auth, projects, jobs, story, system
│       ├── services/        whisper, translation, tts/, renderer, story, storage
│       ├── tasks.py         Background job engine with progress reporting
│       └── ...
├── scripts/                 restore_assets.py — unpack .b64 binary assets
└── docs/                    INSTALL, BUILD_ANDROID (EAS APK), BUILD_IOS, API reference
```

## Feature highlights

- **14 screens**: Splash, Onboarding, Login, Home, Upload Video, Video Editor, Translation Editor, Voice Selection, Rendering, Export Results, Story Summarizer, History, Profile, Settings
- **Real pipeline**: upload with byte-level progress, Whisper transcription, Khmer translation, per-segment TTS with voice previews, FFmpeg render, MP4/SRT/audio export
- **Story Summarizer**: AI recap of any video written in Khmer
- **History & Profile**: every project stored server-side, resumable at any stage
- **Subscription-ready architecture**: plan fields, usage stats, clean provider abstractions
- **Security**: JWT auth with bcrypt hashing, API keys live only in server env, mobile app never stores provider secrets, API base URL is configurable (env var + in-app override in Settings)
- **TTS provider abstraction**: `mock` (works offline, no keys), `google` (km-KH), `openai`, `elevenlabs`, `azure` — switch with one env var
- **Translation provider abstraction**: `openai`, `google`, `libre` (self-hosted)

## Quick start

### 0. Restore binary assets (once after cloning)

```bash
python scripts/restore_assets.py
```

This downloads the bundled Noto Sans Khmer font from the official notofonts
release (pinned by SHA-256) and unpacks the four Expo app icons from their
base64-packed `.partNN` slices (binary blobs are stored byte-exact so the repo
works with API-based deployment paths). The script is idempotent and checksum-verified.

### 1. Run the backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate     # Windows: .venv\Scripts\activate
pip install -r requirements.txt
# system deps: ffmpeg + Khmer fonts (see docs/INSTALL.md)
apt install ffmpeg fonts-noto-core                    # Debian/Ubuntu
cp .env.example .env                                  # then edit SECRET_KEY etc.
uvicorn app.main:app --reload --port 8000
# health check: http://localhost:8000/health
```

### 2. Run the mobile app

```bash
cd mobile
npm install
cp .env.example .env    # set EXPO_PUBLIC_API_URL to your backend address
npx expo start
# scan the QR code with Expo Go (Android/iOS)
```

> Android emulator uses `http://10.0.2.2:8000`; a real phone on the same Wi-Fi needs your computer's LAN IP. The base URL can also be changed at runtime in **Settings**.

## Environment

Backend (`.env`) — all keys stay on the server:

| Variable | Default | Purpose |
| --- | --- | --- |
| `SECRET_KEY` | change me | JWT signing key |
| `DATABASE_URL` | sqlite:///./kiksma.db | SQL database |
| `MEDIA_DIR` | ./media | uploaded + rendered media storage |
| `TTS_PROVIDER` | mock | mock / google / openai / elevenlabs / azure |
| `TRANSLATION_PROVIDER` | openai | openai / google / libre |
| `LLM_PROVIDER` | openai | story summarizer |
| `WHISPER_MODEL` | small | tiny / base / small / medium / large-v3 |
| `OPENAI_API_KEY` | | OpenAI key (translation, TTS, LLM) |
| `GOOGLE_TTS_API_KEY` | | Google Cloud Text-to-Speech (km-KH voices) |

Mobile (`.env`): `EXPO_PUBLIC_API_URL` — backend base URL, overridable in-app.

The `mock` TTS provider generates placeholder audio so the entire pipeline runs end-to-end with **zero API keys**. Configure `GOOGLE_TTS_API_KEY` (or another provider) for production-quality Khmer voices.

## Security model

- Passwords hashed with bcrypt; sessions are JWT bearer tokens stored in the device secure store.
- Provider API keys are read **only** from server environment variables — they never reach the mobile bundle.
- Uploads are validated (extension + size cap); media is served from a single static mount.
- The mobile app exposes its backend base URL through `EXPO_PUBLIC_API_URL` and an in-app Settings override — no hardcoded hosts in code.

## Documentation

- [docs/INSTALL.md](docs/INSTALL.md) — full setup (backend, mobile, troubleshooting)
- [docs/BUILD_ANDROID.md](docs/BUILD_ANDROID.md) — EAS Build APK / Play Store
- [docs/BUILD_IOS.md](docs/BUILD_IOS.md) — EAS Build iOS / TestFlight
- [docs/API.md](docs/API.md) — REST API reference + job lifecycle

## Roadmap

- Celery/Redis job queue for multi-worker deployments
- Stripe subscription tiers and quota enforcement
- Word-level timestamp refinement and voice cloning
- Offline SRT editing and collaborative review links
