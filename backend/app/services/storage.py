"""Storage helpers: media directories, upload saving, ffprobe duration."""
import subprocess
from pathlib import Path

from app.config import settings

VIDEO_CHUNK = 1024 * 1024  # 1 MB


def media_root() -> Path:
    root = Path(settings.media_dir)
    root.mkdir(parents=True, exist_ok=True)
    return root


def project_dir(project_id: int) -> Path:
    d = media_root() / "projects" / str(project_id)
    d.mkdir(parents=True, exist_ok=True)
    return d


def previews_dir() -> Path:
    d = media_root() / "previews"
    d.mkdir(parents=True, exist_ok=True)
    return d


async def save_upload(directory: Path, filename: str, fileobj, max_bytes: int) -> tuple[Path, int]:
    """Stream an UploadFile to disk with a hard size cap. Returns (path, size)."""
    path = directory / filename
    size = 0
    with open(path, "wb") as out:
        while True:
            chunk = await fileobj.read(VIDEO_CHUNK)
            if not chunk:
                break
            size += len(chunk)
            if size > max_bytes:
                out.close()
                path.unlink(missing_ok=True)
                raise ValueError(f"File exceeds the {max_bytes // (1024 * 1024)} MB upload limit")
            out.write(chunk)
    return path, size


def probe_duration(path: str) -> float | None:
    """Video duration in seconds via ffprobe, or None when unavailable."""
    try:
        out = subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration",
             "-of", "default=noprint_wrappers=1:nokey=1", path],
            capture_output=True, text=True, timeout=60, check=True,
        )
        return float(out.stdout.strip())
    except Exception:
        return None
