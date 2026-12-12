#!/usr/bin/env python3
"""Fetch public-domain painting images from Wikimedia and build WebP derivatives.

Usage: python3 tools/fetch_images.py [--only id1,id2] [--force]
Writes assets/img/full/<id>.webp, assets/img/thumb/<id>.webp and tools/images.json
"""
from __future__ import annotations

import argparse
import base64
import concurrent.futures as cf
import io
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image, ImageStat

ROOT = Path(__file__).resolve().parent.parent
TOOLS = ROOT / "tools"
FULL = ROOT / "assets" / "img" / "full"
THUMB = ROOT / "assets" / "img" / "thumb"
INTRO = ROOT / "assets" / "img" / "intro"
UA = "ToniQArtGallery/0.1 (https://toniqstudio.ru; minkov.work@gmail.com)"
COMMONS_API = "https://commons.wikimedia.org/w/api.php"
WIKI = {"en": "https://en.wikipedia.org", "ru": "https://ru.wikipedia.org"}
FULL_MAX = 1800
THUMB_MAX = 480
INTRO_MAX = 640

FILE_RE = re.compile(r"/commons/(?:thumb/)?[0-9a-f]/[0-9a-f]{2}/([^/]+)")


def get(url: str, tries: int = 4) -> bytes:
    last = None
    for attempt in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "image/*,*/*"})
            with urllib.request.urlopen(req, timeout=60) as resp:
                if resp.status != 200:
                    raise RuntimeError(f"HTTP {resp.status}")
                return resp.read()
        except Exception as exc:  # noqa: BLE001
            last = exc
            time.sleep(1.5 * (attempt + 1))
    raise RuntimeError(f"GET failed {url}: {last}")


def get_json(url: str) -> dict:
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=45) as resp:
        return json.loads(resp.read().decode("utf-8"))


def wiki_image(lang: str, title: str) -> str | None:
    url = f"{WIKI[lang]}/api/rest_v1/page/summary/{urllib.parse.quote(title.replace(' ', '_'))}"
    try:
        data = get_json(url)
    except Exception:  # noqa: BLE001
        return None
    src = (data.get("originalimage") or {}).get("source")
    return src.split("?")[0] if src else None


def commons_search(query: str) -> str | None:
    params = {
        "action": "query",
        "format": "json",
        "generator": "search",
        "gsrsearch": f"{query} filetype:bitmap",
        "gsrnamespace": "6",
        "gsrlimit": "8",
        "prop": "imageinfo",
        "iiprop": "url|size|mime",
        "iiurlwidth": "1800",
    }
    try:
        data = get_json(COMMONS_API + "?" + urllib.parse.urlencode(params))
    except Exception:  # noqa: BLE001
        return None
    pages = list((data.get("query") or {}).get("pages", {}).values())
    pages.sort(key=lambda p: p.get("index", 99))
    best = None
    for page in pages:
        info = (page.get("imageinfo") or [{}])[0]
        mime = info.get("mime", "")
        w, h = info.get("width", 0), info.get("height", 0)
        if mime not in ("image/jpeg", "image/png") or w < 900 or h < 600:
            continue
        ratio = w / h
        if not (0.35 <= ratio <= 3.2):
            continue
        return info.get("thumburl") or info.get("url")
    return best


def resolve(entry: dict) -> str | None:
    if entry.get("file"):
        return ("https://commons.wikimedia.org/wiki/Special:FilePath/"
                + urllib.parse.quote(entry["file"]) + f"?width={FULL_MAX}")
    src = None
    if entry.get("wiki_en"):
        src = wiki_image("en", entry["wiki_en"])
    if not src and entry.get("wiki_ru"):
        src = wiki_image("ru", entry["wiki_ru"])
    if not src and entry.get("query"):
        src = commons_search(entry["query"])
    if not src:
        return None
    src = src.split("?")[0]
    # Normalise to a Commons thumbnail we control the size of.
    name = None
    m = FILE_RE.search(src)
    if m:
        name = urllib.parse.unquote(m.group(1))
    if name and "upload.wikimedia.org/wikipedia/commons" in src:
        return "https://commons.wikimedia.org/wiki/Special:FilePath/" + urllib.parse.quote(name) + f"?width={FULL_MAX}"
    return src


