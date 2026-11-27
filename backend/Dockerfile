FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

# ffmpeg for audio/video work, Noto fonts include Khmer glyphs for subtitle burning
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg fonts-noto-core \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /srv

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# app code + bundled Noto Sans Khmer font (subtitle burning needs no system fonts)
COPY app ./app
COPY fonts ./fonts

# unpack the base64-packed font if the binary blob is absent (API-based clones)
RUN python3 -c "import base64, glob, os; p = sorted(glob.glob('fonts/NotoSansKhmer-Regular.ttf.b64.part*')); open('fonts/NotoSansKhmer-Regular.ttf', 'wb').write(base64.b64decode(b''.join(open(f, 'rb').read() for f in p))) if not os.path.exists('fonts/NotoSansKhmer-Regular.ttf') else None"

ENV MEDIA_DIR=/data/media
RUN mkdir -p /data/media

EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
