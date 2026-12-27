#!/usr/bin/env python3
"""Download public-domain artist portraits from Wikipedia and build WebP cards."""
from __future__ import annotations

import json
import re
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "img" / "portraits"
UA = "art-gallery/1.0 (minkov.work@gmail.com)"
FILE_RE = re.compile(r"/commons/(?:thumb/)?[0-9a-f]/[0-9a-f]{2}/([^/]+)")

# artist id -> (wikipedia lang, title); ru is used where it has a better portrait
SOURCES = {
    "giotto": ("ru", "Джотто ди Бондоне"),
    "rublev": ("ru", "Андрей Рублёв"),
    "leonardo": ("en", "Leonardo da Vinci"),
    "michelangelo": ("en", "Michelangelo"),
    "botticelli": ("en", "Sandro Botticelli"),
    "rembrandt": ("en", "Rembrandt"),
    "vermeer": ("en", "Johannes Vermeer"),
    "turner": ("en", "J. M. W. Turner"),
    "bryullov": ("en", "Karl Bryullov"),
    "aivazovsky": ("en", "Ivan Aivazovsky"),
    "repin": ("en", "Ilya Repin"),
    "shishkin": ("en", "Ivan Shishkin"),
    "monet": ("en", "Claude Monet"),
    "levitan": ("en", "Isaac Levitan"),
    "van-gogh": ("en", "Vincent van Gogh"),
    "vasnetsov": ("en", "Viktor Vasnetsov"),
    "serov": ("en", "Valentin Serov"),
    "matisse": ("en", "Henri Matisse"),
    "malevich": ("en", "Kazimir Malevich"),
    "kandinsky": ("en", "Wassily Kandinsky"),
    "van-eyck": ("en", "Jan van Eyck"),
    "duccio": ("en", "Duccio"),
    "cimabue": ("en", "Cimabue"),
    "simone-martini": ("en", "Simone Martini"),
    "ambrogio-lorenzetti": ("en", "Ambrogio Lorenzetti"),
    "theophanes": ("en", "Theophanes the Greek"),
    "dionysius": ("en", "Dionysius (painter)"),
    "raphael": ("en", "Raphael"),
    "titian": ("en", "Titian"),
    "durer": ("en", "Albrecht Dürer"),
    "bosch": ("en", "Hieronymus Bosch"),
    "bruegel": ("en", "Pieter Bruegel the Elder"),
    "masaccio": ("en", "Masaccio"),
    "caravaggio": ("en", "Caravaggio"),
    "vereshchagin": ("en", "Vasily Vereshchagin"),
    "petrov-vodkin": ("en", "Kuzma Petrov-Vodkin"),
    "polenov": ("en", "Vasily Polenov"),
    "savrasov": ("en", "Alexei Savrasov"),
    # барокко
    "rubens": ("en", "Peter Paul Rubens"),
    "velazquez": ("en", "Diego Velázquez"),
    "van-dyck": ("en", "Anthony van Dyck"),
    "hals": ("en", "Frans Hals"),
    "artemisia": ("en", "Artemisia Gentileschi"),
    "annibale": ("en", "Annibale Carracci"),
    "poussin": ("en", "Nicolas Poussin"),
    # романтизм
    "delacroix": ("en", "Eugène Delacroix"),
    "gericault": ("en", "Théodore Géricault"),
    "friedrich": ("en", "Caspar David Friedrich"),
    "constable": ("en", "John Constable"),
    "goya": ("en", "Francisco Goya"),
    "kiprensky": ("en", "Orest Kiprensky"),
    "blake": ("en", "William Blake"),
    # реализм
    "courbet": ("en", "Gustave Courbet"),
    "millet": ("en", "Jean-François Millet"),
    "daumier": ("en", "Honoré Daumier"),
    "surikov": ("en", "Vasily Surikov"),
    "kramskoi": ("en", "Ivan Kramskoi"),
    "perov": ("en", "Vasily Perov"),
    "corot": ("en", "Camille Corot"),
    "manet": ("en", "Édouard Manet"),
    # импрессионизм
    "renoir": ("en", "Pierre-Auguste Renoir"),
    "degas": ("en", "Edgar Degas"),
    "pissarro": ("en", "Camille Pissarro"),
    "sisley": ("en", "Alfred Sisley"),
    "morisot": ("en", "Berthe Morisot"),
    "korovin": ("en", "Konstantin Korovin"),
    "grabar": ("en", "Igor Grabar"),
    # модерн
    "klimt": ("en", "Gustav Klimt"),
    "mucha": ("en", "Alphonse Mucha"),
    "vrubel": ("en", "Mikhail Vrubel"),
    "somov": ("en", "Konstantin Somov"),
    "toulouse-lautrec": ("en", "Henri de Toulouse-Lautrec"),
    "toorop": ("en", "Jan Toorop"),
    # современность
    "picasso": ("en", "Pablo Picasso"),
    "dali": ("en", "Salvador Dalí"),
    "kahlo": ("en", "Frida Kahlo"),
    "pollock": ("en", "Jackson Pollock"),
    "rothko": ("en", "Mark Rothko"),
    "warhol": ("en", "Andy Warhol"),
    "magritte": ("en", "René Magritte"),
    # новые работы Русского музея, 27.12.2026
    "ge": ("en", "Nikolai Ge"),
    "ivanov": ("en", "Alexander Andreyevich Ivanov"),
}


