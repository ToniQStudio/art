#!/usr/bin/env python3
"""Generate audio guides with the macOS Russian voice and convert them to AAC."""
from __future__ import annotations

import json
import re
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TOOLS = ROOT / "tools"
OUT = ROOT / "assets" / "audio"
VOICE = "Milena"
RATE = 168
MANIFEST = TOOLS / "audio.json"


def synth(text: str, aiff: Path) -> None:
    subprocess.run(
        ["say", "-v", VOICE, "-r", str(RATE), "-o", str(aiff), text],
        check=True,
        capture_output=True,
    )


def convert(aiff: Path, m4a: Path) -> None:
    subprocess.run(
        ["afconvert", "-f", "m4af", "-d", "aac", "-b", "64000", str(aiff), str(m4a)],
        check=True,
        capture_output=True,
    )


def duration(path: Path) -> float:
    info = subprocess.run(["afinfo", str(path)], check=True, capture_output=True, text=True).stdout
    match = re.search(r"estimated duration:\s*([\d.]+)", info)
    return round(float(match.group(1)), 2) if match else 0.0


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    guides = json.loads((TOOLS / "guides.json").read_text())
    manifest = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {}
    todo = [pid for pid in guides if not (OUT / f"{pid}.m4a").exists()]
    print(f"{len(todo)} of {len(guides)} guides to synthesise")
    with tempfile.TemporaryDirectory() as tmp:
        for i, pid in enumerate(todo, 1):
            text = guides[pid].strip()
            aiff = Path(tmp) / f"{pid}.aiff"
            m4a = OUT / f"{pid}.m4a"
            synth(text, aiff)
            convert(aiff, m4a)
            dur = duration(m4a)
            manifest[pid] = {"dur": dur, "bytes": m4a.stat().st_size}
            print(f"  {i:2}/{len(todo)} {pid:26} {dur:5.1f}s {m4a.stat().st_size // 1024:4} KB", flush=True)
            aiff.unlink(missing_ok=True)
    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=1, sort_keys=True))
    total = sum(v["bytes"] for v in manifest.values())
    print(f"Total {len(manifest)} guides, {total / 1024 / 1024:.1f} MB")


if __name__ == "__main__":
    main()
