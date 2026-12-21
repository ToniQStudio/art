#!/usr/bin/env python3
"""Build the public Music & Licences page from the ambient track manifest."""
from __future__ import annotations

import html
import json
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TRACKS = json.loads((ROOT / "tools" / "music.json").read_text())["tracks"]
USED = Counter(json.loads((ROOT / "tools" / "painting-music.json").read_text()).values())
ERAS = [
    ("medieval", "Средневековье", "V–XV века"),
    ("renaissance", "Возрождение", "XV–XVI века"),
    ("baroque", "Барокко", "XVII–XVIII века"),
    ("nineteenth", "XVIII–XIX века", "романтизм и реализм"),
    ("impressionism", "Импрессионизм", "последняя треть XIX — начало XX века"),
    ("twentieth", "XX век", "модерн и современность"),
]
TONES = {"action": "Действие", "lyric": "Лирика", "silence": "Тишина", "sacred": "Сакральное", "abstract": "Абстрактное"}
LICENSE_LINKS = {
    "CC0": "https://creativecommons.org/publicdomain/zero/1.0/",
    "Public domain": "https://creativecommons.org/publicdomain/mark/1.0/",
    "CC BY 2.5": "https://creativecommons.org/licenses/by/2.5/",
    "CC BY 3.0": "https://creativecommons.org/licenses/by/3.0/",
    "CC BY-SA 2.0": "https://creativecommons.org/licenses/by-sa/2.0/",
    "CC BY-SA 3.0": "https://creativecommons.org/licenses/by-sa/3.0/",
    "CC BY-SA 4.0": "https://creativecommons.org/licenses/by-sa/4.0/",
}


def esc(value: str) -> str:
    return html.escape(str(value or ""), quote=True)


def license_html(value: str) -> str:
    url = LICENSE_LINKS.get(value)
    label = esc(value)
    return f'<a href="{url}" target="_blank" rel="noopener">{label}</a>' if url else label


sections = []
for era, era_name, years in ERAS:
    items = [t for t in TRACKS if t["era"] == era]
    rows = []
    for t in items:
        spare = USED.get(t["id"], 0) == 0
        artist = esc(t.get("artist") or "не указан").strip()
        credit = esc(t.get("credit") or "").strip()
        extra = f'<span>Указано на Commons: {artist}</span>'
        if credit and credit.lower() not in ("own work", "self"):
            extra += f'<span> · {credit}</span>'
        rows.append(f'''<li class="credit-row">
          <span class="credit-tone">{esc(TONES.get(t['tone'], t['tone']))}</span>
          <div>
            <h3><a href="{esc(t['source'])}" target="_blank" rel="noopener">{esc(t['title'])}</a>{' <em class="credit-spare">запасная</em>' if spare else ''}</h3>
            <p class="credit-meta"><span>Лицензия: {license_html(t['license'])}</span> · {extra}</p>
          </div>
        </li>''')
    sections.append(f'<section class="credit-era"><header><span class="credit-num">{era}</span><h2>{esc(era_name)}</h2><p>{esc(years)}</p></header><ol class="credit-list">{"".join(rows)}</ol></section>')

used_count = sum(1 for t in TRACKS if USED.get(t["id"], 0) > 0)
page = f'''<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>Музыка и лицензии — art!</title>
  <meta name="description" content="Композиции фоновой музыки art!: авторы, исполнители, лицензии и ссылки на Wikimedia Commons.">
  <meta name="theme-color" content="#0b0a09">
  <meta name="color-scheme" content="dark">
  <link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="assets/css/fonts.css">
  <link rel="stylesheet" href="assets/css/main.css?v=20261221a">
  <style>
    .credits{{max-width:1080px;margin:0 auto;padding:clamp(32px,6vw,86px) var(--gut) 100px}}
    .credits__back{{display:inline-block;margin-bottom:clamp(38px,6vw,72px);font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:var(--gold)}}
    .credits h1{{font-family:var(--display);font-size:clamp(54px,8vw,100px);line-height:.9;letter-spacing:-.02em;margin:0 0 20px}}
    .credits__lede{{max-width:70ch;color:var(--paper-2);font-size:15px;line-height:1.6}}
    .credits__note{{max-width:74ch;margin:16px 0 0;color:var(--muted);font-size:13px;line-height:1.55}}
    .credit-era{{margin-top:clamp(48px,7vw,86px);border-top:1px solid var(--line);padding-top:22px}}
    .credit-era header{{display:flex;flex-wrap:wrap;align-items:baseline;gap:8px 16px;margin-bottom:14px}}
    .credit-num{{font-size:10px;letter-spacing:.16em;text-transform:uppercase;color:var(--gold)}}
    .credit-era h2{{font-family:var(--display);font-size:clamp(32px,4.3vw,52px);line-height:1;margin:0;font-weight:400}}
    .credit-era header p{{color:var(--muted);font-size:13px;margin:0}}
    .credit-list{{list-style:none;margin:0;padding:0}}
    .credit-row{{display:grid;grid-template-columns:145px minmax(0,1fr);gap:18px;padding:15px 0;border-top:1px solid rgba(243,238,228,.08)}}
    .credit-tone{{color:var(--gold);font-size:12px;line-height:1.5}}
    .credit-row h3{{font-family:var(--body);font-size:17px;font-weight:500;line-height:1.35;margin:0 0 4px}}
    .credit-row h3 a{{text-decoration:underline;text-decoration-color:rgba(243,238,228,.25);text-underline-offset:3px}}
    .credit-row h3 a:hover{{color:var(--gold)}}
    .credit-spare{{font-family:var(--body);font-size:11px;font-style:normal;color:var(--muted);white-space:nowrap}}
    .credit-meta{{margin:0;color:var(--muted);font-size:12px;line-height:1.55}}
    .credit-meta a{{color:var(--paper-2);text-decoration:underline;text-decoration-color:rgba(243,238,228,.25);text-underline-offset:3px}}
    @media(max-width:620px){{.credit-row{{grid-template-columns:1fr;gap:3px}}.credits__back{{margin-bottom:36px}}}}
  </style>
</head>
<body>
<main class="credits">
  <a class="credits__back" href="./">← В галерею</a>
  <h1>Музыка</h1>
  <p class="credits__lede">Фоновая музыка art! — 25 записей, подобранных по паре «эпоха + тон»: эпоха картины задаёт время, характер сцены — её тон.</p>
  <p class="credits__note">{len(TRACKS)} треков загружены; {used_count} из них назначены картинам в текущей раскладке, две записи остаются запасными. Записи взяты с Wikimedia Commons; названия ведут к исходным файлам, лицензии указаны в строках. Для лицензий Creative Commons указаны сведения об авторе и исполнителе с исходной страницы.</p>
  {''.join(sections)}
</main>
</body>
</html>
'''
(ROOT/"music.html").write_text(page, encoding="utf-8")
print(f"music.html: {len(TRACKS)} tracks, {used_count} used, {len(TRACKS)-used_count} spare")
