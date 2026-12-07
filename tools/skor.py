#!/usr/bin/env python3
"""skor.py - offline pre-flight score for Reddit's Game of the Day hackathon. Reads files only; never runs the game.

    python3 -I tools/skor.py              # short scorecard (start here)
    python3 -I tools/skor.py --why        # add the evidence behind every earned line
    python3 -I tools/skor.py --json out.json

It mirrors the OFFICIAL rules and judging criteria:
  STAGE 1  pass / fail gate: Devvit Web, README, app listing, demo post, description, English, original materials,
           no secrets, no placeholders. Any FAIL here means the scored criteria never apply.
  STAGE 2  four equal criteria, each simulated 0-25 (total 0-100):
           Delightful UX | Polish | Reddity | Daily Content.

HONEST LIMIT: this is a scan. A point means "a scan can see the feature in the code", not "the judges will love it".
Taste, fit-in-viewport, real-device feel and the human panel's view cannot be scanned and are listed as MANUAL.
Exit code 1 only when a Stage 1 FAIL remains."""
from __future__ import annotations

import argparse
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SKIP = {".git", "node_modules", "dist", "__pycache__"}
SECRET_RX = re.compile(r"(sk-[A-Za-z0-9_\-]{24,}|AIza[0-9A-Za-z_\-]{30,}|ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)")
NAME_RX = re.compile("cl" + "aude|anthro" + "pic", re.I)  # split so this file never contains the words itself
PLACEHOLDER_RX = re.compile(r"\[(FILL|PENDING):|ADD_YOUTUBE_URL_HERE|coming soon", re.I)
VIDEO_RX = re.compile(r"(youtube\.com/(watch|embed|shorts)|youtu\.be/|vimeo\.com/\d)", re.I)
TEXT_EXT = {".md", ".json", ".html", ".txt", ".ts", ".tsx", ".js", ".cjs", ".mjs", ".css", ".yml", ".yaml", ".sh", ".py"}
MALAY_RX = re.compile(r"\b(yang|dan|untuk|tidak|tak|dengan|boleh|kita|saya|aku)\b", re.I)


def rd(rel: str) -> str:
    try:
        return (ROOT / rel).read_text(encoding="utf-8", errors="ignore")
    except OSError:
        return ""


def files(sub: str = "", exts: set[str] | None = None):
    base = ROOT / sub if sub else ROOT
    for p in base.rglob("*"):
        if p.is_file() and not (set(p.relative_to(ROOT).parts) & SKIP):
            if exts is None or p.suffix.lower() in exts:
                yield p


def grep(sub: str, rx: str, exts: set[str] | None = None, skip_tests: bool = True) -> list[str]:
    r = re.compile(rx)
    hit = []
    for p in files(sub, exts or {".ts", ".tsx", ".css", ".html"}):
        if skip_tests and ".test." in p.name:
            continue
        if r.search(p.read_text(encoding="utf-8", errors="ignore")):
            hit.append(p.relative_to(ROOT).as_posix())
    return hit


def count_tests() -> int:
    n = 0
    for p in files("src", {".ts", ".tsx"}):
        if ".test." in p.name:
            n += len(re.findall(r"^\s*(?:it|test)(?:\.each\([^)]*\))?\(", p.read_text(encoding="utf-8", errors="ignore"), re.M))
    return n


def cfg() -> dict[str, str]:
    try:
        return json.loads(rd("submission.config.json")).get("values", {})
    except ValueError:
        return {}


def devvit() -> dict:
    try:
        return json.loads(rd("devvit.json"))
    except ValueError:
        return {}


