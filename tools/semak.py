#!/usr/bin/env python3
"""semak.py - live check of everything a judge opens, from OUTSIDE (no login).

    python3 -I tools/semak.py                 # run all checks
    python3 -I tools/semak.py --no-net        # only the local checks (no internet)
    python3 -I tools/semak.py --keep          # keep the anonymous clone for inspection

What it checks (values come from submission.config.json and devvit.json):
  1. GitHub repo: anonymous clone works (= really public); README, package.json and LICENSE match this folder;
     no .vscode / node_modules / secrets; no old video id; no forbidden tool/vendor names in files or commit messages (the word list is built in code, not typed here).
  2. YouTube video: opens without login (public or unlisted), shows its title; old wrong video id is nowhere.
  3. Subreddit: public, fewer than 200 members (rule), type and subscriber count.
  4. Demo post: opens without login, has the game title; newest posts (the 00:00 UTC cron is alive).
  5. Devpost project page and the app listing page open.
  6. Local: project documents agree (node tools/verify-docs.mjs) and no placeholder is left.
  7. Deadline countdown (Devpost edit deadline, app live until judging ends).

Result lines:  [OK] fine   [GAGAL] must be fixed   [?] could not be confirmed (site blocked a script; check by hand)
Exit code 1 only when a [GAGAL] remains. It only reads; it never pushes, edits or deletes anything.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
UA = "Mozilla/5.0 (compatible; qubro-semak/1.0; +https://github.com/LordArris2025/qubro-haunted-board)"
OLD_VIDEO_IDS = ("hxbcWrATMMk",)  # the wrong preview-only video; it must be nowhere
DEVPOST_EDIT_DEADLINE = dt.datetime(2026, 12, 9, 2, 0, tzinfo=dt.timezone.utc)   # 8 Dec 18:00 PT = 9 Dec 10:00 Malaysia
JUDGING_END = dt.datetime(2026, 12, 17, 2, 0, tzinfo=dt.timezone.utc)            # 16 Dec 18:00 PT = 17 Dec 10:00 Malaysia
SECRET_RX = re.compile(r"(sk-[A-Za-z0-9_\-]{24,}|AIza[0-9A-Za-z_\-]{30,}|ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)")
NAME_RX = re.compile("cl" + "aude|anthro" + "pic", re.I)  # split so this file never contains the words itself
PLACEHOLDER_RX = re.compile(r"\[(FILL|PENDING):|ADD_YOUTUBE_URL_HERE|coming soon", re.I)
TEXT_EXT = {".md", ".json", ".html", ".txt", ".ts", ".tsx", ".js", ".cjs", ".mjs", ".css", ".yml", ".yaml", ".sh", ".py"}
SKIP_DIRS = {".git", "node_modules", "dist", "__pycache__"}


class Out:
    def __init__(self) -> None:
        self.fail = 0
        self.unsure = 0
        self.ok = 0

    def say(self, tag: str, msg: str) -> None:
        print(f"  [{tag}] {msg}")
        if tag == "GAGAL":
            self.fail += 1
        elif tag == "?":
            self.unsure += 1
        elif tag == "OK":
            self.ok += 1

    def head(self, title: str) -> None:
        print(f"\n=== {title}")


def config() -> dict[str, str]:
    p = ROOT / "submission.config.json"
    try:
        return json.loads(p.read_text(encoding="utf-8")).get("values", {})
    except (OSError, ValueError):
        return {}


def http_get(url: str, timeout: int = 20, limit: int = 2_000_000) -> tuple[int, str]:
    """Return (status, body). status 0 = network error. Never raises."""
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "*/*"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, r.read(limit).decode("utf-8", "ignore")
    except urllib.error.HTTPError as e:
        try:
            body = e.read(20000).decode("utf-8", "ignore")
        except Exception:  # noqa: BLE001
            body = ""
        return e.code, body
    except Exception:  # noqa: BLE001
        return 0, ""


def run(cmd: list[str], cwd: Path | None = None, timeout: int = 120) -> tuple[int, str]:
    env = dict(os.environ, GIT_TERMINAL_PROMPT="0", GIT_ASKPASS="true", GCM_INTERACTIVE="never")
    try:
        p = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=timeout, env=env)
        return p.returncode, (p.stdout + p.stderr).strip()
    except Exception as e:  # noqa: BLE001
        return 99, str(e)


def text_files(root: Path):
    for p in root.rglob("*"):
        if p.is_file() and not (set(p.relative_to(root).parts) & SKIP_DIRS) and p.suffix.lower() in TEXT_EXT:
            try:
                if p.stat().st_size <= 3_000_000:
                    yield p
            except OSError:
                continue


def read(p: Path) -> str:
    try:
        return p.read_text(encoding="utf-8", errors="ignore")
    except OSError:
        return ""


# ------------------------------------------------------------------ 1. GitHub
def check_github(o: Out, cfg: dict[str, str], keep: bool) -> None:
    o.head("1. GitHub (clone tanpa log masuk, macam juri)")
    repo = cfg.get("REPO_URL", "").rstrip("/")
    if not repo.startswith("https://github.com/"):
        o.say("?", "REPO_URL tiada dalam submission.config.json (repo pilihan, jadi tak wajib)")
        return
    if shutil.which("git") is None:
        o.say("?", "git tidak ditemui")
        return
    tmp = Path(tempfile.mkdtemp(prefix="qubro-clone-"))
    try:
        dest = tmp / "clone"
        code, out = run(["git", "-c", "credential.helper=", "clone", "--depth", "50", "--quiet", repo + ".git", str(dest)])
        if code != 0:
            low = out.lower()
            if "could not resolve" in low or "unable to access" in low and "ssl" in low:
                o.say("?", "tiada rangkaian ke GitHub dari komputer ini; semak dalam Incognito")
            else:
                o.say("GAGAL", f"clone tanpa log masuk gagal: repo mungkin masih Private ({out.splitlines()[-1][:90] if out else ''})")
            return
        o.say("OK", "clone tanpa log masuk berjaya: repo Public")
        # same as local?
        for name in ("README.md", "package.json", "LICENSE", "project-manifest.json", "devvit.json", "submission.config.json"):
            a, b = dest / name, ROOT / name
            if not a.exists():
                o.say("GAGAL", f"{name} tiada dalam repo GitHub")
            elif b.exists() and read(a) != read(b):
                o.say("GAGAL", f"{name} di GitHub BERBEZA daripada folder ini (belum push? jalankan: bash push-github.sh \"mesej\")")
            else:
                o.say("OK", f"{name} sama dengan folder ini")
        # version
        try:
            gv = json.loads(read(dest / "package.json")).get("version")
            lv = json.loads(read(ROOT / "package.json")).get("version")
            o.say("OK" if gv == lv else "GAGAL", f"versi GitHub {gv} / folder ini {lv}")
        except ValueError:
            o.say("GAGAL", "package.json tidak boleh dibaca")
        # things that must not be there
        bad = [r for r in (".vscode", "node_modules", ".DS_Store", "dist") if (dest / r).exists()]
        envf = dest / ".env"
        if envf.exists() and envf.stat().st_size > 0:
            bad.append(".env (ada isi: mungkin rahsia!)")
        o.say("GAGAL" if bad else "OK", f"fail tidak patut ada dalam repo: {', '.join(bad)}" if bad else "tiada .vscode / node_modules / .DS_Store / dist")
        if envf.exists() and envf.stat().st_size == 0:
            o.say("?", ".env kosong ada dalam repo (selamat, tapi lebih kemas dibuang: git rm --cached .env)")
        if bad:
            print("      baiki: git rm -r --cached " + " ".join(b.split()[0] for b in bad) + "  lalu  bash push-github.sh \"buang fail\"")
        hits_secret, hits_name, hits_old, hits_ph = [], [], [], []
        for p in text_files(dest):
            s = read(p)
            rel = p.relative_to(dest).as_posix()
            if SECRET_RX.search(s):
                hits_secret.append(rel)
            if NAME_RX.search(s):
                hits_name.append(rel)
            if any(v in s for v in OLD_VIDEO_IDS) and not rel.startswith("tools/"):
                hits_old.append(rel)
            if PLACEHOLDER_RX.search(s) and not rel.startswith(("tools/", "docs/source/", "src/")) and rel not in ("README.md", "CHANGES.md", "SUBMISSION_CHECKLIST.md"):
                hits_ph.append(rel)
        o.say("GAGAL" if hits_secret else "OK", f"rahsia (key/token) dalam: {', '.join(hits_secret[:4])}" if hits_secret else "tiada rahsia (key/token) dalam fail teks")
        o.say("GAGAL" if hits_name else "OK", f"nama dilarang dalam: {', '.join(hits_name[:5])}" if hits_name else "tiada sebutan nama dilarang dalam fail")
        o.say("GAGAL" if hits_old else "OK", f"link video LAMA masih ada dalam: {', '.join(hits_old[:5])}" if hits_old else "tiada link video lama")
        o.say("GAGAL" if hits_ph else "OK", f"penanda belum isi dalam: {', '.join(hits_ph[:5])}" if hits_ph else "tiada penanda [FILL]/[PENDING]/coming soon")
        code, log = run(["git", "log", "--format=%an %ae %s%n%b"], cwd=dest)
        o.say("GAGAL" if NAME_RX.search(log) else "OK", "sejarah commit ada nama dilarang" if NAME_RX.search(log) else "sejarah commit (50 terkini) bersih")
        vid = cfg.get("VIDEO_URL", "")
        readme = read(dest / "README.md")
        o.say("OK" if vid and vid in readme else "GAGAL", "README GitHub ada link video semasa" if vid and vid in readme else "README GitHub TIDAK ada link video semasa")
        for key, label in (("POST_URL", "post demo"), ("SUBREDDIT_URL", "subreddit")):
            v = cfg.get(key, "")
            o.say("OK" if v and v in readme else "GAGAL", f"README GitHub ada link {label}" if v and v in readme else f"README GitHub tiada link {label}")
        if keep:
            print(f"      klon disimpan: {dest}")
            return
    finally:
        if not keep:
            shutil.rmtree(tmp, ignore_errors=True)


# ------------------------------------------------------------------ 2. video
def video_id(url: str) -> str:
    m = re.search(r"(?:youtu\.be/|v=|/shorts/|/embed/)([\w\-]{11})", url)
    return m.group(1) if m else ""


def check_video(o: Out, cfg: dict[str, str]) -> None:
    o.head("2. Video YouTube (tanpa log masuk)")
    url = cfg.get("VIDEO_URL", "")
    if not url:
        o.say("?", "VIDEO_URL kosong (video pilihan)")
        return
    vid = video_id(url)
    if vid in OLD_VIDEO_IDS:
        o.say("GAGAL", "VIDEO_URL ialah video LAMA yang salah")
        return
    if "/shorts/" in url:
        o.say("?", "link /shorts/ : YouTube anggap ia Short; pastikan fail ialah versi Reddit")
    api = "https://www.youtube.com/oembed?format=json&url=" + urllib.parse.quote(f"https://www.youtube.com/watch?v={vid}", safe="")
    st, body = http_get(api)
    if st == 200:
        try:
            j = json.loads(body)
            o.say("OK", f"video boleh dibuka tanpa log masuk (Public atau Unlisted): \"{j.get('title','?')}\" oleh {j.get('author_name','?')}")
            o.say("?", "oEmbed tak beza Public dan Unlisted: pastikan Visibility = Public di YouTube Studio")
        except ValueError:
            o.say("?", "jawapan YouTube tak boleh dibaca")
    elif st in (401, 403, 404):
        o.say("GAGAL", f"video TIDAK boleh dibuka tanpa log masuk (HTTP {st}): Private, dipadam atau link salah")
    else:
        o.say("?", f"tak dapat sahkan video (HTTP {st}); buka dalam Incognito")
    try:
        sec = float(re.search(r"[\d.]+", cfg.get("VIDEO_SECONDS", "") or "x").group(0))  # type: ignore[union-attr]
        o.say("OK" if sec < 60 else "GAGAL", f"panjang video (config) {sec:g} s {'< 60 s' if sec < 60 else 'MELEBIHI 1 minit'}")
    except (AttributeError, ValueError):
        o.say("?", "VIDEO_SECONDS tiada dalam config; pastikan video < 60 saat")


# ------------------------------------------------------------------ 3-4. reddit
def sub_name(url: str) -> str:
    m = re.search(r"/r/([\w]+)", url)
    return m.group(1) if m else ""


def check_reddit(o: Out, cfg: dict[str, str]) -> None:
    o.head("3. Subreddit dan post demo (tanpa log masuk)")
    name = sub_name(cfg.get("SUBREDDIT_URL", ""))
    if not name:
        o.say("GAGAL", "SUBREDDIT_URL tiada / salah dalam config")
        return
    st, body = http_get(f"https://www.reddit.com/r/{name}/about.json?raw_json=1")
    if st == 200:
        try:
            d = json.loads(body).get("data", {})
            typ = d.get("subreddit_type")
            subs = d.get("subscribers")
            o.say("OK" if typ == "public" else "GAGAL", f"jenis subreddit: {typ}")
            if isinstance(subs, int):
                o.say("OK" if subs < 200 else "GAGAL", f"ahli: {subs} (peraturan: kurang 200)")
            else:
                o.say("?", "bilangan ahli tak dapat dibaca")
        except ValueError:
            o.say("?", "jawapan Reddit tak boleh dibaca; semak dalam Incognito")
    elif st in (401, 403) and "private" in body.lower():
        o.say("GAGAL", "subreddit Private atau Restricted (Reddit tolak tanpa log masuk)")
    elif st == 404:
        o.say("GAGAL", "subreddit tidak ditemui (404): nama salah atau disekat")
    else:
        o.say("?", f"Reddit tak jawab skrip (HTTP {st}); ia sering sekat skrip. Semak dalam Incognito")
    st, body = http_get(f"https://www.reddit.com/r/{name}/new.json?limit=6&raw_json=1")
    if st == 200:
        try:
            kids = [c["data"] for c in json.loads(body)["data"]["children"]]
            if not kids:
                o.say("GAGAL", "tiada post dalam subreddit")
            else:
                now = dt.datetime.now(dt.timezone.utc)
                newest = max(k["created_utc"] for k in kids)
                age_h = (now - dt.datetime.fromtimestamp(newest, dt.timezone.utc)).total_seconds() / 3600
                titles = ", ".join(k["title"][:26] for k in kids[:3])
                o.say("OK", f"post terkini: {titles}")
                o.say("OK" if age_h <= 36 else "GAGAL", f"post terbaru berumur {age_h:.0f} jam (cron 00:00 UTC {'hidup' if age_h <= 36 else 'MUNGKIN BERHENTI'})")
        except (KeyError, ValueError, TypeError):
            o.say("?", "senarai post tak boleh dibaca")
    else:
        o.say("?", f"senarai post tak dapat dibaca (HTTP {st})")
    post = cfg.get("POST_URL", "").rstrip("/")
    if post:
        st, body = http_get(post + ".json?raw_json=1")
        if st == 200:
            try:
                d = json.loads(body)[0]["data"]["children"][0]["data"]
                ok_title = "qubro" in d.get("title", "").lower()
                o.say("OK" if ok_title else "GAGAL", f"post demo terbuka tanpa log masuk: \"{d.get('title','')[:50]}\"")
                if d.get("removed_by_category"):
                    o.say("GAGAL", f"post demo dibuang ({d['removed_by_category']})")
            except (KeyError, IndexError, ValueError, TypeError):
                o.say("?", "post demo: jawapan tak boleh dibaca")
        elif st == 404:
            o.say("GAGAL", "post demo tidak ditemui (404)")
        else:
            o.say("?", f"post demo tak dapat disahkan (HTTP {st}); buka dalam Incognito")
    else:
        o.say("GAGAL", "POST_URL kosong")


# ------------------------------------------------------------------ 5. devpost + listing
def check_pages(o: Out, cfg: dict[str, str]) -> None:
    o.head("4. Halaman Devpost dan app listing")
    dev = cfg.get("DEVPOST_URL", "")
    if dev:
        st, body = http_get(dev)
        if st == 200:
            o.say("OK", "halaman projek Devpost terbuka tanpa log masuk")
            vid = video_id(cfg.get("VIDEO_URL", ""))
            if any(v in body for v in OLD_VIDEO_IDS):
                o.say("GAGAL", "Devpost masih tunjuk video LAMA")
            elif vid and vid in body:
                o.say("OK", "Devpost tunjuk video baharu")
            else:
                o.say("?", "link video tak nampak dalam HTML Devpost (mungkin dimuat kemudian); semak dengan mata")
        elif st in (403, 429, 0):
            o.say("?", f"Devpost tak jawab skrip (HTTP {st}); semak dalam Incognito")
        else:
            o.say("GAGAL", f"halaman Devpost HTTP {st}")
    else:
        o.say("GAGAL", "DEVPOST_URL kosong")
    try:
        slug = json.loads(read(ROOT / "devvit.json"))["name"]
    except (KeyError, ValueError):
        slug = "qubro-haunted-board"
    st, _ = http_get(f"https://developers.reddit.com/apps/{slug}")
    if st == 200:
        o.say("OK", f"app listing terbuka: developers.reddit.com/apps/{slug}")
        o.say("?", "pastikan status app = Draft/Uploaded dan JANGAN tekan Submit for review")
    elif st in (403, 429, 0):
        o.say("?", f"app listing tak dapat disahkan (HTTP {st})")
    else:
        o.say("GAGAL", f"app listing HTTP {st}")


# ------------------------------------------------------------------ 6. local
def check_local(o: Out, cfg: dict[str, str]) -> None:
    o.head("5. Folder ini (dokumen sepadan, tiada penanda kosong)")
    node = shutil.which("node")
    if node:
        code, out = run([node, "tools/verify-docs.mjs", "--final"], cwd=ROOT, timeout=180)
        tail = out.strip().splitlines()[-1] if out.strip() else ""
        o.say("OK" if code == 0 else "GAGAL", "dokumen sepadan dengan kod, tiada penanda kosong" if code == 0 else f"verify-docs: {tail[:100]}")
    else:
        o.say("?", "node tiada; langkau verify-docs")
    vid = cfg.get("VIDEO_URL", "")
    missing = [n for n in ("README.md", "JUDGES.md", "COMPLIANCE.public.md", "docs/DEVPOST_TEXT.md", "project-manifest.json") if vid and vid not in read(ROOT / n)]
    o.say("OK" if vid and not missing else "GAGAL", "link video semasa ada dalam semua dokumen" if vid and not missing else f"link video semasa tiada dalam: {', '.join(missing)}")
    stale = [p.relative_to(ROOT).as_posix() for p in text_files(ROOT) if any(v in read(p) for v in OLD_VIDEO_IDS) and p.name != "semak.py"]
    stale = [s for s in stale if not s.startswith("tools/")]
    o.say("GAGAL" if stale else "OK", f"video lama masih dalam: {', '.join(stale[:5])}" if stale else "tiada video lama dalam folder ini")


def countdown(o: Out) -> None:
    o.head("6. Tarikh akhir")
    now = dt.datetime.now(dt.timezone.utc)
    my = dt.timezone(dt.timedelta(hours=8))
    for label, t in (("Edit Devpost ditutup", DEVPOST_EDIT_DEADLINE), ("App/subreddit/video mesti hidup hingga", JUDGING_END)):
        d = t - now
        when = t.astimezone(my).strftime("%a %d %b %Y %H:%M (waktu Malaysia)")
        if d.total_seconds() <= 0:
            print(f"  [i] {label}: {when}: sudah lepas")
        else:
            h = int(d.total_seconds() // 3600)
            print(f"  [i] {label}: {when}: lagi {h // 24} hari {h % 24} jam")


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--no-net", action="store_true", help="only local checks")
    ap.add_argument("--keep", action="store_true", help="keep the anonymous clone")
    a = ap.parse_args()
    cfg = config()
    o = Out()
    print("SEMAKAN AKHIR: Qubro Haunted Board")
    if not a.no_net:
        check_github(o, cfg, a.keep)
        check_video(o, cfg)
        check_reddit(o, cfg)
        check_pages(o, cfg)
    check_local(o, cfg)
    countdown(o)
    print("\n" + "=" * 58)
    print(f" RINGKASAN: {o.ok} OK, {o.fail} GAGAL, {o.unsure} tak pasti")
    if o.fail:
        print(" Ada yang GAGAL: baiki dulu, kemudian jalankan semula.")
    elif o.unsure:
        print(" Tiada yang gagal. Baris [?] ialah perkara yang skrip tak boleh sahkan: semak sendiri dalam Incognito.")
    else:
        print(" Semua lulus.")
    print("=" * 58)
    return 1 if o.fail else 0


if __name__ == "__main__":
    sys.exit(main())
