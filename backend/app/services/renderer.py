"""FFmpeg renderer: dubbed audio + burned Khmer subtitles -> MP4 export.

Pipeline:
1. Build an ASS subtitle file (Noto Sans Khmer) from translated segments.
2. Assemble the dubbed audio track: original audio (optionally ducked) with
   each TTS clip overlaid at its segment start time (pydub/ffmpeg).
3. Re-encode the video with FFmpeg while streaming progress back to the job.
4. Export SRT + standalone dub audio alongside the MP4.
"""
import json
import subprocess
from collections import deque
from pathlib import Path

from pydub import AudioSegment

from app.models import Project
from app.progress import set_job
from app.services.storage import project_dir, probe_duration

_RESOLUTIONS = {"720p": (1280, 720, 46), "1080p": (1920, 1080, 64)}
_FONT_CANDIDATES = [
    str(Path(__file__).resolve().parents[2] / "fonts"),  # bundled NotoSansKhmer in backend/fonts
    "/usr/share/fonts/truetype/noto",
    "/usr/share/fonts/opentype/noto",
    "/usr/share/fonts/truetype/noto-sans-khmer",
    "/usr/share/fonts",
]


def _ass_time(seconds: float) -> str:
    seconds = max(0.0, seconds)
    h = int(seconds // 3600)
    m = int(seconds % 3600 // 60)
    s = seconds % 60
    return f"{h}:{m:02d}:{s:05.2f}"


def _esc(text: str) -> str:
    return (
        text.replace("\\", "\\\\")
        .replace("{", "(")
        .replace("}", ")")
        .replace("\n", "\\N")
        .strip()
    )


def _fonts_dir() -> str | None:
    for candidate in _FONT_CANDIDATES:
        if Path(candidate).exists():
            return candidate
    return None


def write_ass(project: Project, segments, width: int, height: int, font_size: int) -> Path:
    header = (
        "[Script Info]\n"
        "ScriptType: v4.00+\n"
        f"PlayResX: {width}\n"
        f"PlayResY: {height}\n"
        "WrapStyle: 0\n"
        "ScaledBorderAndShadow: yes\n\n"
        "[V4+ Styles]\n"
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, "
        "OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, "
        "ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, "
        "MarginL, MarginR, MarginV, Encoding\n"
        f"Style: Default,Noto Sans Khmer,{font_size},&H00FFFFFF,&H000000FF,"
        "&H00000000,&H7F000000,0,0,0,0,100,100,0,0,1,2.2,0,2,45,45,52,1\n\n"
        "[Events]\n"
        "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n"
    )
    lines = [header]
    for seg in segments:
        text = (seg.translated_text or seg.source_text or "").strip()
        if not text:
            continue
        lines.append(
            f"Dialogue: 0,{_ass_time(seg.start)},{_ass_time(seg.end)},Default,,0,0,0,,{_esc(text)}\n"
        )
    path = project_dir(project.id) / "subtitles.ass"
    path.write_text("".join(lines), encoding="utf-8")
    return path


def write_srt_file(project: Project, segments) -> Path:
    def _t(seconds: float) -> str:
        seconds = max(0.0, seconds)
        h = int(seconds // 3600)
        m = int(seconds % 3600 // 60)
        s = seconds % 60
        return f"{h:02d}:{m:02d}:{s:06.3f}".replace(".", ",")

    lines = []
    for i, seg in enumerate(segments, start=1):
        text = (seg.translated_text or seg.source_text or "").strip()
        if not text:
            continue
        lines.append(f"{i}\n{_t(seg.start)} --> {_t(seg.end)}\n{text}\n")
    path = project_dir(project.id) / "subtitles.srt"
    path.write_text("\n".join(lines), encoding="utf-8")
    return path


def build_dubbed_audio(project: Project, segments, keep_original: bool) -> tuple[Path, int]:
    """Overlay each TTS clip at its segment start time. Returns (mp3 path, clips used)."""
    duration = project.duration or probe_duration(project.video_path) or 0.0
    last_end = max((seg.end for seg in segments), default=duration)
    total_ms = int(max(duration, last_end) * 1000) + 750

    base = AudioSegment.silent(duration=total_ms, frame_rate=44100).set_channels(2)

    if keep_original:
        try:
            original = AudioSegment.from_file(project.video_path)
            original = original.set_frame_rate(44100).set_channels(2)
            if len(original) < total_ms:
                original += AudioSegment.silent(duration=total_ms - len(original))
            base = base.overlay(original[:total_ms].apply_gain(-11))
        except Exception:
            pass  # no original audio track - keep the silent base

    used = 0
    for seg in segments:
        tts_files = sorted((project_dir(project.id) / "tts").glob(f"seg_{seg.index}_*"))
        if not tts_files:
            continue
        try:
            clip = AudioSegment.from_file(tts_files[0]).set_frame_rate(44100).set_channels(2)
            base = base.overlay(clip, position=int(max(0, seg.start) * 1000))
            used += 1
        except Exception:
            continue

    out = project_dir(project.id) / "dubbed_audio.mp3"
    base.export(out, format="mp3", bitrate="192k")
    return out, used


def render_project(project: Project, job, db, options: dict) -> dict:
    resolution = options.get("resolution", "720p")
    if resolution not in _RESOLUTIONS:
        resolution = "720p"
    width, height, font_size = _RESOLUTIONS[resolution]
    burn = bool(options.get("burn_subtitles", True))
    keep_original = bool(options.get("keep_original_audio", True))

    segments = list(project.segments)
    translated = [s for s in segments if (s.translated_text or "").strip()]
    if not translated:
        raise RuntimeError("Nothing to render: run translation first.")

    set_job(db, job, 3, "Writing Khmer subtitles")
    ass_path = write_ass(project, segments, width, height, font_size)
    srt_path = write_srt_file(project, segments)

    set_job(db, job, 10, "Assembling dubbed audio track")
    audio_path, clips_used = build_dubbed_audio(project, segments, keep_original)

    duration = project.duration or probe_duration(project.video_path) or 60.0
    out_path = project_dir(project.id) / f"dubbed_{resolution}.mp4"

    vf = [f"scale={width}:{height}:force_original_aspect_ratio=decrease",
          f"pad={width}:{height}:(ow-iw)/2:(oh-ih)/2"]
    if burn:
        ass_filter = f"ass={ass_path.as_posix()}"
        fonts = _fonts_dir()
        if fonts:
            ass_filter += f":fontsdir={fonts}"
        vf.append(ass_filter)

    cmd = [
        "ffmpeg", "-y",
        "-i", project.video_path,
        "-i", str(audio_path),
        "-progress", "pipe:1", "-nostats", "-loglevel", "error",
        "-vf", ",".join(vf),
        "-map", "0:v:0", "-map", "1:a:0",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "160k",
        "-shortest",
        str(out_path),
    ]

    set_job(db, job, 25, f"Rendering {resolution} with FFmpeg")
    tail: deque = deque(maxlen=40)
    proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, bufsize=1)
    assert proc.stdout is not None
    for line in proc.stdout:
        tail.append(line.rstrip())
        if line.startswith("out_time_ms=") or line.startswith("out_time_us="):
            try:
                value = int(line.strip().split("=", 1)[1])
                seconds = value / 1_000_000 if value > 10_000_000 else value / 1000
                pct = 25 + (seconds / duration) * 70 if duration else 25
                set_job(db, job, pct, f"Rendering {resolution} with FFmpeg")
            except ValueError:
                pass
    proc.wait()
    if proc.returncode != 0:
        raise RuntimeError("FFmpeg failed: " + " | ".join(list(tail)[-6:]))

    result = {
        "video_url": f"/media/projects/{project.id}/{out_path.name}",
        "srt_url": f"/media/projects/{project.id}/{srt_path.name}",
        "audio_url": f"/media/projects/{project.id}/{audio_path.name}",
        "resolution": resolution,
        "clips_used": clips_used,
        "segments": len(segments),
    }
    project.result_json = json.dumps(result, ensure_ascii=False)
    db.commit()
    return result