def get(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "image/*"})
    with urllib.request.urlopen(req, timeout=60) as resp:
        return resp.read()


def portrait_source(lang: str, title: str) -> str | None:
    url = f"https://{lang}.wikipedia.org/api/rest_v1/page/summary/{urllib.parse.quote(title.replace(' ', '_'))}"
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        data = json.loads(resp.read().decode())
    src = (data.get("originalimage") or {}).get("source")
    if not src:
        return None
    src = src.split("?")[0]
    match = FILE_RE.search(src)
    if match and "upload.wikimedia.org/wikipedia/commons" in src:
        name = urllib.parse.unquote(match.group(1))
        return ("https://commons.wikimedia.org/wiki/Special:FilePath/"
                + urllib.parse.quote(name) + "?width=1200")
    return src


LOCAL = {
    # портрет Рублёва предоставлен вручную: икона с Троицей в руках
    "rublev": "tools/portraits-src/rublev.jpg",
    # предполагаемый автопортрет Вермеера из «Сводницы»
    "vermeer": "tools/portraits-src/vermeer.jpg",
    "duccio": "tools/portraits-src/duccio.jpg",
    "cimabue": "tools/portraits-src/cimabue.jpg",
    "simone-martini": "tools/portraits-src/simone-martini.jpg",
    "ambrogio-lorenzetti": "tools/portraits-src/ambrogio-lorenzetti-portrait.webp",
    "bosch": "tools/portraits-src/bosch.jpg",
    "bruegel": "tools/portraits-src/bruegel.jpg",
    "masaccio": "tools/portraits-src/masaccio.jpg",
    "theophanes": "tools/portraits-src/theophanes-portrait.webp",
    "dionysius": "tools/portraits-src/dionysius-portrait.jpg",
    "dali": "tools/portraits-src/dali.webp",
    "toulouse-lautrec": "tools/portraits-src/toulouse-lautrec.jpg",
    "magritte": "tools/portraits-src/magritte.jpg",
    "picasso": "tools/portraits-src/picasso.webp",
    "pollock": "tools/portraits-src/pollock.webp",
    "rothko": "tools/portraits-src/rothko.jpg",
    "toorop": "tools/portraits-src/toorop.jpg",
    "warhol": "tools/portraits-src/warhol.webp",
    "kahlo": "tools/portraits-src/kahlo.jpg",
    "leonardo": "tools/portraits-src/leonardo-portrait.jpg",
    "vereshchagin": "tools/portraits-src/vereshchagin.jpg",
    "petrov-vodkin": "tools/portraits-src/petrov-vodkin.jpg",
    "polenov": "tools/portraits-src/polenov.jpg",
    "savrasov": "tools/portraits-src/savrasov.jpg",
    # портрет Сомова прислан пользователем 22.12.2026
    "somov": "tools/portraits-src/somov.jpg",
}
LOCAL_CROPS = {
    # (x0, y0, x1, y1) в долях исходника — убираем поля и подписи гравюр
    "duccio": (0.0, 0.0, 1.0, 0.86),
    "cimabue": (0.0, 0.0, 1.0, 0.78),
    "simone-martini": (0.0, 0.0, 1.0, 0.87),
    "toulouse-lautrec": (0.0, 0.0, 1.0, 0.62),
    # сдвиг влево: лицо Сомова ближе к центру, правый край пальто не нужен
    "somov": (0.0, 0.0, 0.87, 1.0),
}
FALLBACKS = {}


