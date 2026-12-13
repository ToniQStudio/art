# Тест озвучки: «Грачи прилетели»

Текст: `../guides-text/savrasov-rooks.txt` (214 слов).

## Версии

| Файл | Голос | Длительность |
|---|---|---|
| `savrasov-rooks-dmitry.m4a` / `.mp3` | `ru-RU-DmitryNeural`, мужской | 1:51.7 |
| `savrasov-rooks-svetlana.m4a` / `.mp3` | `ru-RU-SvetlanaNeural`, женский | 1:49.6 |

Обе версии — нейросетевой TTS Microsoft Edge, темп `-5%`, без изменения высоты тона. M4A — AAC 128 kbps, 44.1 kHz, стерео; MP3 — исходный поток 24 kHz.

## Команда генерации

```bash
PYTHONPATH=.tmp/tts-deps python3 -m edge_tts \
  -f tools/guides-text/savrasov-rooks.txt \
  -v ru-RU-DmitryNeural --rate=-5% \
  --write-media tools/guides-audio-test/savrasov-rooks-dmitry.mp3
```

## Статус

Это тест качества голоса, на сайт не выкладывался. Для публичного проекта нужен TTS-провайдер с лицензией на коммерческое/публичное использование; Edge TTS подходит только для прослушивания и сравнения.