def derive(img_bytes: bytes, out_full: Path, out_thumb: Path, full_max=FULL_MAX, thumb_max=THUMB_MAX):
    img = Image.open(io.BytesIO(img_bytes))
    img.load()
    if img.mode in ("RGBA", "LA", "P"):
        bg = Image.new("RGB", img.size, (12, 11, 10))
        converted = img.convert("RGBA")
        bg.paste(converted, mask=converted.split()[-1])
        img = bg
    else:
        img = img.convert("RGB")

    full = img.copy()
    full.thumbnail((full_max, full_max), Image.LANCZOS)
    full.save(out_full, "WEBP", quality=82, method=6)

    thumb = img.copy()
    thumb.thumbnail((thumb_max, thumb_max), Image.LANCZOS)
    thumb.save(out_thumb, "WEBP", quality=80, method=6)

    stat = ImageStat.Stat(full.resize((24, 24)))
    color = "#%02x%02x%02x" % tuple(int(c) for c in stat.mean)

    lqip = full.copy()
    lqip.thumbnail((28, 28), Image.LANCZOS)
    buf = io.BytesIO()
    lqip.save(buf, "WEBP", quality=45)
    lqip_uri = "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode()

    return {
        "w": full.width,
        "h": full.height,
        "color": color,
        "lqip": lqip_uri,
    }


def process(entry: dict, force: bool = False) -> dict:
    pid = entry["id"]
    full_path = FULL / f"{pid}.webp"
    thumb_path = THUMB / f"{pid}.webp"
    if full_path.exists() and thumb_path.exists() and not force:
        img = Image.open(full_path)
        return {"id": pid, "skipped": True, "w": img.width, "h": img.height}
    src = resolve(entry)
    if not src:
        raise RuntimeError("no image source")
    data = get(src)
    info = derive(data, full_path, thumb_path)
    (TOOLS / "sources.json").open("a").write(json.dumps({"id": pid, "source": src}, ensure_ascii=False) + "\n")
    print(f"  ✓ {pid:26} {info['w']}x{info['h']} {len(data)//1024:5} KB → {full_path.stat().st_size//1024:4} KB", flush=True)
    return {"id": pid, "source": src, **info}


def process_intro(entry: dict, force: bool = False) -> dict:
    pid = entry["id"]
    out = INTRO / f"{pid}.webp"
    if out.exists() and not force:
        return {"id": pid, "skipped": True}
    src = resolve(entry)
    if not src:
        raise RuntimeError("no image source")
    data = get(src)
    img = Image.open(io.BytesIO(data)).convert("RGB")
    img.thumbnail((INTRO_MAX, INTRO_MAX), Image.LANCZOS)
    img.save(out, "WEBP", quality=80, method=6)
    print(f"  ✓ intro {pid:20} {img.width}x{img.height}", flush=True)
    return {"id": pid, "source": src}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default="")
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()

    for d in (FULL, THUMB, INTRO):
        d.mkdir(parents=True, exist_ok=True)
    (TOOLS / "sources.json").write_text("")

    paintings = json.loads((TOOLS / "paintings.json").read_text())
    intro = json.loads((TOOLS / "intro.json").read_text())
    if args.only:
        wanted = set(args.only.split(","))
        paintings = [p for p in paintings if p["id"] in wanted]
        intro = [p for p in intro if p["id"] in wanted]

    results, failures = {}, []
    with cf.ThreadPoolExecutor(max_workers=5) as pool:
        futures = {pool.submit(process, p, args.force): p for p in paintings}
        futures.update({pool.submit(process_intro, p, args.force): p for p in intro})
        for fut in cf.as_completed(futures):
            entry = futures[fut]
            try:
                results[entry["id"]] = fut.result()
            except Exception as exc:  # noqa: BLE001
                failures.append((entry["id"], str(exc)))
                print(f"  ✗ {entry['id']}: {exc}", flush=True)

    manifest_path = TOOLS / "images.json"
    manifest = json.loads(manifest_path.read_text()) if manifest_path.exists() else {}
    for pid, info in results.items():
        if not info.get("skipped"):
            manifest[pid] = info
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=1, sort_keys=True))
    print(f"\nDone: {len(results)} ok, {len(failures)} failed, {len(manifest)} in manifest")
    for pid, err in failures:
        print(f"  FAILED {pid}: {err}")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
