"""Subtitle translation to Khmer with pluggable providers.

Providers: openai (default), google (Cloud Translation v2), libre (self-hosted).
Switch with TRANSLATION_PROVIDER env var - keys stay on the server.
"""
import html
import json

import httpx

from app.config import settings
from app.models import Project
from app.progress import set_job

BATCH_SIZE = 20


def translate_project(project: Project, job, db) -> dict:
    segments = list(project.segments)
    if not segments:
        raise RuntimeError("No transcript found. Run transcription first.")
    texts = [s.source_text or "" for s in segments]

    provider = settings.translation_provider.lower()
    set_job(db, job, 3, f"Translating with provider '{provider}'")

    if provider == "openai":
        out = _translate_openai(texts, job, db)
    elif provider == "google":
        out = _translate_google(texts)
    elif provider == "libre":
        out = _translate_libre(texts, job, db)
    else:
        raise RuntimeError(f"Unknown TRANSLATION_PROVIDER '{provider}'. Use openai, google or libre.")

    n = len(segments)
    for i, seg in enumerate(segments):
        seg.translated_text = out[i] or seg.source_text
        if (i + 1) % 25 == 0 or i + 1 == n:
            db.commit()
            set_job(db, job, 95 * (i + 1) / n, f"Saved {i + 1}/{n} translated segments")

    return {"provider": provider, "target_lang": project.target_lang, "segments": n}


# ------------------------------------------------------------------ OpenAI
_OPENAI_SYSTEM = (
    "You are a professional subtitle translator. Translate each numbered line "
    "into natural, concise Khmer (ភាសាខ្មែរ) suitable for video subtitles. "
    "Keep proper nouns reasonable. Return ONLY a JSON object of the form "
    '{"translations": [{"i": <same index>, "text": "<khmer translation>"}]} '
    "and include every input index unchanged."
)


def _openai_chat(messages: list[dict], json_mode: bool = False) -> str:
    if not settings.openai_api_key:
        raise RuntimeError("OPENAI_API_KEY is not configured on the server.")
    payload: dict = {
        "model": settings.llm_model,
        "temperature": 0.2,
        "messages": messages,
    }
    if json_mode:
        payload["response_format"] = {"type": "json_object"}
    r = httpx.post(
        f"{settings.openai_base_url}/chat/completions",
        json=payload,
        headers={"Authorization": f"Bearer {settings.openai_api_key}"},
        timeout=180,
    )
    if r.status_code >= 400:
        raise RuntimeError(f"OpenAI API error {r.status_code}: {r.text[:300]}")
    return r.json()["choices"][0]["message"]["content"]


def _translate_openai(texts: list[str], job, db) -> list[str]:
    out: list[str] = [""] * len(texts)
    total = len(texts)
    batches = list(range(0, total, BATCH_SIZE))
    for b, start in enumerate(batches):
        chunk = [{"i": start + j, "text": t} for j, t in enumerate(texts[start:start + BATCH_SIZE])]
        content = _openai_chat(
            [
                {"role": "system", "content": _OPENAI_SYSTEM},
                {"role": "user", "content": json.dumps({"lines": chunk}, ensure_ascii=False)},
            ],
            json_mode=True,
        )
        try:
            data = json.loads(content)
            for item in data.get("translations", []):
                idx = int(item.get("i", -1))
                if 0 <= idx < total:
                    out[idx] = str(item.get("text", "")).strip()
        except json.JSONDecodeError:
            # Extremely defensive: fall back to raw content for the whole batch
            for j in range(start, min(start + BATCH_SIZE, total)):
                out[j] = texts[j]
        set_job(db, job, 5 + 90 * (b + 1) / len(batches), f"Translated batch {b + 1}/{len(batches)}")
    return [out[i] or texts[i] for i in range(total)]


# ------------------------------------------------------------------ Google
def _translate_google(texts: list[str]) -> list[str]:
    if not settings.google_translate_api_key:
        raise RuntimeError("GOOGLE_TRANSLATE_API_KEY is not configured on the server.")
    out: list[str] = []
    for start in range(0, len(texts), 100):
        chunk = texts[start:start + 100]
        r = httpx.post(
            "https://translation.googleapis.com/language/translate/v2",
            params={"key": settings.google_translate_api_key},
            json={"q": chunk, "source": "auto", "target": "km", "format": "text"},
            timeout=120,
        )
        if r.status_code >= 400:
            raise RuntimeError(f"Google Translate error {r.status_code}: {r.text[:300]}")
        for t in r.json()["data"]["translations"]:
            out.append(html.unescape(t["translatedText"]).strip())
    return out


# ------------------------------------------------------------------ LibreTranslate
def _translate_libre(texts: list[str], job, db) -> list[str]:
    if not settings.libretranslate_url:
        raise RuntimeError("LIBRETRANSLATE_URL is not configured on the server.")
    out: list[str] = []
    n = len(texts)
    for i, text in enumerate(texts):
        try:
            r = httpx.post(
                f"{settings.libretranslate_url.rstrip('/')}/translate",
                json={"q": text, "source": "auto", "target": "km", "format": "text",
                      "api_key": settings.libretranslate_api_key or ""},
                timeout=60,
            )
            r.raise_for_status()
            out.append(r.json()["translatedText"].strip())
        except Exception:
            out.append(text)  # graceful fallback keeps the pipeline moving
        if (i + 1) % 10 == 0 or i + 1 == n:
            set_job(db, job, 5 + 90 * (i + 1) / n, f"Translated {i + 1}/{n} lines")
    return out