# ------------------------------------------------------------------ stage 1
def stage1() -> list[tuple[str, str, str]]:
    """(status, title, detail) with status PASS / FAIL / MANUAL."""
    R: list[tuple[str, str, str]] = []
    c, dv, pkg = cfg(), devvit(), {}
    try:
        pkg = json.loads(rd("package.json"))
    except ValueError:
        pass
    readme = rd("README.md")
    deps = {**pkg.get("dependencies", {}), **pkg.get("devDependencies", {})}
    entry = dv.get("post", {}).get("entrypoints", {})
    R.append(("PASS" if "@devvit/web" in deps and entry else "FAIL", "Built on Devvit Web with an interactive post", f"@devvit/web {deps.get('@devvit/web','-')}, entrypoints: {', '.join(entry) or 'none'}"))
    R.append(("PASS" if len(readme) > 3000 and re.search(r"how to play", readme, re.I) else "FAIL", "README.md at the root: describes the game and how to play", f"{len(readme)} characters"))
    slug = dv.get("name", "")
    R.append(("PASS" if slug and f"developers.reddit.com/apps/{slug}" in readme else "FAIL", "App listing link in README", f"developers.reddit.com/apps/{slug}"))
    sub, post = c.get("SUBREDDIT_URL", ""), c.get("POST_URL", "")
    R.append(("PASS" if sub and post and sub in readme and post in readme else "FAIL", "Demo post: subreddit and post links in README", ""))
    dt_ = rd("docs/DEVPOST_TEXT.md")
    R.append(("PASS" if len(dt_) > 1500 else "FAIL", "Text description of features and functionality", f"docs/DEVPOST_TEXT.md {len(dt_)} characters"))
    vid = c.get("VIDEO_URL", "")
    R.append(("PASS" if VIDEO_RX.search(vid) else "FAIL", "Demo video link on YouTube/Vimeo (optional but set)", vid or "empty"))
    R.append(("MANUAL", "Video under 1 minute, shows the game on its device, Public", f"config says {c.get('VIDEO_SECONDS','?')}; run tools/semak.sh to check it opens without login"))
    ptxt = rd("README.md") + rd("docs/USER_GUIDE.md") + rd("docs/DEVPOST_TEXT.md")
    malay = len(MALAY_RX.findall(ptxt))
    R.append(("PASS" if malay < 8 else "FAIL", "Submission text is in English", f"{malay} Malay stop-words found (heuristic)"))
    media = [p.relative_to(ROOT).as_posix() for p in files("src", {".mp3", ".wav", ".ogg", ".m4a", ".mp4", ".woff", ".woff2", ".ttf", ".otf"})]
    media += [p.relative_to(ROOT).as_posix() for p in files("public", {".mp3", ".wav", ".ogg", ".m4a", ".mp4", ".woff", ".woff2", ".ttf", ".otf"})] if (ROOT / "public").exists() else []
    tp = rd("THIRD_PARTY.md")
    R.append(("PASS" if not media and "No third-party" in tp else "FAIL", "Original materials only (no audio/video/font files; THIRD_PARTY.md says so)", ", ".join(media[:4]) or "no media files in src/ or public/"))
    secrets, names, ph = [], [], []
    for p in files("", {e for e in TEXT_EXT}):
        rel = p.relative_to(ROOT).as_posix()
        s = p.read_text(encoding="utf-8", errors="ignore")
        if SECRET_RX.search(s):
            secrets.append(rel)
        if NAME_RX.search(s):
            names.append(rel)
        if PLACEHOLDER_RX.search(s) and not rel.startswith(("tools/", "docs/source/", "src/")) and rel not in ("README.md", "CHANGES.md", "SUBMISSION_CHECKLIST.md"):
            ph.append(rel)
    R.append(("PASS" if not secrets else "FAIL", "No secrets (keys, tokens) in files", ", ".join(secrets[:4])))
    R.append(("PASS" if not names else "FAIL", "No forbidden tool/vendor names in files", ", ".join(names[:5])))
    R.append(("PASS" if not ph else "FAIL", "No open placeholders ([FILL], [PENDING], coming soon)", ", ".join(ph[:5])))
    R.append(("PASS" if (ROOT / "LICENSE").exists() and "AGPL" in rd("LICENSE")[:2000] else "FAIL", "Licence file present", "AGPL-3.0-only" if "AGPL" in rd("LICENSE")[:2000] else "missing"))
    pay = grep("src", r"stripe|paypal|checkout|purchase\(", {".ts", ".tsx"})
    R.append(("PASS" if not pay else "FAIL", "Free to play: no payment code", ", ".join(pay[:3])))
    R.append(("MANUAL", "App uploaded but NOT submitted for publishing (status Draft)", "check developers.reddit.com/apps/<app>/review-status: do not press Submit"))
    R.append(("MANUAL", "Subreddit Public and under 200 members", "run tools/semak.sh (it reads about.json) or check in an Incognito window"))
    return R


# ------------------------------------------------------------------ stage 2
def item(name: str, pts: float, ok: bool, evidence: str) -> dict:
    return {"name": name, "max": pts, "got": pts if ok else 0.0, "evidence": evidence}


