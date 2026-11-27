# REST API Reference

Base URL: `http://<host>:8000` (configurable). All request/response bodies are JSON unless noted. Authentication uses `Authorization: Bearer <token>`.

Interactive docs: `/docs` (Swagger UI) and `/redoc` when the server runs.

## Job lifecycle

```
POST .../jobs  ->  202 {job: queued}
                    |  poll every ~1.5s
                    v
GET /jobs/{id} ->  queued -> running (progress 0-100, stage text) -> succeeded | failed
                    result JSON filled on success
```

Only **one active job per project** (409 otherwise). Job kinds:
`transcribe`, `translate`, `tts`, `render`, `story`.

## System

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/health` | no | `{status, app, version, ffmpeg, khmer_font}` - used by "Test Connection" |
| GET | `/config` | no | provider NAMES + limits (never keys): `{tts_provider, translation_provider, llm_provider, whisper_model, max_upload_mb}` |
| GET | `/voices?lang=km` | no | voice list with `preview_url` samples |

## Auth

| Method | Path | Description |
| --- | --- | --- |
| POST | `/auth/register` | `{email, password}` -> `{access_token, token_type, user}` (201) |
| POST | `/auth/login` | `{email, password}` -> `{access_token, token_type, user}` |
| GET | `/auth/me` | current user |

Password minimum 6 characters. Tokens expire after `ACCESS_TOKEN_EXPIRE_MINUTES` (default 7 days).

## Projects

| Method | Path | Description |
| --- | --- | --- |
| POST | `/projects` | multipart `file` (mp4/mov/mkv/webm/avi/m4v) + `title` -> Project (201). Streams to disk with a size cap. |
| GET | `/projects` | list newest first |
| GET | `/projects/{id}` | full project incl. `segments[]` |
| PATCH | `/projects/{id}` | `{title?, voice_id?, speech_rate?, target_lang?}` |
| DELETE | `/projects/{id}` | removes project, jobs, stories, media dir (204) |
| GET | `/projects/{id}/export/srt` | SRT file (translated text, falls back to source) |

Project object:

```json
{
  "id": 1, "title": "My video", "status": "translated",
  "source_lang": "en", "target_lang": "km",
  "duration": 34.2, "video_url": "/media/projects/1/source.mp4",
  "voice_id": "km-KH-Standard-A", "speech_rate": 1.0,
  "result": null, "segment_count": 12,
  "segments": [{"id": 5, "index": 0, "start": 0.4, "end": 3.1,
                "source_text": "Welcome back", "translated_text": "សូមស្វាគមន៍មកវិញ"}]
}
```

Status flow: `uploaded -> transcribing -> transcribed -> translating -> translated -> dubbing -> dubbed -> rendering -> rendered` (or `failed`).

## Segments

| Method | Path | Description |
| --- | --- | --- |
| PATCH | `/projects/{id}/segments/{sid}` | `{translated_text: "សូមស្វាគមន៍"}` (null clears) -> Segment |

## Jobs

| Method | Path | Description |
| --- | --- | --- |
| POST | `/projects/{id}/jobs` | `{kind, options}` -> 202 Job |
| GET | `/jobs/{id}` | Job with `progress`, `stage`, `error`, `result` |

Options per kind:

| kind | options |
| --- | --- |
| `transcribe` | - (language auto-detected) |
| `translate` | - (provider from server env) |
| `tts` | `voice_id` (required unless set on project), `speech_rate` 0.5-2.0 |
| `render` | `resolution: "720p"|"1080p"`, `burn_subtitles: bool`, `keep_original_audio: bool` |

Result payloads:

- transcribe: `{language, language_probability, segments}`
- translate: `{provider, target_lang, segments}`
- tts: `{provider, fallback, voice_id, speech_rate, segments}`
- render: `{video_url, srt_url, audio_url, resolution, clips_used, segments}`
- story: `{summary, provider}`

## Story Summarizer

| Method | Path | Description |
| --- | --- | --- |
| POST | `/story/summarize?project_id=1` | summarize an existing project (202 Job) |
| POST | `/story/summarize` | multipart `video` field: upload + summarize in one call (202 Job) |

The job transcribes first when needed, then writes the recap (LLM or extractive fallback) and stores a `Story` row.

## Media

`GET /media/...` serves uploaded sources, TTS previews, dubbed audio, rendered MP4s and subtitle files. Paths in API responses are relative (`/media/projects/1/dubbed_720p.mp4`) - resolve them against the API base URL.

## Example session (curl)

```bash
TOKEN=$(curl -s localhost:8000/auth/register -H 'Content-Type: application/json' \
  -d '{"email":"demo@kiksma.app","password":"secret6"}' | python3 -c 'import sys,json;print(json.load(sys.stdin)["access_token"])')

PID=$(curl -s localhost:8000/projects -H "Authorization: Bearer $TOKEN" \
  -F file=@clip.mp4 -F title='Demo' | python3 -c 'import sys,json;print(json.load(sys.stdin)["id"])')

JOB=$(curl -s localhost:8000/projects/$PID/jobs -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"kind":"transcribe"}' | python3 -c 'import sys,json;print(json.load(sys.stdin)["id"])')

curl -s localhost:8000/jobs/$JOB -H "Authorization: Bearer $TOKEN"
```

## Error format

All errors return `{"detail": "<human readable message>"}` with proper status codes
(400 validation, 401 auth, 404 not found/ownership, 409 job conflict, 413 too large, 500 job failure detail in `job.error`).
