#!/usr/bin/env python3
"""Merge content and generated media into assets/js/data.js."""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TOOLS = ROOT / "tools"
OUT = ROOT / "assets" / "js" / "data.js"
MEDIA_VERSION = "20261225b"
AUDIO_VERSION = "20261221a"
GUIDE_VERSION = "20261226b"
MUSIC_VERSION = "20261221c"

# Hand-tuned "living painting" regions for signature works.
# x, y, w, h are percentages of the canvas; dx/dy are drift as a fraction of
# the canvas width/height; dur is seconds; delay staggers the loops.
SPECIFIC = {
    "giotto-kiss": [(30, 16, 42, 54, 0.005, -0.002, 18, 0), (36, 52, 34, 30, 0.003, 0.002, 23, 1.7)],
    "giotto-lament": [(16, 42, 48, 38, 0.004, -0.002, 19, 0), (30, 60, 45, 30, 0.003, 0.002, 25, 2.2)],
    "giotto-ognissanti": [(36, 10, 28, 28, 0.003, -0.002, 21, 0), (42, 30, 20, 22, 0.002, 0.001, 17, 1.4)],
    "rublev-trinity": [(34, 16, 34, 58, 0.004, -0.001, 24, 0), (40, 55, 22, 18, 0.003, 0.002, 19, 2.4)],
    "rublev-archangel": [(28, 10, 44, 42, 0.004, -0.002, 22, 0)],
    "rublev-paul": [(28, 8, 44, 38, 0.003, -0.002, 20, 0), (28, 60, 44, 28, 0.002, 0.001, 18, 1.2)],
    "leonardo-mona": [(27, 6, 46, 44, 0.005, -0.002, 20, 0), (16, 62, 66, 28, 0.004, 0.002, 24, 1.6)],
    "leonardo-ermine": [(30, 6, 42, 36, 0.004, -0.002, 21, 0), (18, 44, 38, 38, 0.003, 0.002, 18, 1.1)],
    "leonardo-vitruvian": [(14, 10, 72, 78, 0.003, 0.002, 26, 0)],
    "michelangelo-adam": [(36, 34, 30, 26, 0.005, -0.002, 19, 0), (18, 32, 22, 22, 0.003, 0.002, 23, 1.5)],
    "michelangelo-libyan": [(32, 8, 38, 32, 0.004, -0.002, 21, 0), (28, 64, 40, 26, 0.003, 0.002, 18, 1.8)],
    "michelangelo-fall": [(42, 8, 22, 80, 0.004, -0.002, 25, 0)],
    "botticelli-venus": [(38, 14, 26, 62, 0.005, -0.002, 22, 0), (40, 10, 22, 20, 0.003, 0.001, 17, 1.4)],
    "botticelli-primavera": [(42, 10, 22, 24, 0.004, -0.002, 23, 0), (8, 18, 32, 58, 0.003, 0.002, 19, 1.8)],
    "botticelli-mars": [(10, 26, 40, 34, 0.004, -0.002, 22, 0)],
    "rembrandt-nightwatch": [(28, 27, 44, 56, 0.005, -0.002, 24, 0), (38, 38, 18, 32, 0.003, 0.002, 18, 2.1)],
    "rembrandt-prodigal": [(28, 42, 44, 32, 0.004, -0.002, 21, 0)],
    "rembrandt-selfportrait": [(28, 8, 44, 42, 0.004, -0.002, 22, 0), (20, 52, 50, 32, 0.002, 0.001, 26, 1.3)],
    "vermeer-girl": [(28, 6, 44, 44, 0.004, -0.002, 20, 0), (56, 40, 14, 16, 0.003, 0.002, 16, 1.9)],
    "vermeer-milkmaid": [(32, 8, 30, 30, 0.003, -0.002, 22, 0), (42, 42, 34, 34, 0.004, 0.002, 18, 1.2)],
    "vermeer-delft": [(6, 6, 88, 34, 0.003, -0.001, 26, 0), (12, 52, 60, 30, 0.003, 0.002, 21, 1.5)],
    "turner-rain": [(42, 40, 28, 30, 0.004, -0.002, 19, 0), (6, 2, 88, 44, 0.003, 0.002, 24, 1.7)],
    "turner-temeraire": [(42, 32, 36, 34, 0.004, -0.002, 23, 0), (68, 16, 24, 24, 0.003, 0.002, 20, 1.1)],
    "turner-slave": [(50, 26, 34, 30, 0.004, -0.002, 22, 0), (24, 66, 48, 30, 0.003, 0.002, 19, 1.6)],
    "bryullov-pompeii": [(26, 26, 48, 50, 0.005, -0.002, 22, 0), (40, 52, 24, 26, 0.003, 0.002, 18, 1.4)],
    "bryullov-horsewoman": [(20, 20, 34, 34, 0.004, -0.002, 19, 0), (46, 14, 22, 24, 0.003, 0.002, 17, 1.2)],
    "bryullov-samoilova": [(16, 10, 42, 38, 0.004, -0.002, 21, 0), (26, 44, 32, 40, 0.003, 0.002, 24, 1.6)],
    "aivazovsky-ninth": [(16, 36, 50, 50, 0.006, -0.002, 20, 0), (54, 6, 28, 22, 0.003, 0.002, 24, 1.3)],
    "aivazovsky-blacksea": [(14, 40, 52, 42, 0.005, -0.002, 23, 0), (6, 2, 88, 30, 0.003, 0.002, 27, 1.7)],
    "aivazovsky-among": [(22, 26, 56, 50, 0.005, -0.002, 21, 0)],
    "repin-barge": [(16, 40, 64, 44, 0.005, -0.002, 23, 0), (30, 50, 18, 20, 0.003, 0.002, 18, 1.5)],
    "repin-ivan": [(32, 26, 40, 46, 0.004, -0.002, 20, 0)],
    "repin-expect": [(38, 26, 24, 58, 0.003, -0.002, 24, 0)],
    "shishkin-morning": [(32, 42, 38, 34, 0.004, -0.002, 20, 0), (4, 4, 92, 38, 0.003, 0.002, 26, 1.8)],
    "shishkin-rye": [(36, 36, 28, 58, 0.003, -0.002, 24, 0), (62, 10, 30, 46, 0.003, 0.002, 21, 1.4)],
    "shishkin-mast": [(6, 6, 88, 78, 0.003, -0.001, 27, 0)],
    "monet-impression": [(38, 26, 18, 18, 0.003, -0.002, 18, 0), (6, 52, 88, 40, 0.004, 0.002, 22, 1.3)],
    "monet-lilies": [(8, 8, 84, 84, 0.004, -0.002, 26, 0)],
    "monet-meules": [(38, 32, 34, 38, 0.004, -0.002, 22, 0), (4, 2, 92, 30, 0.003, 0.002, 25, 1.5)],
    "levitan-autumn": [(28, 42, 44, 42, 0.004, -0.002, 23, 0), (54, 14, 40, 50, 0.003, 0.002, 20, 1.6)],
    "levitan-march": [(6, 50, 56, 44, 0.003, -0.002, 24, 0), (54, 16, 34, 44, 0.004, 0.002, 19, 1.2)],
    "levitan-peace": [(6, 52, 88, 34, 0.003, -0.002, 26, 0), (22, 36, 18, 24, 0.002, 0.001, 21, 1.7)],
    "vangogh-starry": [(22, 10, 50, 42, 0.005, -0.002, 21, 0), (22, 42, 24, 48, 0.003, 0.002, 25, 1.4)],
    "vangogh-sunflowers": [(16, 12, 64, 70, 0.005, -0.002, 23, 0)],
    "vangogh-selfportrait": [(26, 8, 46, 48, 0.004, -0.002, 21, 0)],
    "vasnetsov-bogatyrs": [(14, 16, 64, 34, 0.004, -0.002, 22, 0), (8, 52, 84, 38, 0.004, 0.002, 26, 1.5)],
    "vasnetsov-alyonushka": [(28, 22, 28, 28, 0.003, -0.002, 21, 0), (28, 58, 44, 28, 0.003, 0.002, 24, 1.6)],
    "vasnetsov-knight": [(28, 20, 34, 34, 0.004, -0.002, 20, 0), (36, 54, 30, 34, 0.003, 0.002, 23, 1.3)],
    "serov-peaches": [(32, 16, 34, 34, 0.004, -0.002, 21, 0), (26, 58, 42, 24, 0.003, 0.002, 18, 1.2)],
    "serov-europa": [(32, 36, 34, 38, 0.004, -0.002, 22, 0), (2, 28, 32, 54, 0.003, 0.002, 26, 1.7)],
    "serov-chaliapin": [(34, 6, 28, 22, 0.003, -0.002, 23, 0), (26, 42, 44, 24, 0.003, 0.002, 19, 1.4)],
    "matisse-dance": [(6, 6, 88, 88, 0.005, -0.002, 26, 0)],
    "matisse-music": [(6, 6, 88, 88, 0.005, -0.002, 24, 0)],
    "matisse-greenstripe": [(22, 6, 56, 64, 0.004, -0.002, 23, 0)],
    "malevich-black": [(10, 8, 80, 84, 0.0015, 0.001, 30, 0)],
    "malevich-red": [(10, 8, 80, 84, 0.002, 0.001, 28, 0)],
    "malevich-suprematist": [(8, 24, 84, 52, 0.003, -0.002, 26, 0)],
    "kandinsky-comp7": [(36, 26, 28, 26, 0.004, -0.002, 22, 0), (2, 14, 34, 68, 0.003, 0.002, 27, 1.6)],
    "kandinsky-comp8": [(16, 6, 36, 36, 0.004, -0.002, 21, 0), (2, 44, 30, 48, 0.003, 0.002, 25, 1.4)],
    "kandinsky-yrb": [(16, 16, 68, 68, 0.004, -0.002, 25, 0)],
}


