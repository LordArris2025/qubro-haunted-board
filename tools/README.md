# tools

Helper scripts for the project. They only read files unless stated; none of them pushes or deletes anything.

| Command | What it does |
|---|---|
| `bash tools/semak.sh` | Live check from outside, like a judge: anonymous GitHub clone (public, same as this folder, no `.vscode`/secrets/old links), YouTube video opens without login, subreddit public and under 200 members, demo post opens, newest post age (is the 00:00 UTC cron alive), Devpost page, app listing, documents agree, deadline countdown. Lines: `[OK]`, `[GAGAL]` must fix, `[?]` could not confirm (Reddit often blocks scripts: check in an Incognito window). |
| `bash tools/semak.sh --no-net` | Only the checks inside this folder. |
| `bash tools/skor.sh` | Offline simulated score: Stage 1 pass/fail from the official rules, Stage 2 for Delightful UX, Polish, Reddity, Daily Content (0 to 25 each). `--why` shows the evidence. A point means a scan can see the feature in the code, not that the judges will love it. |
| `python3 tools/set_video_url.py https://youtu.be/<id>` | Replaces the demo-video link in every document and the config. Then `npm run bump -- "video link"`, `./run.sh check`, `bash push-github.sh "video link"`. |
| `python3 -I -m unittest discover -s tools -p 'test_*.py'` | Tests for these scripts. |
| `node tools/verify-docs.mjs [--final]` | Documents agree with the code (`npm run check:docs`, `npm run check:final`). |

Dates used by `semak.sh`: Devpost edits close 8 Dec 2026 6 pm PT (9 Dec 10:00 Malaysia); the app, subreddit and video must stay live until judging ends, 16 Dec 2026 6 pm PT (17 Dec 10:00 Malaysia).
