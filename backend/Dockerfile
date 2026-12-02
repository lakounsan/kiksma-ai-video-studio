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

# fetch the bundled Noto Sans Khmer font (SHA-256-pinned) for subtitle burning;
# if the download fails, the system Noto fonts installed above cover Khmer glyphs
RUN python3 -c "import hashlib, os, urllib.request as u; f = 'fonts/NotoSansKhmer-Regular.ttf'; data = u.urlopen('https://raw.githubusercontent.com/notofonts/notofonts.github.io/main/fonts/NotoSansKhmer/hinted/ttf/NotoSansKhmer-Regular.ttf', timeout=60).read(); (open(f, 'wb').write(data) if hashlib.sha256(data).hexdigest() == 'e66675f2082788f0511a714bef5a1748928294b38c8e286a96ea73a864b5e605' and not os.path.exists(f) else None)" \
    || echo "bundled font download skipped - system Noto fonts will be used"

ENV MEDIA_DIR=/data/media
RUN mkdir -p /data/media

EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