def clamp(value: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, value))


def auto_motion(painting: dict, img: dict) -> list:
    ratio = img["w"] / img["h"]
    fx, fy = painting.get("focus", [0.5, 0.5])
    if ratio < 0.92:  # portrait
        w, h = 44, 40
        x = clamp(fx * 100 - w / 2, 2, 98 - w)
        y = clamp(fy * 100 - h / 2, 2, 58)
        return [(x, y, w, h, 0.004, -0.002, 21, 0),
                (clamp(fx * 100 - 30, 4, 40), 64, 60, 24, 0.003, 0.002, 25, 1.5)]
    if ratio > 1.32:  # wide landscape
        return [(4, 4, 92, 32, 0.003, -0.001, 26, 0),
                (6, 40, 88, 30, 0.003, 0.002, 22, 1.4),
                (2, 74, 96, 24, 0.002, 0.001, 28, 2.2)]
    w, h = 52, 46
    x = clamp(fx * 100 - w / 2, 2, 98 - w)
    y = clamp(fy * 100 - h / 2, 2, 98 - h)
    return [(x, y, w, h, 0.004, -0.002, 24, 0),
            (8, 10, 36, 36, 0.002, 0.001, 28, 1.8)]


def main() -> None:
    eras = json.loads((TOOLS / "eras.json").read_text())
    artists = json.loads((TOOLS / "artists.json").read_text())
    paintings = json.loads((TOOLS / "paintings.json").read_text())
    guides = json.loads((TOOLS / "guides.json").read_text())
    images = json.loads((TOOLS / "images.json").read_text())
    audio = json.loads((TOOLS / "audio.json").read_text())
    art_metadata = json.loads((TOOLS / "art-metadata.json").read_text())
    intro = json.loads((TOOLS / "intro.json").read_text())
    museums = json.loads((TOOLS / "museums.json").read_text())
    music = json.loads((TOOLS / "music.json").read_text())
    painting_music = json.loads((TOOLS / "painting-music.json").read_text())

    artist_by_id = {a["id"]: a for a in artists}
    painting_by_id = {p["id"]: p for p in paintings}
    missing = [p["id"] for p in paintings if p["id"] not in images]
    if missing:
        raise SystemExit(f"missing media for: {missing}")
    missing_music = [p["id"] for p in paintings if p["id"] not in painting_music]
    if missing_music:
        raise SystemExit(f"missing ambient music mapping for: {missing_music}")

    era_name = {e["id"]: e["name"] for e in eras}
    era_focus = {
        "medieval": "золотой фон, символ и храмовое пространство",
        "renaissance": "перспектива, интерес к человеку и точное наблюдение",
        "baroque": "драматический свет, движение и театральность",
        "romanticism": "сильное чувство, природа и воображение",
        "realism": "точность наблюдения и повседневная жизнь",
        "impressionism": "свет, цвет и мгновенное впечатление",
        "modern": "поиск нового языка, символ и форма",
        "contemporary": "эксперимент, ирония и новые медиа",
    }

    def age_word(n: int, approximate: bool = False) -> str:
        if 11 <= n % 100 <= 14:
            return "лет"
        if n % 10 == 1:
            return "года" if approximate else "год"
        if 2 <= n % 10 <= 4:
            return "года"
        return "лет"

    def age_fact(artist: dict, painting: dict) -> str:
        birth_match = re.search(r"\d{4}", artist.get("years", ""))
        year_match = re.search(r"\d{4}", painting.get("year", ""))
        if not birth_match or not year_match:
            return ""
        age = int(year_match.group()) - int(birth_match.group())
        if not 12 <= age <= 95:
            return ""
        approximate = bool(re.search(r"около|–|—|-", painting.get("year", "")))
        age_text = f"около {age}" if approximate else str(age)
        return f"Картина датируется {painting['year']}; на момент создания автору было {age_text} {age_word(age, approximate)}."

    def age_fact_clean(artist: dict, painting: dict) -> str:
        birth_match = re.search(r"\d{4}", artist.get("years", ""))
        year_match = re.search(r"\d{4}", painting.get("year", ""))
        if not birth_match or not year_match:
            return ""
        age = int(year_match.group()) - int(birth_match.group())
        if not 12 <= age <= 95:
            return ""
        approximate = bool(re.search(r"около|–|—|-", painting.get("year", "")))
        age_text = f"около {age}" if approximate else str(age)
        return f"К моменту создания художнику было {age_text} {age_word(age, approximate)}."

    def clean_about(p: dict, artist: dict) -> str:
        about = (p.get("about") or "").strip()
        if about.startswith(artist.get("name", "") + "."):
            about = about[len(artist.get("name", "")) + 1:].strip()
        if about.startswith("Государственная Третьяковская галерея."):
            about = "Картина хранится в Государственной Третьяковской галерее." + about[len("Государственная Третьяковская галерея."):]
        if about.startswith("Государственный Эрмитаж."):
            about = "Картина хранится в Государственном Эрмитаже." + about[len("Государственный Эрмитаж."):]
        if about.startswith((
            "официальное изображение музея",
            "отождествление по названию",
            "максимальное доступное разрешение",
            "изображение недоступно",
            "Репродукция высокого разрешения",
        )):
            about = ""
        # Remove the generated metadata opening: «Title» — работа Author, датируемая Year.
        about = re.sub(r'^«[^»]+»\s*—\s*работа\s+.*?\.\s*', '', about)
        sentences = re.split(r'(?<=[.!?])\s+', about)
        while sentences and (
            "датируем" in sentences[0].lower()
            or "датируется" in sentences[0].lower()
            or (
                p.get("year", "").split("–")[0].split("-")[0] in sentences[0]
                and p.get("title", "").lower() in sentences[0].lower()
            )
        ):
            sentences.pop(0)
        about = " ".join(sentences).strip()
        if not about:
            about = (
                f"Она относится к эпохе «{era_name.get(artist['era'], '')}», "
                f"где важны {era_focus.get(artist['era'], 'цвет, форма и взгляд художника')}."
            )
        return about

    def caption_for(p: dict, artist: dict) -> str:
        parts = [clean_about(p, artist)]
        guide_insight = ""
        guide_text = guides.get(p["id"], "")
        if guide_text:
            title_lower = p.get("title", "").lower()
            name_tokens = [token.lower() for token in artist.get("name", "").split() if len(token) > 3]
            for sentence in re.split(r"(?<=[.!?])\s+", guide_text):
                lower = sentence.lower()
                if title_lower and title_lower in lower:
                    continue
                if any(token in lower for token in name_tokens):
                    continue
                if re.search(r"\d", sentence):
                    continue
                if any(word in lower for word in ("написал", "написала", "родился", "родилась", "датируется", "году", "веке")):
                    continue
                if re.match(r"^(он|она|оно|они|его|её|ее|их|этот|эта|это|эти|там|тогда|так|ведь|при этом|в его|в её|в ее|в их|в этом|в этой|в этих|у него|у неё|у нее|у них)\b", lower):
                    continue
                if 70 <= len(sentence) <= 240:
                    guide_insight = sentence.strip()
                    break
        if guide_insight:
            parts.append(guide_insight)
        note = (artist.get("note") or "").strip()
        if note and note.lower() not in parts[0].lower():
            parts.append(note)
        age = age_fact_clean(artist, p)
        if age:
            parts.append(age)
        cleaned_parts = []
        for part in parts:
            part = (part or "").strip()
            if part and not re.search(r"[.!?…]$", part):
                part += "."
            cleaned_parts.append(part)
        text = " ".join(part for part in cleaned_parts if part).strip()
        sentences = [part.strip() for part in re.split(r"(?<=[.!?…])\s+", text) if part.strip()]
        if not sentences:
            return ""
        seed = sum(ord(ch) for ch in p.get("id", ""))
        noun = ("Картина", "Полотно", "Работа")[seed % 3]
        sentences = [re.sub(r"^Она(?=\s|[,.!?…]|$)", noun, sentence) for sentence in sentences]
        if len(sentences) > 1:
            rotation = (seed // 3) % len(sentences)
            sentences = sentences[rotation:] + sentences[:rotation]
        return " ".join(sentences)

    out_paintings = []
    painting_texts = {}
    for p in paintings:
        img = images[p["id"]]
        artist = artist_by_id[p["artist"]]
        audio_meta = audio.get(p["id"], {})
        fact = age_fact(artist, p)
        caption = caption_for(p, artist)
        about = p.get("about") or (
            f"«{p['title']}» — работа {artist['name']}, датируемая {p['year']}. "
            f"Она относится к эпохе «{era_name.get(artist['era'], '')}», "
            f"где важны {era_focus.get(artist['era'], 'цвет, форма и взгляд художника')}."
        )
        # Тексты нужны только на странице конкретной картины: кладём их в
        # ленивый per-painting JSON рядом с аудиогидом, а не в общий data.js.
        painting_texts[p["id"]] = {"caption": caption, "about": about, "fact": fact}
        out_paintings.append({
            "id": p["id"],
            "artist": p["artist"],
            "title": p["title"],
            "year": p["year"],
            "size": art_metadata.get(p["id"], {}).get("size") or "—",
            "material": art_metadata.get(p["id"], {}).get("material") or "—",
            "technique": art_metadata.get(p["id"], {}).get("technique") or "—",
            "era": artist["era"],
            "music": painting_music[p["id"]],
            "country": artist["country"],
            "focus": p.get("focus", [0.5, 0.5]),
            "adult": bool(p.get("adult", False)),
            "artistWorks": p.get("artistWorks", True),
            "image": f"assets/img/full/{p['id']}.webp?v={MEDIA_VERSION}",
            "thumb": f"assets/img/thumb/{p['id']}.webp?v={MEDIA_VERSION}",
            "w": img["w"],
            "h": img["h"],
            "color": img.get("color", "#141210"),
            "hasGuide": bool(guides.get(p["id"], "")),
            "audio": f"assets/audio/{p['id']}.m4a?v={AUDIO_VERSION}" if audio_meta else None,
            "dur": audio_meta.get("dur", 0),
        })

    # guide texts are loaded lazily by the painting page
    guide_dir = ROOT / "assets" / "guides"
    guide_dir.mkdir(parents=True, exist_ok=True)
    guide_ids = set()
    for item in out_paintings:
        text = guides.get(item["id"], "")
        guide_ids.add(item["id"])
        (guide_dir / f"{item['id']}.json").write_text(
            json.dumps({"text": text, **painting_texts[item["id"]]}, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8",
        )
    for old in guide_dir.glob("*.json"):
        if old.stem not in guide_ids:
            old.unlink()

    # counts per era and country
    for era in eras:
        items = [p for p in out_paintings if p["era"] == era["id"]]
        era["count"] = len(items)
        era["artists"] = len({p["artist"] for p in items})
        featured = next((p for p in items if p["id"] == p.get("id")), None)
        era["preview"] = featured["thumb"] if featured else ""

    out_artists = []
    for a in artists:
        works = [p for p in out_paintings if p["artist"] == a["id"] and p.get("artistWorks", True)]
        works.sort(key=lambda x: paintings.index(painting_by_id[x["id"]]))
        portrait = painting_by_id.get(a.get("portrait"))
        if portrait is None:
            portrait = painting_by_id.get(a.get("portrait")) or painting_by_id.get(works[0]["id"]) if works else None
        if portrait is None:
            portrait = painting_by_id.get(works[0]["id"]) if works else None
        portrait_img = images.get(portrait["id"]) if portrait else None
        out_artists.append({
            "id": a["id"],
            "name": a["name"],
            "original": a.get("original", ""),
            "years": a["years"],
            "country": a["country"],
            "era": a["era"],
            "note": a.get("note", ""),
            "bio": a.get("bio", a.get("note", "")),
            "portrait": (
                f"assets/img/portraits/{a['id']}.webp?v={MEDIA_VERSION}"
                if (ROOT / "assets" / "img" / "portraits" / f"{a['id']}.webp").exists()
                else (f"assets/img/thumb/{a['portrait']}.webp?v={MEDIA_VERSION}" if a.get("portrait") else works[0]["thumb"])
            ),
            "portraitId": a.get("portrait") or works[0]["id"],
            "color": portrait_img.get("color", "#141210") if portrait_img else "#141210",
            "hidden": bool(a.get("hidden", False)),
            "works": [w["id"] for w in works],
        })

    out_museums = []
    for museum in museums:
        cover = painting_by_id.get(museum.get("cover"))
        if cover is None:
            continue
        out_museums.append({
            **museum,
            "cover": f"assets/img/thumb/{cover['id']}.webp?v={MEDIA_VERSION}",
            "coverFull": f"assets/img/full/{cover['id']}.webp?v={MEDIA_VERSION}",
            "coverAlt": cover["title"],
            "photo": f"{museum.get('photo', '')}?v={MEDIA_VERSION}" if museum.get("photo") else museum.get("photo"),
            "panorama": f"{museum.get('panorama', '')}?v={MEDIA_VERSION}" if museum.get("panorama") else museum.get("panorama"),
            "photoAlt": f"{museum['name']}, {museum['city']}",
            "works": [wid for wid in museum.get("works", []) if wid in painting_by_id],
        })

    visible_artists = [a for a in out_artists if not a.get("hidden")]

    data = {
        "eras": eras,
        "artists": out_artists,
        "paintings": out_paintings,
        "museums": out_museums,
        "intro": [{"src": f"assets/img/intro/{i['id']}.webp?v={MEDIA_VERSION}", "title": i["title"]} for i in intro],
        "music": {
            **music,
            "tracks": [
                {**track, "file": f"{track['file']}?v={MUSIC_VERSION}"}
                for track in music["tracks"]
            ],
        },
        "meta": {
            "artists": len(visible_artists),
            "paintings": len(out_paintings),
            "eras": len(eras),
            "audio": sum(1 for p in out_paintings if p["audio"]),
            "guideVersion": GUIDE_VERSION,
        },
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text("window.ART=" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n")
    print(
        f"data.js: {OUT.stat().st_size // 1024} KB, {len(out_paintings)} paintings, "
        f"{len(out_artists)} artists, {len(guide_ids)} lazy guides, {len(music['tracks'])} ambient tracks"
    )


if __name__ == "__main__":
    main()
