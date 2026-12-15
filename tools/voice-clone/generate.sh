#!/bin/bash
set -euo pipefail

if [ "$#" -lt 3 ]; then
  echo "Использование: $0 <reference.wav|mp3|m4a> <text.txt> <output.wav> [lang]" >&2
  exit 2
fi

ROOT="/Users/user/Documents/deepseek-harness/default-workspace"
CHATBOX="$ROOT/.tools/chatterbox-mlx-uv/bin/chatterbox"
REF="$1"
TEXT_FILE="$2"
OUT="$3"
LANG="${4:-ru}"

if [ ! -f "$CHATBOX" ]; then
  echo "Не найден Chatterbox: $CHATBOX" >&2
  exit 1
fi
if [ ! -f "$REF" ]; then
  echo "Не найден образец голоса: $REF" >&2
  exit 1
fi
if [ ! -f "$TEXT_FILE" ]; then
  echo "Не найден текст: $TEXT_FILE" >&2
  exit 1
fi

mkdir -p "$(dirname "$OUT")"
HOME="$ROOT/.tools/chatterbox-home" HF_HOME="$ROOT/.tools/hf-cache" \
  "$CHATBOX" "$(cat "$TEXT_FILE")" --lang "$LANG" --voice "$REF" -o "$OUT"
