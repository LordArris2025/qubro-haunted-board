# Changes

Versions are whole numbers (v1, v2, v3...). Every change, however small, gets the next number.

## 49.0.0
- Tools: semak.sh (live check of GitHub, video, subreddit, post, Devpost), skor.sh (simulated score by the official rules and criteria), set_video_url.py; leftover placeholder fixed in COMPLIANCE.public.md; .vscode and .env kept out of git

## 48.0.0
- Docs: Devvit upload counter note updated to 0.0.14 (same app code as v44)

## 47.0.0
- Verification record: logged-out play confirmed in an Incognito window (game opens, rolls and duels work, run not ranked or saved)

## 46.0.0
- Verification record: leaderboard and streak confirmed on a real phone (finished run on post 14: rank 1 of 1, day streak 1)

## 45.0.0
- Demo video link replaced with the correct Reddit footage video (youtu.be/-1vUzG8sn3U)

## 44.0.0
- 3D frame-rate guard made lenient (under 12 fps for three seconds, 4 s warm-up) so 3D is not switched off by short dips; toast says how to turn it back on.

## 43.0.0
- Public repository link added (GitHub). No code changed since v41 (Devvit 0.0.11).

## 42.0.0
- Docs: phone test (iPhone, Reddit app, 6 Dec), first live cron post (#13, 5 Dec) and submission recorded. No code changed since v41 (Devvit 0.0.11).

## 41.0.0
- Phone layout: 3D view above the board, roll panel sticks to the bottom (CSS only).

## 40.0.0
- Licence changed from MIT to AGPL-3.0-only (LICENSE, README, THIRD_PARTY, COMPLIANCE, package.json, manifest). No game or server code changed.

## 39.0.0
- Removed machine-specific paths from docs build scripts. No game or server code changed.

## 38.0.0
- iPhone sound: set audioSession to playback and unlock Web Audio on the first tap (silent switch / suspended context).

## 37.0.0
- Submission details filled (links, contact, author, video, Devpost); desktop test recorded. No game or server code changed.

## 36.0.0
- Docs: correct helper app name to devvit-dev-bot (checklist, compliance, live-app page). AUTHOR_NAME set to Lordharris2020 in submission.config.json. No game or server code changed.

## 35.0.0
- New full system documentation PDF (docs/Qubro-Haunted-Board-System-Documentation.pdf, 32 pages): overview, architecture, workflows with diagrams, domain rules, server and Redis model, client design, security model, privacy, tests, operations, limits, constants and file inventory. Source in docs/source (build.py, render.cjs). No game or server code changed.

## 34.0.0
- Documentation pass: Devpost text, JUDGES, video script (opening and victory party), eval results (build sizes, v33 browser check, honest sound/voice gap), USER_GUIDE section order. Screenshot 05 retaken with the snake rune.

## 33.0.0
- Opening now ends with the white ghost throwing a die onto the unrolled board (CSS 3D bone die, bounce, gold burst, throw and landing sounds). Decorative only. Opening is about 8.6 s before the fade.

## 32.0.0
- Opening plays every time the game opens (it no longer remembers a once-a-day limit), about 8 s, tap to skip.
- The board the white ghost unrolls is now that day's real board (tiles, ladders, ghost hands, chests, webs, traps, ambushes).
- A low, slow woman's voice welcomes the player and says to roll the dice and escape (on-device voice only, silent if none or muted).
- Safari-style autoplay block handled: if the browser keeps sound off until a tap, a short "Tap to enter" screen comes first so the opening has its sound.
- `qubro:intro` is no longer stored. Screenshot 23 retaken.

## 31.0.0
- Opening: fixed on wide (computer) screens, where only a thin strip of the scene showed; the whole scene now fits. Made much scarier: dead tree, gravestones (round-topped), iron fence, drifting clouds over a sickly moon, lightning and thunder, red eyes glowing in the attic, dark vignette. Screenshot 23 retaken.

## 30.0.0
- PRIVACY: the browser-storage list now includes `qubro:intro` (the date the opening last played).

## 29.0.0
- New opening (about 6.7 s): four ghosts (red, blue, yellow, white) drift to a haunted house under a full moon, three go in as the door creaks open, the white one unrolls the board across the floor. Plays once per day, tap to skip, skipped with reduced motion, synthesised sound that follows mute. Test Lab has a button to watch it. Screenshot 23 added.

## 28.0.0
- Test Lab: the Idle ghost and Victory party buttons moved to the top of the sheet (they were far down and easy to miss).

## 27.0.0
- The cross-shaped floor mark on the board (a grave marker) is replaced by a small snake, so the board has no religious symbol. Screenshots 03, 21 and 22 retaken; other screenshots that show the board still show the old mark.

## 26.0.0
- Fix: the idle ghost was silent on some machines because browsers load the voice list lazily and the first call saw nothing. The first line now waits for the list; the voice list is requested early; macOS novelty voices (Whisper, Bad News, Fred) are preferred. If no on-device English voice exists, the ghost plays a synthesised moan instead.

## 25.0.0
- The idle ghost is now big and floats up inside the hallway (3D room) view, with a low spoken voice (the device's own speech synthesis, on-device voices only; silent if none or muted). Three different lines. Screenshot 22 retaken.

## 24.0.0
- New idle ghost: if the game waits 25 s for a move, a small ghost floats up and tells the player to throw the dice (9 s, repeats while idle, any tap dismisses it). Still with reduced motion, soft sound unless muted. Test Lab button to watch it. Screenshot 22 added.

## 23.0.0
- Fix: in Friends mode every player rolled the same numbers (the daily dice are one sequence, so roll 1 was identical for all). Each player now reads the daily sequence from a different starting point. 3 new tests (100 in all).
- New escape party when someone reaches tile 64: fireworks, falling paper scraps, a dancing ghost in a party hat, a fanfare. In Friends mode it uses the winner's colour. Still and silent-safe with reduced motion or mute. Test Lab has two buttons to watch it. Screenshot 21 added.

## 22.0.0
- PRIVACY: clearer retention and deletion request path (Developer Terms 7.2, 7.3).

## 21.0.0
- Hall of Fame and typed names removed; Friends = Player 1-5 with colours, tinted dice

## 21.0.0
- Hall of Fame and typed names removed (the game has no free-text input now, to stay clear of Devvit Rules). Friends mode uses Player 1 to Player 5 with fixed colours and numbers; the die is tinted to the current player's colour. The ghost uses the Reddit username. 97 tests. Screenshots 02, 03, 19, 20 retaken; 17 and 18 removed.

## 20.0.0
- Players choose a name before they start (2 to 16 characters, checked on the server). All-time Hall of Fame (top 10, ranked by distance from par). A pale ghost flame races you along the path of the day's best run (tile path only, never duel taps). Community totals for the day. Friends mode: 2 to 5 people take turns on one device (local, not ranked). 35 new tests (112 in all). Screenshots 02, 03 retaken, 17 to 20 added.

## 19.0.0
- A saved run can no longer be rewound: progress and finish must continue the run the server has seen. Leaving a duel unfinished now counts it as lost, so a refresh cannot retry it. New duel-start call, 13 new tests (77 in all).

## 18.0.0
- Documentation brought up to date: current screenshots (splash, How to play, ghost choice and others), test count in the manifest (64) now checked automatically, bundle size, client file list, animations described for judges, known anti-cheat gaps stated. No game changes.

## 17.0.0
- A ghost now shoves your flame on the board: up the ladder when you climb, back down when you lose (after the bite scene). Test Lab previews for both.

## 16.0.0
- Losing now shows a ghost lunging and biting over the hallway view (full screen on phones), then dragging the player back tile by tile, with growl and bite sounds; preview button in the Test Lab

## 15.0.0
- Three new hazard duels: 4 Grave Grip (ghost hand), 5 Cut the Web (cobweb), 6 Skull Shuffle (bone trap). Winning escapes the hazard; losing applies it. Test Lab, How to play, docs updated; 64 tests.

## 14.0.0
- Test Lab numbers every duel (1 Graveyard Shoot, 2 Wheel of Souls, 3 Seance Candles) on its buttons, duel screen and copied report

## 13.0.0
- Test Lab for the local preview only: replay any duel (chest or ambush), throw any die value, play hazard sounds, copy a comment report, start a fresh practice run. Hidden on Reddit.

## 12.0.0
- 3D dice throw that bounces and lands on the rolled number, with bounce sounds; knives stick in the spinning wheel and stay visible with the verdict; roll text appears after the die lands

## 11.0.0
- More hazards (8-9 ghost hands, 4 cobwebs, 3 bone traps, 3 ghost ambushes) and three new ghost duels: Graveyard Shoot, Wheel of Souls, Seance Candles; brighter board; new duel and hazard sounds; docs and screenshots updated; 59 tests. Boards differ from v10.

## 10.0.0
- Haunted board redesign: coffin frame with candles and dripping blood, bone hands reaching from ghost tiles (faster near you), engraved runes, cobwebs, rusted gate and exit door, lantern darkness around the token, whispering omens

## 9.0.0
- Haunted atmosphere and eerie sound. Sound: synthesised dread bed (drone, wind, random creaks, whispers, cold bells, knocks) and horror event sounds (footsteps, bone dice, ghost shriek, heartbeat in duels, chest and door creaks) with reverb and a compressor; starts after the first tap, pauses when hidden, mute stops it. Visuals: mist, worn stone tiles, pulsing ghost tiles, candle-flame token, blinking eyes, red vignette and shake on a ghost grab, thick fog, eyes in the walls and a guttering lantern in 3D; reduced-motion switches the motion off. Removed the word house from the game text (board only). New moderator menu item to create an extra post for today. 53 tests. Screenshots retaken.

## 8.0.0
- Renamed everything to Qubro Haunted Board (game name, app slug qubro-haunted-board, post title, share text, menu label, UI, docs, folder and zip names). Screenshots and diagrams regenerated. Board generation is unchanged.

## 7.0.0
- App slug is now qubro-haunted-board: Devvit renamed the app on first upload (app listing https://developers.reddit.com/apps/qubro-haunted-board). devvit.json, package.json, manifest and all docs updated.

## 6.0.0
- Fix: preview crashed on a clean install (Cannot find package esbuild). The preview server now bundles the rule engine with Vite, which is a direct dependency. run.sh process matching narrowed to node processes only so it can never stop an unrelated shell.

## 5.0.0
- Built for the AI first-pass review: tools/verify-docs.mjs checks documents against code (version, slug, links, test count, devvit.json claims, dependency credits, secrets); submission.config.json + npm run fill replace every placeholder in one step; npm run check:final fails if any is left; named placeholders; real licences read from installed packages; par claim corrected (9 to 28 rolls).

## 4.0.0
- Docs rebuilt against the official rules: real Stage 2 criteria (Delightful UX, Polish, Reddity, Daily Content), feedback survey and video are optional, video under 1 minute on YouTube/Vimeo/Facebook/Youku, demo post and public subreddit or dr-admin-approve, availability until 16 Dec 6 PM PT, new-project statement, README sections mirror the reference submission, demo-video/README.md added.

## 3.0.0
- run.sh opens the browser by itself (NO_OPEN=1 to turn off), shows npm install progress, and never kills the shell that started it. Added npm run bump (whole-number versions).

## 2.0.0
- Added `run.sh`: first stops leftover services (processes tied to this folder and whatever holds the preview port; unrelated processes are not touched), then runs `preview`, `check`, `dev` or `deploy`.
- No game rule or API changes from 1.0.0.

## 1.0.0 (first public version)
- Daily board generator (UTC date seed), shared rule engine, 5-second treasure duel.
- Server-side replay verification, daily leaderboard, streaks, resume.
- Daily post: cron, moderator menu, install trigger; one post per UTC day.
- React UI, lazy-loaded Three.js view, Low-GFX, reduced motion, synthesised sound.
- 52 automated tests; documentation set; local preview server.
