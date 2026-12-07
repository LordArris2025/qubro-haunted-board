#!/usr/bin/env python3
"""Replace the demo-video link everywhere in one go.

    python3 tools/set_video_url.py https://youtu.be/<id>

Reads the current VIDEO_URL from submission.config.json, replaces it in every text file of the project
(README, JUDGES, COMPLIANCE.public, docs, manifest, config), then prints what changed.
Afterwards: npm run bump -- "video link", ./run.sh check, zip, and  bash push-github.sh "video link".
It never touches node_modules, dist or .git."""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VIDEO_RE = re.compile(r"^https://(www\.)?(youtube\.com/(watch\?v=|embed/|shorts/)|youtu\.be/|vimeo\.com/\d)[\w\-./?=&%]+$", re.I)
SKIP = {".git", "node_modules", "dist", "__pycache__"}
EXT = {".md", ".json", ".html", ".txt", ".cjs", ".mjs", ".ts", ".tsx"}


def main(argv: list[str]) -> int:
    if len(argv) != 2 or not VIDEO_RE.match(argv[1]):
        print("usage: python3 tools/set_video_url.py https://youtu.be/<id>   (a public YouTube or Vimeo link)")
        return 2
    new = argv[1]
    cfg_path = ROOT / "submission.config.json"
    cfg = json.loads(cfg_path.read_text(encoding="utf-8"))
    old = cfg.get("values", {}).get("VIDEO_URL", "")
    if not old:
        print("VIDEO_URL is empty in submission.config.json: set it there, then run: npm run fill")
        return 1
    if old == new:
        print("already set to", new)
        return 0
    n = 0
    for p in sorted(ROOT.rglob("*")):
        if not p.is_file() or set(p.relative_to(ROOT).parts) & SKIP or p.suffix.lower() not in EXT:
            continue
        s = p.read_text(encoding="utf-8", errors="ignore")
        if old in s:
            p.write_text(s.replace(old, new), encoding="utf-8")
            c = s.count(old)
            n += c
            print(f"updated {p.relative_to(ROOT).as_posix()} ({c})")
    print(f"{n} place(s): {old} -> {new}")
    print("next: npm run bump -- \"video link\"  then  ./run.sh check  then  bash push-github.sh \"video link\"")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
