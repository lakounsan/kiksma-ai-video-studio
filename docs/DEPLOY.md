# KIKSMA AI Video Studio — Production Deployment Guide

From zero to a public HTTPS deployment on a single Ubuntu VPS, plus building release binaries of the mobile app. Total time: roughly 30–45 minutes.

```
┌──────────────┐   HTTPS    ┌──────────────────────────────────────────┐
│  Mobile app  │ ─────────► │  VPS: nginx :443 → uvicorn :8000         │
│ (EAS build)  │            │  FastAPI + SQLite + /srv/kiksma/data     │
└──────────────┘            │  ffmpeg renders · Stripe webhooks        │
                            └──────────────────────────────────────────┘
```

---

## 1 · Server prerequisites

Any Ubuntu 22.04/24.04 VPS with 2 vCPU / 2 GB RAM handles a small user base (rendering is the heavy part; 4 GB is more comfortable if you expect parallel renders). DNS: point an A record for `api.your-domain.com` at the server IP.

```bash
sudo apt update
sudo apt install -y python3-venv ffmpeg nginx certbot python3-certbot-nginx git
```

FFmpeg installs libass, so Khmer subtitle burn-in works out of the box with the bundled Noto Sans Khmer font.

## 2 · Backend

```bash
sudo mkdir -p /srv/kiksma && sudo chown $USER /srv/kiksma
cd /srv/kiksma
# copy the backend/ folder here (git clone or rsync), then:
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt          # + stripe if using payments
cp .env.example .env
```

Edit `/srv/kiksma/.env` — the production-critical lines:

```ini
JWT_SECRET=<openssl rand -hex 32>
CORS_ORIGINS=https://app.your-domain.com     # lock to your app origin(s)
SUBSCRIPTION_DEMO_MODE=false                 # once Stripe is configured
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...              # from step 6
PUBLIC_BASE_URL=https://api.your-domain.com
# OPENAI_API_KEY=...          # real transcription/translation/summary
# ELEVENLABS_API_KEY=...      # Khmer-quality TTS voices
DATABASE_URL=sqlite:////srv/kiksma/data/kiksma.db
DATA_DIR=/srv/kiksma/data
```

Sanity-check by hand before creating the service:

```bash
cd /srv/kiksma && .venv/bin/python run.py   # Ctrl+C after "Uvicorn running"
```

## 3 · systemd service

`/etc/systemd/system/kiksma.service`:

```ini
[Unit]
Description=KIKSMA AI Video Studio API
After=network.target

[Service]
User=www-data
Group=www-data
WorkingDirectory=/srv/kiksma
ExecStart=/srv/kiksma/.venv/bin/python run.py
Restart=always
RestartSec=3
# hardening
NoNewPrivileges=true
ProtectSystem=full
ReadWritePaths=/srv/kiksma/data

[Install]
WantedBy=multi-user.target
```

```bash
sudo chown -R www-data:www-data /srv/kiksma/data
sudo systemctl daemon-reload
sudo systemctl enable --now kiksma
curl -s http://127.0.0.1:8000/api/health    # {"status":"ok",...}
```

## 4 · nginx + HTTPS

`/etc/nginx/sites-available/kiksma`:

```nginx
server {
    listen 80;
    server_name api.your-domain.com;

    client_max_body_size 500m;        # video uploads
    proxy_read_timeout 300s;          # long exports (SRT/MP4 downloads)

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/kiksma /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d api.your-domain.com      # installs HTTPS + auto-renew
```

## 5 · Mobile release build

1. `cd mobile && npm install`
2. Create the EAS project: `npx eas login && npx eas init` (adds `extra.eas.projectId` to `app.json`).
3. Point the app at production: set `EXPO_PUBLIC_API_URL=https://api.your-domain.com` in `mobile/.env` or in `eas.json` → `build.production.env`. Users can still override it in-app under **Settings → API connection**.
4. Build and submit:

```bash
npx eas build -p android --profile production   # APK/AAB on EAS servers
npx eas build -p ios --profile production       # requires Apple Developer account
npx eas submit -p android --latest              # to Google Play
```

The first Android build takes ~15 minutes on EAS free tier. `eas.json` already contains `development`, `preview` (APK for direct sideloading) and `production` profiles.

## 6 · Stripe webhook registration

```bash
stripe listen --forward-to https://api.your-domain.com/api/subscription/webhook
# → prints whsec_...  → put it in .env as STRIPE_WEBHOOK_SECRET and restart kiksma
```

Or in the Stripe dashboard: **Developers → Webhooks → Add endpoint** → `https://api.your-domain.com/api/subscription/webhook` → subscribe to `checkout.session.completed` and `invoice.paid`. Test cards: `4242 4242 4242 4242` in test mode activates the plan end-to-end.

## 7 · Operations cheat-sheet

| Task | Command |
| --- | --- |
| Logs | `journalctl -u kiksma -f` |
| Restart | `sudo systemctl restart kiksma` |
| Deploy an update | rsync repo → `sudo systemctl restart kiksma` (data/ and .env untouched) |
| Backups | copy `/srv/kiksma/data/` (SQLite db + uploads + renders) off-site daily |
| Run the test suite on the server | `cd /srv/kiksma && .venv/bin/pip install -r requirements-dev.txt && .venv/bin/pytest tests -q` |

## 8 · Scaling beyond one box

- **PostgreSQL**: set `DATABASE_URL=postgresql+psycopg://user:pass@host/kiksma` — no code changes needed (SQLAlchemy). `pip install psycopg[binary]`.
- **Background jobs**: rendering currently runs as FastAPI background tasks (fine for a small user base). For parallel renders across machines, move `services/jobs.py` execution onto Celery + Redis — the job model and progress polling API stay identical, only the runner changes.
- **Object storage**: mount `DATA_DIR` on an EBS/snapshot-backed volume, or swap `utils/storage.py` to S3-compatible storage (single small module).
- **Multiple API replicas**: possible with Postgres once renders are off the request lifecycle; media files must then live in shared storage.
