# Записанная музыка по эпохам — 21.12.2026

## Что сделано

- Генеративные сцены Web Audio заменены записанными композициями из Wikimedia Commons.
- В `assets/music/` загружены 25 AAC-LC файлов (128 кбит/с).
- Матрица: 6 музыкальных эпох × 4 тона (`action`, `lyric`, `silence`, `sacred`) + `abstract` для XX века. 836 картин получили ключ `music`;
  23 из 25 треков назначены, два запасных (`medieval-action`, `impressionism-action`) не используются текущей раскладкой.
- Публичные кредиты и лицензии: `music.html`. Манифест: `tools/music.json`. Раскладка: `tools/painting-music.json`.

## Эпохи и тоны

| эпоха | тон | трек |
|---|---|---|
| medieval | action | Аноним XIII–XIV вв. — Estampie Retrove |
| medieval | lyric | Комтесса де Диа — A chantar m’er |
| medieval | silence | Григорианский хорал — Dies irae |
| medieval | sacred | Хильдегарда Бингенская — O frondens virga |
| renaissance | action | Клеман Жанекен — La Guerre |
| renaissance | lyric | Джон Доуленд — Flow, my tears |
| renaissance | silence | Жоскен Депре — Mille regretz |
| renaissance | sacred | Джованни Пьерлуиджи да Палестрина — Sicut lilium inter spinas |
| baroque | action | Антонио Вивальди — Spring, I. Allegro |
| baroque | lyric | Иоганн Пахельбель — Canon in D |
| baroque | silence | Грегорио Аллегри — Miserere mei, Deus |
| baroque | sacred | И. С. Бах — Air on the G String |
| nineteenth | action | Рихард Вагнер — Ride of the Valkyries |
| nineteenth | lyric | Роберт Шуман — Träumerei |
| nineteenth | silence | Ференц Лист — Funérailles |
| nineteenth | sacred | В. А. Моцарт — Requiem: Introitus |
| impressionism | action | Камиль Сен-Санс — Aquarium |
| impressionism | lyric | Клод Дебюсси — Clair de lune |
| impressionism | silence | Эрик Сати — Gnossienne No. 1 |
| impressionism | sacred | Габриэль Форе — In Paradisum |
| twentieth | action | Сергей Прокофьев — Montagues and Capulets |
| twentieth | lyric | Морис Равель — Pavane pour une infante défunte |
| twentieth | silence | Густав Малер — Symphony No. 5: Adagietto |
| twentieth | sacred | Клод Дебюсси — La cathédrale engloutie |
| twentieth | abstract | Клод Дебюсси — Arabesque No. 1 |

## Общий фон вне картин

Пул `gallery` (случайный выбор без немедленного повтора): `medieval-lyric`, `renaissance-lyric`, `baroque-lyric`, `nineteenth-lyric`, `impressionism-lyric`, `twentieth-lyric`.

## Вес, начало и лицензии

- У 20 из 25 треков срезано пустое начало: всего 35,9 с, максимум 6,92 с (`twentieth-silence`). Порог — устойчивый RMS выше −50 dBFS (5 окон по 20 мс); перед найденным началом оставлен запас 0,12 с. После перекодирования ведущая тишина не превышает 0,18 с.
- Все треки выровнены по RMS −28 dBFS. Если пик при этом превышал 0,95, усиление ограничено по пику (без клиппинга).
- Лицензии: 8 public domain, 6 CC BY (2.5/3.0), 8 CC BY-SA (2.0/3.0/4.0), 2 CC0, 1 EEF OAL-1. Ссылки на исходные файлы и сведения об авторах — в `tools/music.json` и `music.html`.
- У всех треков есть исходная страница Wikimedia Commons; названия композиций ведут на неё в `music.html`.

## Плеер (`assets/js/ambient.js`)

- Два HTMLAudio-элемента: смена тона/эпохи — плавный переход 1,5 с (первый запуск — 2,2 с).
- Приглушение под аудиогид — до 40% обычного уровня; после закрытия просмотра возвращается 100%.
- `gallery`: 6 лирических треков, после окончания — случайный следующий (не тот же). Для одиночной ячейки трек зациклен.
- Сохранены API и состояния `Ambient`: `start`, `setEnabled`, `setMood`, `pause`, `resume`, `duck`, `enabled`, `ready`, `state`, `mood`.
- `app.js` больше не угадывает настроение по словам в названии: он читает ключ `p.music` из `data.js`.

## Проверки

- `node tools/smoke.mjs http://127.0.0.1:8123` — без ошибок консоли.
- `node tools/audio-smoke.mjs http://127.0.0.1:8123` — 25 треков, 836 картин, 23 используемых ключа; переходы на `baroque-silence`, `twentieth-abstract`, `renaissance-lyric`; duck 1 → 0,4 → 1; звук off/on; страница кредитов 25 строк.
- Все 25 аудио URL и обновлённые JS/CSS — HTTP 200 локально.

## Версии

`data.js?v=20261221c`, `ambient.js?v=20261221a`, `app.js?v=20261221a`, `main.css?v=20261221a`, `MUSIC_VERSION=20261221a`.

## Замена XIX век · Тишина — 21.12.2026

Бетховен, «Eroica: Marcia funebre» заменён на **Ференца Листа — Funérailles** (Jorge Bolet, 1960; Wikimedia Commons, public domain; 10:41 после среза 4,08 с пустого начала). Файл `assets/music/nineteenth-silence.m4a`; `MUSIC_VERSION=20261221b`, `data.js?v=20261221g`. Покрытие и число треков не изменились.

## Возврат нейтрального gallery — 21.12.2026

Записанные треки картин включаются только в полноэкранном просмотре после кнопки «Воспроизвести» и звучат приглушённо под аудиогид; после закрытия просмотра возвращается прежний генеративный Web Audio `gallery` (те же аккорды, колокола и калибровка). На всех остальных страницах, включая страницу картины до нажатия Play, звучит только `gallery`. Ссылка «Музыка и лицензии» с главной убрана; `music.html` остаётся по прямому адресу. `ambient.js?v=20261221b`, `app.js?v=20261221c`, `main.css?v=20261221b`.

## Замена XIX век · Тишина — выбор пользователя, 21.12.2026

По выбору пользователя трек слота заменён на **Эдварда Грига — «Смерть Осе» (Åse's Death)** из «Пер Гюнта», Musopen Symphony Orchestra, CC0, 4:33 после среза 0,94 с пустого начала. Файл `assets/music/nineteenth-silence.m4a`. `MUSIC_VERSION=20261221c`, `data.js?v=20261221h`. Покрытие не изменилось.

## Tizen: конец аудиогида и музыка под комментарий — 22.12.2026

Причина повтора аудиогида: Tizen после `ended` сам возобновляет воспроизведение при установке `currentTime=0`. Убраны сбросы `currentTime` после конца (в `play`-guard и `closeWatch`), `loop/autoplay` явно выключены; ручной повтор кнопкой «Воспроизвести» сохранён. Второй баг: Tizen не даёт звучать двум HTMLAudio-элементам одновременно. Записанные треки картин теперь играют через Web Audio `AudioBufferSourceNode` в общем AudioContext (буфер загружается fetch + decodeAudioData), приглушение — GainNode 0.4; HTMLAudio-аудиогид их не вытесняет. `ambient.js?v=20261222a`, `app.js?v=20261222a`.
