#!/usr/bin/env python3
"""Build small WebP variants used only by the start-screen photo mosaic.

The modal/feed pages keep the full-size originals. Rebuilding is safe:
source paths come from assets/js/data.js (window.ART); output is deterministic.
"""
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'assets/js/data.js'
OUT = ROOT / 'assets/img/mosaic'
FEED_OUT = ROOT / 'assets/img/portraits-feed'
PORTRAIT_SIZE = 256          # квадратные плитки стартовой мозаики
PORTRAIT_QUALITY = 55
FEED_SIZE = (600, 800)       # карточки художников внутри стартовой панели
FEED_QUALITY = 72


def load_data():
    text = DATA.read_text(encoding='utf-8')
    prefix = 'window.ART='
    assert text.startswith(prefix)
    import json
    return json.loads(text[len(prefix):].rstrip().rstrip(';'))


def dest(src: str) -> Path:
    clean = src.split('?', 1)[0]
    prefix = 'assets/img/'
    assert clean.startswith(prefix), clean
    stem = clean[len(prefix):].rsplit('.', 1)[0]
    return OUT / (stem.replace('/', '-') + '.webp')


def main():
    data = load_data()
    sources = []
    for museum in data.get('museums', []):
        sources += [museum.get('panorama'), museum.get('photo')]
    for artist in data.get('artists', []):
        if not artist.get('hidden'):
            sources.append(artist.get('portrait'))
    sources = [s for s in dict.fromkeys(sources) if s]
    OUT.mkdir(parents=True, exist_ok=True)
    FEED_OUT.mkdir(parents=True, exist_ok=True)
    before = after = feed_after = 0
    for src in sources:
        path = ROOT / src.split('?', 1)[0]
        before += path.stat().st_size
        im = Image.open(path).convert('RGB')
        if '/portraits/' in src:
            # Карточки художников внутри стартовой панели: 600×800 WebP q72
            # вместо полноразмерных 1800×2400. Используются ТОЛЬКО в
            # разделе «Художники» на стартовом экране.
            feed_im = im.resize(FEED_SIZE, Image.Resampling.LANCZOS)
            feed_target = FEED_OUT / f'{path.stem}.webp'
            feed_im.save(feed_target, 'WEBP', quality=FEED_QUALITY, method=6)
            feed_after += feed_target.stat().st_size
            # Стартовая мозаика показывает портреты квадратами 1:1 под
            # background-position:50% 20%. Сразу кадрируем в квадрат и
            # сильно облегчаем: этих файлов ВНЕ стартовой мозаики нет.
            im = ImageOps.fit(im, (PORTRAIT_SIZE, PORTRAIT_SIZE), method=Image.Resampling.LANCZOS, centering=(0.5, 0.2))
            max_w = PORTRAIT_SIZE
            quality = PORTRAIT_QUALITY
        else:
            if '/panoramas/' in src:
                max_w = 900
            else:
                max_w = 480
            quality = 73
            if im.width > max_w:
                h = round(im.height * max_w / im.width)
                im = im.resize((max_w, h), Image.Resampling.LANCZOS)
        target = dest(src)
        im.save(target, 'WEBP', quality=quality, method=6)
        after += target.stat().st_size
    print(f'{len(sources)} mosaic thumbs; originals {before/1024:.0f} KB -> {after/1024:.0f} KB (portraits {PORTRAIT_SIZE}px q{PORTRAIT_QUALITY})')
    print(f'80 feed portraits: {feed_after/1024:.0f} KB ({FEED_SIZE[0]}×{FEED_SIZE[1]} q{FEED_QUALITY})')


if __name__ == '__main__':
    main()
