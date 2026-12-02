# Installation Guide

Complete setup for KIKSMA AI Video Studio: FastAPI backend + Expo mobile app.

## 0. Prerequisites

| Tool | Version | Notes |
| --- | --- | --- |
| Python | 3.10 - 3.12 | backend |
| Node.js | 18+ | mobile |
| FFmpeg | any recent | audio/video rendering + Khmer font handling |
| Noto Sans Khmer font | - | subtitle burning (`fonts-noto-core` package) |
| Expo Go app | latest | fastest way to run the mobile app on a device |

Debian/Ubuntu system packages:

```bash
sudo apt update
sudo apt install -y python3-venv python3-pip ffmpeg fonts-noto-core
```

macOS: `brew install ffmpeg && brew install font-noto` (Khmer faces ship inside Noto).

Verify FFmpeg can see the Khmer font:

```bash
fc-list | grep -i khmer    # should print at least one Noto Sans Khmer face
```

The repo ships the four Expo app icons as base64-packed slices and fetches its
bundled Noto Sans Khmer font from the official notofonts release (SHA-256-pinned).
Restore them once after cloning (idempotent, checksum-verified):

```bash
python scripts/restore_assets.py
```

## 1. Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
```

Edit `backend/.env`:

1. Set `SECRET_KEY` to a long random string (`openssl rand -hex 32`).
2. Pick providers:
   - `TTS_PROVIDER=mock` (default, no keys needed - placeholder audio)
   - `TTS_PROVIDER=google` + `GOOGLE_TTS_API_KEY=...` for real Khmer voices (km-KH)
   - `TRANSLATION_PROVIDER=openai` + `OPENAI_API_KEY=...` (or `google` / `libre`)
3. `WHISPER_MODEL=small` is a good CPU default (`tiny` for weak machines).

Start the API:

```bash
uvicorn app.main:app --reload --port 8000
```

Check health: <http://localhost:8000/health> should report `"ffmpeg": true` and `"khmer_font": true`.

> The first transcription downloads the Whisper model (~500 MB for `small`) into
> `~/.cache/huggingface` - be patient on the first run.

Docker alternative:

```bash
cd backend
docker build -t kiksma-api .
docker run -p 8000:8000 -v kiksma_media:/data/media kiksma-api
```

## 2. Mobile app

```bash
cd mobile
npm install
cp .env.example .env
```

Edit `mobile/.env`:

| You run the app on... | EXPO_PUBLIC_API_URL |
| --- | --- |
| Android emulator | `http://10.0.2.2:8000` |
| iOS simulator | `http://localhost:8000` |
| Real phone (same Wi-Fi as backend) | `http://<computer-LAN-IP>:8000` (e.g. `http://192.168.1.50:8000`) |
| Production | `https://api.your-domain.com` |

The URL can also be changed at any time inside the app: **Profile -> Settings -> API base URL** (stored on device, applied immediately).

Start:

```bash
npx expo start
```

- Press `a` for Android emulator or `i` for iOS simulator, or scan the QR code with **Expo Go**.
- Register a test account on the Login screen, upload a short video, and follow the pipeline:
  transcribe -> translate -> voice -> render -> export.

Type checking:

```bash
npm run typecheck
```

## 3. First end-to-end test (no API keys)

1. Backend up with `TTS_PROVIDER=mock`.
2. Upload a 10-30 s clip with clear speech.
3. **Auto-detect and transcribe** -> segments appear (~30-60 s incl. model download).
4. **Translate to Khmer** -> needs `OPENAI_API_KEY` (or `libre`/`google`); without it the
   job fails with a clear message telling you which env var is missing.
5. **Generate voiceover** -> mock provider produces placeholder audio instantly.
6. **Render 720p MP4** -> FFmpeg burns Khmer subtitles and mixes the dubbed track.
7. Export: save to gallery, share MP4, download SRT and dub audio.

## 4. Troubleshooting

| Symptom | Fix |
| --- | --- |
| "Cannot reach the server" | Wrong base URL. On real devices use the LAN IP, not localhost. |
| Upload fails instantly | Backend not reachable or file > `MAX_UPLOAD_MB`. |
| `ffmpeg: false` in health | Install FFmpeg (`apt install ffmpeg`). |
| `khmer_font: false` | Install Noto Khmer (`apt install fonts-noto-core`). |
| Render fails with font error | FFmpeg cannot find Noto Sans Khmer - see `fontsdir` in `renderer.py`. |
| Whisper OOM / slow | Use `WHISPER_MODEL=tiny` and `WHISPER_COMPUTE_TYPE=int8`. |
| 401 on every call | Token expired (7 days default) - log out and back in. |
| Android emulator can't reach 10.0.2.2 | Use the emulator's "extended controls" network or run on a real device. |
| Expo Go asks for camera permissions | The gallery picker needs photo permission; grant it when prompted. |

## 5. Production hardening checklist

- Set a strong `SECRET_KEY`; run HTTPS behind a reverse proxy (Caddy/Nginx + certbot).
- Postgres: `DATABASE_URL=postgresql+psycopg://user:pass@host/db` (add `psycopg[binary]`).
- Move job execution to Celery/RQ workers; mount `MEDIA_DIR` on object storage or a volume.
- Restrict `CORS_ORIGINS`, add rate limiting, and set `MAX_UPLOAD_MB` sensibly.
- Point `EXPO_PUBLIC_API_URL` (or the in-app override) to the HTTPS API.
