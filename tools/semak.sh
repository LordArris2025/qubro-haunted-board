#!/usr/bin/env bash
# semak.sh : semakan langsung dari luar (GitHub, video, subreddit, post, Devpost, dokumen). Hanya membaca.
#
#   bash tools/semak.sh            # semua semakan (perlu internet)
#   bash tools/semak.sh --no-net   # hanya semakan dalam folder ini
#   bash tools/semak.sh --keep     # simpan salinan klon GitHub untuk diperiksa
#
# Baris:  [OK] baik   [GAGAL] mesti dibaiki   [?] skrip tak dapat sahkan (Reddit sering sekat skrip): semak dalam Incognito.
set -uo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
command -v python3 >/dev/null 2>&1 || { echo "python3 tidak ditemui"; exit 2; }
exec python3 -I "$HERE/semak.py" "$@"
