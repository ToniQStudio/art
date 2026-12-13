#!/usr/bin/env python3
"""Проверить, какие картины без аудио есть в каталоге izi.TRAVEL.

Ключ читается из IZI_API_KEY или из .tmp/izi-key.
Скрипт не скачивает аудио и ничего не меняет на сайте: он только
сопоставляет названия и складывает кандидатов в tools/izi-matches.json.
"""
from __future__ import annotations

import argparse
import difflib
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WORKSPACE = ROOT.parent.parent
API = "https://api.izi.travel/mtg/objects/search"


def get_key() -> str:
    key = os.environ.get("IZI_API_KEY", "").strip()
    if key:
        return key
    for path in (WORKSPACE / ".tmp" / "izi-key", ROOT / ".tmp" / "izi-key"):
        if path.exists():
            value = path.read_text().strip()
            if value:
                return value
    raise SystemExit("Нет ключа: задай IZI_API_KEY или положи его в .tmp/izi-key")


def norm(text: str) -> str:
    text = text.lower().replace("ё", "е")
    text = re.sub(r"[^a-zа-я0-9]+", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def search(title: str, artist: str, key: str) -> list[dict]:
    params = {
        "languages": "ru",
        "query": f"{title} {artist}",
        "type": "exhibit",
        "version": "1.8",
        "limit": "10",
    }
    url = API + "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={
        "X-IZI-API-KEY": key,
        "Accept": "application/izi-api-v1.8+json",
        "User-Agent": "art-gallery-izi-audit/1.0",
    })
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=30) as response:
                data = json.loads(response.read().decode("utf-8"))
            if isinstance(data, dict):
                data = data.get("data") or data.get("objects") or []
            return data if isinstance(data, list) else []
        except Exception as exc:
            if attempt == 2:
                print(f"  ! {exc}", file=sys.stderr)
                return []
            time.sleep(2 + attempt * 3)
    return []


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--limit", type=int, default=0, help="Проверить только первые N картин")
    parser.add_argument("--out", default="tools/izi-matches.json")
    args = parser.parse_args()

    key = get_key()
    artists = {a["id"]: a for a in json.loads((ROOT / "tools/artists.json").read_text())}
    paintings = json.loads((ROOT / "tools/paintings.json").read_text())
    audio = json.loads((ROOT / "tools/audio.json").read_text())
    missing = [p for p in paintings if p["id"] not in audio]
    if args.limit:
        missing = missing[:args.limit]

    results = []
    for index, painting in enumerate(missing, 1):
        artist = artists[painting["artist"]]
        print(f"[{index}/{len(missing)}] {painting['title']} — {artist['name']}", flush=True)
        objects = search(painting["title"], artist["name"], key)
        best = {"score": 0.0, "title": "", "uuid": "", "type": ""}
        for obj in objects:
            for content in obj.get("content") or []:
                candidate = content.get("title") or ""
                score = difflib.SequenceMatcher(None, norm(painting["title"]), norm(candidate)).ratio()
                if score > best["score"]:
                    best = {
                        "score": round(score, 3),
                        "title": candidate,
                        "uuid": obj.get("uuid", ""),
                        "type": obj.get("type", ""),
                    }
        if best["score"] >= 0.88:
            status = "match"
        elif best["score"] >= 0.70:
            status = "review"
        else:
            status = "none"
        results.append({
            "id": painting["id"],
            "title": painting["title"],
            "artist": artist["name"],
            "year": painting["year"],
            "status": status,
            "best": best,
            "candidates_count": len(objects),
        })

    (ROOT / args.out).write_text(json.dumps(results, ensure_ascii=False, indent=2))
    counts = {s: sum(1 for r in results if r["status"] == s) for s in ("match", "review", "none")}
    print(f"Готово: {len(results)} проверено; {counts}")


if __name__ == "__main__":
    main()
