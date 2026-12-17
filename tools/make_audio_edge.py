#!/usr/bin/env python3
"""Generate approved Edge TTS audioguides from the F (spoken) guide texts.

Usage:
    python3 tools/make_audio_edge.py --status
    python3 tools/make_audio_edge.py --voice f <id> [<id> ...]
    python3 tools/make_audio_edge.py --voice m --force <id>

The script reads tools/guides-text/<id>.txt (F version: numbers as words),
uses Edge TTS voices and the approved rate/pitch/volume, stores the M4A in
assets/audio/<id>.m4a and updates tools/audio.json.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WORKSPACE = ROOT.parent.parent
TOOLS = ROOT / "tools"
TEXT_DIR = TOOLS / "guides-text"
AUDIO_DIR = ROOT / "assets" / "audio"
MANIFEST = TOOLS / "audio.json"
VOICE_SAMPLES = WORKSPACE / ".tools" / "art-voice-samples"

VOICES = {
    "f": "ru-RU-SvetlanaNeural",
    "m": "ru-RU-DmitryNeural",
}


def load_json(path: Path, default):
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else default


def duration(path: Path) -> float:
    info = subprocess.run(
        ["afinfo", str(path)], check=True, capture_output=True, text=True
    ).stdout
    match = re.search(r"estimated duration:\s*([\d.]+)", info)
    return round(float(match.group(1)), 2) if match else 0.0


def status() -> None:
    guides = load_json(TOOLS / "guides.json", {})
    audio = load_json(MANIFEST, {})
    audio_files = {p.stem for p in AUDIO_DIR.glob("*.m4a")}
    missing_f = sorted(set(guides) - {p.stem for p in TEXT_DIR.glob("*.txt")})
    missing_audio = sorted(
        pid for pid in guides if pid not in audio or pid not in audio_files
    )
    print(f"guides: {len(guides)}")
    print(f"audio in manifest: {len(audio)}")
    print(f"audio files: {len(audio_files)}")
    print(f"guides without F text: {len(missing_f)}")
    if missing_f:
        print("  " + " ".join(missing_f))
    print(f"guides without audio: {len(missing_audio)}")
    if missing_audio:
        print("  " + " ".join(missing_audio))


def synth_mp3(pid: str, voice_code: str) -> Path:
    text_path = TEXT_DIR / f"{pid}.txt"
    if not text_path.exists():
        raise SystemExit(f"Missing F text: {text_path}")
    VOICE_SAMPLES.mkdir(parents=True, exist_ok=True)
    mp3 = VOICE_SAMPLES / f"{pid}.mp3"
    env = os.environ.copy()
    vendor = WORKSPACE / ".tmp" / "tts-deps"
    if vendor.exists():
        env["PYTHONPATH"] = str(vendor) + (
            os.pathsep + env["PYTHONPATH"] if env.get("PYTHONPATH") else ""
        )
    last = None
    for attempt in range(1, 6):
        try:
            proc = subprocess.run(
                [
                    sys.executable, "-m", "edge_tts",
                    "-f", str(text_path),
                    "-v", VOICES[voice_code],
                    "--rate=-8%", "--pitch=-8Hz", "--volume=+0%",
                    "--write-media", str(mp3), "--no-progress",
                ],
                env=env, capture_output=True, text=True, timeout=240,
            )
        except subprocess.TimeoutExpired as exc:
            last = exc
            print(f"  retry {attempt}/5 for {pid}: timeout", flush=True)
            time.sleep(5)
            continue
        if proc.returncode == 0 and mp3.exists() and mp3.stat().st_size > 1000:
            return mp3
        last = proc
        print(f"  retry {attempt}/5 for {pid}: {proc.stderr[-300:]}", flush=True)
        time.sleep(5)
    detail = ""
    if isinstance(last, subprocess.CompletedProcess):
        detail = last.stderr[-600:]
    elif last is not None:
        detail = str(last)
    raise SystemExit(f"Edge TTS failed for {pid}: {detail}")


def convert(mp3: Path, m4a: Path) -> None:
    m4a.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp) / f"{m4a.stem}.wav"
        subprocess.run(
            ["afconvert", "-f", "WAVE", "-d", "LEI16@44100", "-c", "1", str(mp3), str(wav)],
            check=True, capture_output=True,
        )
        subprocess.run(
            ["afconvert", "-f", "m4af", "-d", "aac", "-b", "96000", str(wav), str(m4a)],
            check=True, capture_output=True,
        )


def generate(ids: list[str], voice_code: str, force: bool) -> None:
    guides = load_json(TOOLS / "guides.json", {})
    manifest = load_json(MANIFEST, {})
    unknown = [pid for pid in ids if pid not in guides]
    if unknown:
        raise SystemExit("Unknown guide ids: " + ", ".join(unknown))
    backup_dir = WORKSPACE / ".tools" / "audio-backups" / time.strftime("%Y%m%d-%H%M%S")
    for pid in ids:
        text_path = TEXT_DIR / f"{pid}.txt"
        if not text_path.exists():
            raise SystemExit(f"Missing F text: {text_path}")
        m4a = AUDIO_DIR / f"{pid}.m4a"
        if m4a.exists() and not force:
            print(f"skip {pid}: audio exists (use --force to regenerate)")
            continue
        if m4a.exists() and force:
            backup_dir.mkdir(parents=True, exist_ok=True)
            shutil.copy2(m4a, backup_dir / f"{pid}.m4a")
        mp3 = synth_mp3(pid, voice_code)
        convert(mp3, m4a)
        dur = duration(m4a)
        manifest[pid] = {"dur": dur, "bytes": m4a.stat().st_size}
        print(f"ok {pid:34} {dur:6.2f}s {m4a.stat().st_size // 1024:5} KB")
    MANIFEST.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=1, sort_keys=True)
    )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--status", action="store_true", help="show text/audio coverage")
    parser.add_argument("--voice", choices=sorted(VOICES), help="f or m")
    parser.add_argument("--force", action="store_true", help="regenerate existing audio")
    parser.add_argument("ids", nargs="*", help="painting ids")
    args = parser.parse_args()
    if args.status:
        status()
        return
    if not args.ids:
        parser.error("specify painting ids, or use --status")
    if not args.voice:
        parser.error("specify --voice f or --voice m")
    generate(args.ids, args.voice, args.force)


if __name__ == "__main__":
    main()