def fit_local(path: str, crop=None) -> Image.Image:
    img = Image.open(ROOT / path).convert("RGB")
    if crop:
        x0, y0, x1, y1 = crop
        img = img.crop((int(x0 * img.width), int(y0 * img.height),
                        int(x1 * img.width), int(y1 * img.height)))
    return ImageOps.fit(img, (600, 750), method=Image.LANCZOS, centering=(0.5, 0.5))


def crop_from_painting(path: str, box) -> Image.Image:
    img = Image.open(ROOT / path).convert("RGB")
    if box is None:
        scale = max(600 / img.width, 750 / img.height)
        im = img.resize((round(img.width * scale), round(img.height * scale)), Image.LANCZOS)
        left = (im.width - 600) // 2
        top = max(0, (im.height - 750) // 2)
        return im.crop((left, top, left + 600, top + 750))
    x, y, bw, bh = box
    left = max(0, int((x - bw / 2) * img.width))
    top = max(0, int((y - bh / 2) * img.height))
    im = img.crop((left, top, left + int(bw * img.width), top + int(bh * img.height)))
    scale = max(600 / im.width, 750 / im.height)
    im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
    left = (im.width - 600) // 2
    top = (im.height - 750) // 2
    return im.crop((left, top, left + 600, top + 750))


def crop(raw: bytes) -> Image.Image:
    from io import BytesIO
    img = Image.open(BytesIO(raw)).convert("RGB")
    tw, th = 600, 750
    scale = max(tw / img.width, th / img.height)
    resized = img.resize((round(img.width * scale), round(img.height * scale)), Image.LANCZOS)
    left = (resized.width - tw) // 2
    top = int((resized.height - th) * 0.18)  # keep faces in the upper part
    return resized.crop((left, top, left + tw, top + th))


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    (ROOT / ".shots").mkdir(exist_ok=True)
    manifest = {}
    for artist, (lang, title) in SOURCES.items():
        if artist in LOCAL:
            src = LOCAL[artist]
            img = fit_local(src, LOCAL_CROPS.get(artist))
        elif artist in FALLBACKS:
            path, box = FALLBACKS[artist]
            img = crop_from_painting(path, box)
            src = path
        else:
            src = portrait_source(lang, title)
            if not src:
                raise RuntimeError(f"no portrait for {artist}")
            img = crop(get(src))
        path = OUT / f"{artist}.webp"
        img.save(path, "WEBP", quality=82, method=6)
        manifest[artist] = {"source": src, "lang": lang, "title": title}
        print(f"  ✓ {artist:12} {path.stat().st_size // 1024:4} KB")
    (ROOT / "tools" / "portraits.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8")

    # contact sheet
    cell = 180
    cols = 5
    rows = (len(SOURCES) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * cell, rows * (cell + 24)), (12, 11, 10))
    draw = ImageDraw.Draw(sheet)
    font = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 12)
    for i, artist in enumerate(SOURCES):
        img = Image.open(OUT / f"{artist}.webp").convert("RGB")
        img.thumbnail((cell, cell), Image.LANCZOS)
        x = (i % cols) * cell
        y = (i // cols) * (cell + 24)
        sheet.paste(img, (x, y))
        draw.text((x + 4, y + cell + 4), artist, fill=(235, 230, 220), font=font)
    sheet.save(ROOT / ".shots" / "portraits.jpg", quality=88)


if __name__ == "__main__":
    main()
