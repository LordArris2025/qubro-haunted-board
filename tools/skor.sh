#!/usr/bin/env bash
# skor.sh : skor simulasi ikut peraturan dan 4 kriteria juri (tanpa internet). Hanya membaca.
#
#   bash tools/skor.sh          # ringkasan pendek
#   bash tools/skor.sh --why    # tambah bukti bagi setiap baris
set -uo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
command -v python3 >/dev/null 2>&1 || { echo "python3 tidak ditemui"; exit 2; }
exec python3 -I "$HERE/skor.py" "$@"