def stage2() -> dict[str, list[dict]]:
    ntests = count_tests()
    aria = sum(len(re.findall(r"aria-", p.read_text(encoding="utf-8", errors="ignore"))) for p in files("src/client", {".tsx"}))
    dv = devvit()
    cron = dv.get("scheduler", {}).get("tasks", {}).get("daily-post", {}).get("cron", "")
    duel_kinds = re.search(r"DUEL_KINDS[^=]*=\s*\[([^\]]*)\]", rd("src/shared/duel.ts"))
    nduels = len(re.findall(r"'[a-z]+'", duel_kinds.group(1))) if duel_kinds else 0
    docs_needed = ["README.md", "docs/USER_GUIDE.md", "docs/ARCHITECTURE.md", "docs/API.md", "PRIVACY.md", "THIRD_PARTY.md"]
    docs_have = [d for d in docs_needed if len(rd(d)) > 400]
    verify_ok, verify_note = None, "node not found"
    if shutil.which("node"):
        try:
            p = subprocess.run(["node", "tools/verify-docs.mjs"], cwd=ROOT, capture_output=True, text=True, timeout=120)
            verify_ok, verify_note = p.returncode == 0, (p.stdout.strip().splitlines() or ["-"])[-1][:80]
        except Exception as e:  # noqa: BLE001
            verify_note = str(e)[:60]
    s: dict[str, list[dict]] = {}
    s["Delightful UX"] = [
        item("Splash card on the feed (first impression)", 3, (ROOT / "src/client/splash.html").exists() and (ROOT / "src/client/splash.tsx").exists(), "splash.html + splash.tsx"),
        item("How-to-play sheet and contextual hints", 3, (ROOT / "src/client/HowToSheet.tsx").exists(), "HowToSheet.tsx"),
        item("Phone layout (media query, sticky roll panel)", 3, bool(grep("src/client", r"@media\s*\(max-width", {".css"})), ", ".join(grep("src/client", r"@media\s*\(max-width", {".css"})[:2])),
        item("Reduce Motion respected", 3, bool(grep("src/client", r"reduceMotion|prefers-reduced-motion")), f"{len(grep('src/client', r'reduceMotion|prefers-reduced-motion'))} files"),
        item("Low-GFX / 2D fallback when 3D is slow", 3, (ROOT / "src/client/Board2D.tsx").exists() and bool(grep("src/client", r"Low-GFX")), "Board2D.tsx, Low-GFX toggle"),
        item("Sound with a mute control", 2, bool(grep("src/client", r"muted|mute")) and (ROOT / "src/client/sound.ts").exists(), "sound.ts"),
        item("Feedback and delight: dice, opening, celebration", 3, all((ROOT / f"src/client/{f}").exists() for f in ("Dice3D.tsx", "Intro.tsx", "Celebration.tsx")), "Dice3D, Intro, Celebration"),
        item("Accessible labels (aria-*, at least 30)", 3, aria >= 30, f"{aria} aria- attributes"),
        item("Idle nudge for waiting players", 2, (ROOT / "src/client/IdleGhost.tsx").exists(), "IdleGhost.tsx"),
    ]
    s["Polish"] = [
        item("Automated tests (at least 80)", 5, ntests >= 80, f"{ntests} tests"),
        item("Type check and lint configured", 3, (ROOT / "tsconfig.json").exists() and (ROOT / "eslint.config.js").exists(), "tsconfig.json, eslint.config.js"),
        item("Server replays every run (anti-cheat)", 4, bool(grep("src/server", r"replay", {".ts"})), ", ".join(grep("src/server", r"replay", {".ts"})[:2])),
        item("Full document set (README, guide, architecture, API, privacy, third party)", 4, len(docs_have) == len(docs_needed), f"{len(docs_have)}/{len(docs_needed)} present"),
        item("Errors shown to the player (toast / messages)", 2, bool(grep("src/client", r"toast|Toast")), "toast in client"),
        item("Clear end state: result sheet with a next step", 3, (ROOT / "src/client/ResultSheet.tsx").exists() and bool(grep("src/client", r"Copy for comment")), "ResultSheet.tsx, Copy for comment"),
        item("Documents agree with the code (verify-docs)", 2, bool(verify_ok), verify_note if verify_ok is not None else verify_note),
        item("No open placeholders", 2, not any(PLACEHOLDER_RX.search(rd(f)) for f in ("JUDGES.md", "COMPLIANCE.public.md", "docs/LIVE_APP_FOR_JUDGES.md", "docs/DEVPOST_TEXT.md")), "key documents"),
    ]
    s["Reddity"] = [
        item("Public leaderboard with u/username", 5, bool(grep("src/client", r"u/\$\{")), "ResultSheet.tsx"),
        item("Streaks", 4, bool(grep("src/server", r"streak", {".ts"})), "streak in server"),
        item("Share result in the comments (copy text)", 4, bool(grep("src/client", r"Copy for comment")), "Copy for comment"),
        item("Ghost of the day: the best run replayed for everyone", 4, bool(grep("src", r"getGhost|setGhost", {".ts", ".tsx"})), "ghost path"),
        item("Friends mode (2 to 5 players on one device)", 3, (ROOT / "src/shared/party.ts").exists(), "party.ts"),
        item("Community counter ('players escaped today')", 2, bool(grep("src/client", r"escaped today")), "splash.tsx"),
        item("Posted by the app itself on a schedule", 3, bool(cron) and bool(grep("src/server", r"submitCustomPost", {".ts"})), f"cron {cron or '-'}"),
    ]
    s["Daily Content"] = [
        item("Daily scheduler (cron in devvit.json)", 5, bool(cron), f"cron {cron or '-'}"),
        item("Board is generated from the date (same for everyone)", 5, (ROOT / "src/shared/dailyGenerator.ts").exists(), "dailyGenerator.ts"),
        item("Test proves thousands of days are valid and playable", 4, "3650" in rd("src/shared/generator.test.ts"), "generator.test.ts 3650 days"),
        item("Same dice sequence for all players", 3, bool(grep("src/shared", r"dice|Dice", {".ts"})), "shared engine"),
        item("Variety: at least 6 duel types", 4, nduels >= 6, f"{nduels} duel types"),
        item("Countdown to the next board", 2, (ROOT / "src/client/useCountdown.ts").exists(), "useCountdown.ts"),
        item("Fresh hazards each day (ladders and ghost hands vary)", 2, bool(grep("src/shared", r"ghost", {".ts"})) and (ROOT / "src/shared/dailyGenerator.ts").exists(), "generator"),
    ]
    return s


