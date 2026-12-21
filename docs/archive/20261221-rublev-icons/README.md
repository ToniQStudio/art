# Рублёв: «Спас в силах» и новая репродукция «Иоанна Предтечи» — 21.12.2026

## Что сделано

- Репродукция `rublev-john` («Иоанн Предтеча») заменена на присланное пользователем изображение 510×1500 → full 510×1500 WebP, thumb 480 px. Прежние изображения сохранены здесь как `before-rublev-john-full.webp` и `before-rublev-john-thumb.webp`.
- Добавлена икона **«Спас в силах»** (`rublev-saviour-in-powers`, Андрей Рублёв с помощниками, 1408, дерево, темпера, 314 × 220 см, Государственная Третьяковская галерея). Изображение 1710×2451 → full 1256×1800 WebP, thumb 480 px. Присланные исходники — в `sources/`.
- Запись добавлена в `tools/paintings.json` после `rublev-john`; метаданные — в `tools/art-metadata.json`; музыкальный ключ — `medieval-sacred`; источник описания — `https://www.icon-art.info/masterpiece.php?mst_id=136`.
- Подготовлены два текста:
  - G для сайта — 237 слов: `tools/guides.json` → `assets/guides/rublev-saviour-in-powers.json`;
  - F для аудиогида — 247 слов, числа и века словами: `tools/guides-text/rublev-saviour-in-powers.txt`.
- Аудиогид озвучен голосом `ru-RU-DmitryNeural` (мужской, «М») по утверждённым параметрам: 128,02 с, 1 483 157 байт. Файл `assets/audio/rublev-saviour-in-powers.m4a`, манифест `tools/audio.json`.
- В `docs/art-audio-guide-table.xlsx` добавлена строка 571 среди икон Андрея Рублёва; G — столбец G, F — столбец F. Теперь 851 строка с заголовком.
- В полноэкранном просмотре добавлено закрытие по клику на самой картине (`watchImg`); крестик, Escape и клавиатура работают как раньше. `tools/smoke.mjs` теперь проверяет именно клик по картине.

## Счётчики

Было: 836 работ, 836 G-текстов, 836 аудиогидов (437 музейных + 399 авторских).
Стало: **837 работ, 837 G-текстов, 837 аудиогидов (437 музейных + 400 авторских)**. Excel: 851 строка с заголовком.

## Версии

`data.js?v=20261221d`, `app.js?v=20261221b`, `ambient.js?v=20261221a`, `main.css?v=20261221a`;
`GUIDE_VERSION=20261221a`, `AUDIO_VERSION=20261221a`, `MEDIA_VERSION=20261221c`, `MUSIC_VERSION=20261221a`.

## Повышение качества «Иоанна Предтечи»

Первоначальная замена использовала присланный файл 510×1500; в карточке его ширина оказывалась меньше ширины колонки. Найден тот же образ в Wikimedia Commons (public domain) в разрешении 1000×3036: `John the Baptist from Vasilyevskiy chin (15th c., GTG).jpg`. Новые производные: full 593×1800 WebP q88, thumb 960×2915 WebP q86 (для этой высокой иконы карточка получает ширину 960 px, а не обычные 480 по длинной стороне). `MEDIA_VERSION=20261221d`, `data.js?v=20261221e`.

## Повышение качества «Архангела Гавриила»

Тот же образ из Wikimedia Commons (файл `Gabriel from Vladimirskiy chin (15th c., GTG).jpg`, public domain) взят в исходном разрешении 1000×2482 вместо прежних 564×1400. Новые full 725×1800 WebP q88 и thumb 960×2383 WebP q86 (ширина 960 px вместо 177×440). Исходник сохранён в `sources/gabriel-hires.jpg`; прежние файлы — `before-rublev-gabriel-full.webp` и `before-rublev-gabriel-thumb.webp`. `MEDIA_VERSION=20261221e`, `data.js?v=20261221f`.
