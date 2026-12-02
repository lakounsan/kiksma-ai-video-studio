#!/usr/bin/env python3
"""Restore assets that cannot travel through text-only deployment paths.

* Noto Sans Khmer font -- downloaded from the official notofonts release and
  verified against a pinned SHA-256. If the download is unavailable the
  script falls back to legacy ``.b64`` part slices when present, and finally
  prints a warning (the backend also works with system-installed Noto Khmer
  fonts, see docs/INSTALL.md).
* Expo app icons and the npm lockfile -- reassembled from byte-exact
  ``.partNN`` slices shipped in this repository (REST-API-based pushes
  cannot carry binary blobs).

Run once after cloning (idempotent, SHA-256 verified):

    python scripts/restore_assets.py
"""
from __future__ import annotations

import argparse
import base64
import glob
import hashlib
import sys
import urllib.request
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]

FONT_URL = (
    "https://raw.githubusercontent.com/notofonts/notofonts.github.io/"
    "main/fonts/NotoSansKhmer/hinted/ttf/NotoSansKhmer-Regular.ttf"
)
FONT_SHA256 = "e66675f2082788f0511a714bef5a1748928294b38c8e286a96ea73a864b5e605"

# target -> (sha256, kind)   kind: "b64" = concat parts, base64-decode
#                            kind: "raw" = concat parts as-is
ASSETS = {
    "mobile/assets/adaptive-icon.png": (
        "3127a4451c70fa1455f82c4d56581135a54c6a0133b22255ce27cff6d08bdf40",
        "b64",
    ),
    "mobile/assets/favicon.png": (
        "22de1ffd15ab42568eccb304930a53ad5aaf5101be21ba92e4a1c8c1ed17fd0c",
        "b64",
    ),
    "mobile/assets/icon.png": (
        "3127a4451c70fa1455f82c4d56581135a54c6a0133b22255ce27cff6d08bdf40",
        "b64",
    ),
    "mobile/assets/splash-icon.png": (
        "7f81009fe6120c719315c89e32067c0d5f26c40189b8b0ee779d0fda0c8a586a",
        "b64",
    ),
    "mobile/package-lock.json": (
        "fcd0ec0645be96d409a2373e5fd0492a4e7df11bad03393a0d692be2356157e2",
        "raw",
    ),
}


def _concat(prefix: str) -> bytes:
    parts = sorted(glob.glob(str(REPO_ROOT / (prefix + ".part*"))))
    if not parts:
        raise FileNotFoundError(f"no parts found for {prefix}")
    return b"".join(Path(p).read_bytes() for p in parts)


def restore_parts(target: str, sha256: str, kind: str, force: bool) -> str:
    target_path = REPO_ROOT / target
    if target_path.exists() and not force:
        current = hashlib.sha256(target_path.read_bytes()).hexdigest()
        if current == sha256:
            return f"ok (already restored)  {target}"

    data = _concat(target + (".b64" if kind == "b64" else ""))
    if kind == "b64":
        data = base64.b64decode(data)
    actual = hashlib.sha256(data).hexdigest()
    if actual != sha256:
        return f"CHECKSUM MISMATCH  {target}: expected {sha256}, got {actual}"

    target_path.parent.mkdir(parents=True, exist_ok=True)
    target_path.write_bytes(data)
    return f"restored {len(data):>7} B  {target}"


def restore_font(target: str, force: bool) -> str:
    target_path = REPO_ROOT / target
    if target_path.exists() and not force:
        current = hashlib.sha256(target_path.read_bytes()).hexdigest()
        if current == FONT_SHA256:
            return f"ok (already restored)  {target}"

    # 1) official notofonts release, pinned by SHA-256
    try:
        with urllib.request.urlopen(FONT_URL, timeout=60) as resp:
            data = resp.read()
        if hashlib.sha256(data).hexdigest() == FONT_SHA256:
            target_path.parent.mkdir(parents=True, exist_ok=True)
            target_path.write_bytes(data)
            return f"downloaded {len(data):>7} B  {target}"
        return f"WARNING  {target}: download SHA mismatch - install fonts-noto-core instead"
    except Exception:  # noqa: BLE001 - offline is not fatal
        pass  # fall through to legacy parts

    # 2) legacy base64 part slices, when present
    try:
        data = base64.b64decode(_concat(target + ".b64"))
        if hashlib.sha256(data).hexdigest() == FONT_SHA256:
            target_path.parent.mkdir(parents=True, exist_ok=True)
            target_path.write_bytes(data)
            return f"restored {len(data):>7} B  {target}"
    except FileNotFoundError:
        pass
    return (
        f"WARNING  {target}: could not download ({FONT_URL}) and no .b64 "
        f"parts found - install system Noto Khmer fonts instead "
        f"(apt install fonts-noto-core); subtitle burning will use them"
    )


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--force", action="store_true", help="rewrite existing files")
    args = parser.parse_args()

    failures = 0
    font_line = restore_font("backend/fonts/NotoSansKhmer-Regular.ttf", args.force)
    print(font_line)
    if font_line.startswith("CHECKSUM"):
        failures += 1

    for target, (sha256, kind) in ASSETS.items():
        line = restore_parts(target, sha256, kind, args.force)
        if line.startswith(("MISSING", "CHECKSUM")):
            failures += 1
        print(line)

    if failures:
        print(f"\n{failures} asset(s) failed", file=sys.stderr)
        return 1
    print("\nAll assets are in place.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