def opportunities() -> list[str]:
    o = []
    if not grep("src/server", r"setUserFlair|setPostFlair", {".ts"}):
        o.append("Flair for finishers (the brief names flair as a bonus)")
    if not grep("src/server", r"submitComment", {".ts"}):
        o.append("Optional comment posting for players who opt in")
    if not grep("src", r"snoovatar", {".ts", ".tsx"}):
        o.append("Snoovatar on the result card")
    if not grep("src/client", r"subscribe", {".tsx"}):
        o.append("Subscribe prompt on the result card")
    return o


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--why", action="store_true", help="show evidence for every line")
    ap.add_argument("--json", metavar="FILE")
    a = ap.parse_args()
    s1 = stage1()
    s2 = stage2()
    fails = [r for r in s1 if r[0] == "FAIL"]
    print("=" * 62)
    print(f" SKOR SIMULASI : {ROOT.name}")
    print("=" * 62)
    print(" PERINGKAT 1 (lulus / gagal)")
    for st, title, det in s1:
        mark = {"PASS": "[OK]    ", "FAIL": "[GAGAL] ", "MANUAL": "[SEMAK] "}[st]
        print(f"  {mark}{title}" + (f"  ({det})" if (a.why or st != "PASS") and det else ""))
    print(f" Keputusan Peringkat 1: {'GAGAL (' + str(len(fails)) + ')' if fails else 'LULUS'}")
    print("\n PERINGKAT 2 (4 kriteria sama berat, 0 hingga 25 setiap satu)")
    total = 0.0
    for name, items in s2.items():
        got = sum(i["got"] for i in items)
        mx = sum(i["max"] for i in items)
        total += got
        print(f"  {name:<16} {got:5.1f} / {mx:.0f}")
        for i in items:
            if i["got"] < i["max"]:
                print(f"      - belum dapat: {i['name']} (+{i['max']:g}) [{i['evidence']}]")
            elif a.why:
                print(f"      + {i['name']} (+{i['max']:g}) [{i['evidence']}]")
    print(f"  {'JUMLAH':<16} {total:5.1f} / 100   (simulasi: 100 = semua ciri yang skrip boleh nampak ada; BUKAN ramalan markah juri)")
    opp = opportunities()
    if opp:
        print("\n PELUANG BONUS (tak dikira dalam skor; brief sebut flair, komen, snoovatar)")
        for x in opp:
            print(f"  * {x}")
    manual = [r for r in s1 if r[0] == "MANUAL"]
    print("\n SEMAK SENDIRI (skrip tak boleh nilai)")
    for _, title, det in manual:
        print(f"  ? {title}")
    print("  ? Muat dalam skrin telefon, rasa main, kejelasan (juri manusia)")
    print("=" * 62)
    if a.json:
        Path(a.json).write_text(json.dumps({"stage1": s1, "stage2": s2, "total": total}, indent=2), encoding="utf-8")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
