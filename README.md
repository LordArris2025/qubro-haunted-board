# Qubro Haunted Board

**Version 49.0.0** · A daily game for Reddit, built with Devvit Web · Entry for Reddit's "Game of the Day" hackathon (redditgameofday2026.devpost.com)

Every day (00:00 UTC) a new haunted board appears as a Reddit post. Everyone gets the **same 8×8 board and the same dice**. Climb ladders, dodge ghost hands, cobwebs and bone traps, fight your way out in six different mini-game duels, and reach tile 64 in the **fewest rolls**. One ranked run per player per day, a daily leaderboard, a day streak, and a one-line result you paste in the comments.

![Splash](docs/images/01-splash.png) ![Board](docs/images/03-board.png) ![Duel](docs/images/07-duel-running.png) ![Result](docs/images/08-result.png)

## Links

| | |
|---|---|
| Game name | Qubro Haunted Board |
| Version | 49.0.0 (see [CHANGES.md](CHANGES.md)) |
| App listing | https://developers.reddit.com/apps/qubro-haunted-board |
| Test subreddit (public, under 200 members) | https://www.reddit.com/r/qubro_haunted_boa_dev/ |
| Demo post running the game | https://www.reddit.com/r/qubro_haunted_boa_dev/comments/1yc9h8o/qubro_haunted_board_12_20261204/ |
| Demo video (optional, under 1 minute, public) | https://youtu.be/-1vUzG8sn3U |
| Devpost submission | https://devpost.com/software/qubro-haunted-board |
| Public repository (optional) | https://github.com/LordArris2025/qubro-haunted-board |
| For judges | [JUDGES.md](JUDGES.md) |
| Rule-by-rule compliance table | [COMPLIANCE.public.md](COMPLIANCE.public.md) |
| App slug | `qubro-haunted-board` (Devvit slugs are limited to 3-20 characters) |
| Versioning | every change goes up one whole number (v3, v4...): `npm run bump -- "what changed"` |
| License | AGPL-3.0 ([LICENSE](LICENSE)) |

## Documentation

| Document | What it covers |
|---|---|
| [COMPLIANCE.public.md](COMPLIANCE.public.md) | Official rule to evidence table, with the items still pending |
| [JUDGES.md](JUDGES.md) | One page for judges: 60-second try, Stage 1 and the four Stage 2 criteria |
| [docs/USER_GUIDE.md](docs/USER_GUIDE.md) | Player guide with screenshots |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Components, diagrams, daily cycle, anti-cheat, Redis keys, limits |
| [docs/API.md](docs/API.md) | HTTP endpoints and data shapes |
| [docs/LIVE_APP_FOR_JUDGES.md](docs/LIVE_APP_FOR_JUDGES.md) | Install, post and verify on a subreddit |
| [docs/images/](docs/images) | Screenshots and diagrams |
| [PRIVACY.md](PRIVACY.md) · [THIRD_PARTY.md](THIRD_PARTY.md) · [CHANGES.md](CHANGES.md) | Data handling, licences, version history |
| [eval/RESULTS.md](eval/RESULTS.md) | Test and verification results |

New here? Read How to play below, then [JUDGES.md](JUDGES.md).

## Competition entry

Built for **Reddit's Game of the Day hackathon** (Devpost). The challenge: a new daily game on Reddit's Developer Platform using Devvit Web and Interactive Posts. This is a **new project created inside the Submission Period** (which opened 11 Nov 2026, 12:00 PM PT): 11 Nov 2026. It reuses no earlier codebase; only public libraries (see [THIRD_PARTY.md](THIRD_PARTY.md)) and the public Devvit starter structure. It is not a previous hackathon winner and received no funding, contract or licence from Reddit (to be confirmed by the entrant on the Devpost form).

## The problem and inspiration

Daily puzzle posts work on Reddit because everyone faces the same challenge and compares results in the comments. Most daily games are word or number puzzles. We wanted a **board game with that rhythm**: fair shared dice, real decisions (spend or save a charm, risk a duel or skip it), and a result line worth pasting in a thread.

## How to play (30 seconds)

1. Open the daily post and tap **Enter the board**.
2. **Roll the dice** and walk the snake-shaped board from tile 1 (bottom-left) to tile 64.
3. **Ladders** lift you. Chests and every hazard start a duel, six different ones in all.
4. **Hazards** (win the duel to escape):
   - **Ghost hand:** Duel 4, **Grave Grip** (tap left and right in turn, 16 pulls). Lose and you are dragged down. If you hold a **ghost-proof charm** you may use it instead of fighting, or save it.
   - **Cobweb:** Duel 5, **Cut the Web** (cut 6 knots in order, one slip allowed). Lose and your next roll is halved (rounded up).
   - **Bone trap:** Duel 6, **Skull Shuffle** (follow the skull with the key, one guess). Lose and you fall back 4 tiles.
5. **Treasure chests** (optional) and **ghost ambushes** (forced) take turns with three duels:
   - Duel 1, **Graveyard Shoot:** shoot 4 of 6 rising ghosts with 6 silver bullets.
   - Duel 2, **Wheel of Souls:** throw knives at a ghost on a spinning wheel; land 2 of 3.
   - Duel 3, **Séance Candles:** watch 4 flames, then light them in the same order.

   Chest win: a charm (max 2) or 2 free steps; lose: back 2 tiles; skipping costs nothing. Ambush lose: back 6 tiles. Each chest and each ambush fights once per run.
6. Reaching or passing tile 64 wins. **Fewest rolls ranks first**; ties go to more duels won, then fewer ghost grabs.
7. Tap **Copy for comment** and paste: `Qubro Haunted Board #N | R Rolls | W/P Ghost Duels | G Ghost Grabs`.

Full guide: [docs/USER_GUIDE.md](docs/USER_GUIDE.md).

## Why it fits "daily game"

- **Same puzzle for everyone, new every day.** The board is generated from the UTC date (FNV-1a hash + Mulberry32): identical ladders, ghosts, hazards, chests, duel patterns and dice for every player. Skill is in decisions, not luck.
- **Bite-sized.** Par is 11 to 36 rolls depending on the day, so a run takes a few minutes. Easy to learn from the one-screen How-to-play sheet.
- **Satisfying daily loop and reasons to return.** Daily leaderboard, day streak, par target, comment-ready result.
- **Native to Reddit.** Interactive post, `u/` leaderboard, day number in the post title, result designed for the comments, streaks, a ghost of the day's best run and community totals for the day.
- **Fair by construction.** The server replays every submitted run with the same rule engine and ignores any score the client claims (known gaps are listed in [JUDGES.md](JUDGES.md)). Every generated board is checked for solvability (a test builds 3,650 days of boards).

## Features

- 8×8 snake board, 6 ladders, 8-9 ghost hands, 4 cobwebs, 3 bone traps, 3 ghost ambushes and 5 treasure chests per day.
- **3D dice throw** that bounces and lands on the rolled number; thrown knives stay stuck in the spinning wheel.
- **Lose and it eats you:** a ghost lunges and chomps, then shoves your flame back down the board.
- **Ghosts push you around:** take a ladder and a ghost shoves you up it; fall and one shoves you down.
- **Six different duels** (shooting, knife wheel, candle memory, pull-free tapping, knot cutting, skull shuffle), the same patterns for every player.
- Light 3D corridor view (Three.js, lazy-loaded) with automatic 2D fallback when WebGL is missing or slow, a manual **Low-GFX** toggle, and `prefers-reduced-motion` support.
- **Haunted atmosphere:** mist drifting over worn stone tiles, pulsing ghost-hand tiles, a candle-flame token, eyes blinking in the dark, a red vignette and board shake when a ghost grabs you, and a dim 3D hall with thick fog, eyes in the walls and a lantern that gutters.
- **Eerie sound, all synthesised in code (no audio files):** a quiet drone and wind bed with random creaks, whispers, cold bells and distant knocks; footsteps, rattling bone dice, a ghost shriek, a heartbeat during duels, a creaking chest and door. It starts after your first tap, pauses when the tab is hidden, and the speaker button mutes everything.
- Comfort: `prefers-reduced-motion` turns off flicker, shake and colour washes; Low-GFX turns off the 3D view. Flicker is slow (never a strobe).
- **The ghost of the day:** a pale flame races you along the board: the path of the day's best run. Only the tile after each roll is sent to the browser, never the duel taps, so a winning duel cannot be copied from it.
- **Community totals:** today's escapes, ghost-hand grabs and share of duels won across all players.
- **Escape party:** reaching tile 64 sets off fireworks, falling paper scraps, a dancing ghost in a party hat and a short fanfare (in a player's colour in Friends mode). It is still, and silent when muted, with reduced motion.
- **Opening:** every time the game opens, a nine-second opening plays (it ends with the white ghost throwing a die onto the unrolled board): four ghosts (red, blue, yellow and white) drift past a dead tree and gravestones to a haunted house under a sickly moon, lightning flashes and red eyes glow in the attic, three ghosts go in as the door creaks open, and the white one unrolls **that day's real board** across the floor, which becomes the game. A low, slow woman's voice welcomes you and says to roll the dice and escape (the device's own on-device voice; nothing is sent anywhere). If the browser keeps sound off until a tap, a short "Tap to enter" screen comes first. Tap anywhere to skip. It is skipped with reduced motion, and its sound and voice follow the mute button. All hand-drawn SVG and CSS, no images or video.
- **Idle ghost:** if the game waits 25 seconds for your move, a big ghost floats up in the hallway view, says (in a speech bubble and, if your device has an on-device English voice, out loud in a low, slow voice; otherwise as a synthesised ghostly moan) to throw the dice, stays nine seconds and comes back after another 25 s until you tap. Silent when muted. The voice uses the device's own speech synthesis and only on-device voices, so nothing is downloaded or sent anywhere.
- **Friends mode:** 2 to 5 people share one device and take turns on the same board (one roll per turn; each player reads the day's dice from a different starting point, so they do not all roll the same numbers). Players are Player 1 to Player 5, each with a fixed colour and number; the die takes the colour of whoever is rolling. The round someone escapes is the last, so everyone has the same number of turns. It is for fun, is not ranked online and is not saved if you refresh.
- Resume after refresh (progress saved server-side). Leaving a duel unfinished counts it as lost. Practice runs after your ranked run.
- Logged-out viewers can play but are not ranked or saved; a login prompt is shown.
- Idempotent daily posting: scheduler, moderator menu item and install trigger share one function.

## Devvit features used

| Feature | Use |
|---|---|
| Devvit Web interactive custom post, inline + expanded entrypoints | `splash.html` card in the feed, `game.html` expanded game (`requestExpandedMode`) |
| Server (Hono on Node) | `/api/*` for the game, `/internal/*` for platform hooks |
| Redis | leaderboard (sorted set), per-player results and saved runs, streaks, post claim key, ghost path, daily totals |
| Reddit API `submitCustomPost` | creates the daily post with `postData` carrying the board date |
| Scheduler | cron `0 0 * * *` posts the new board |
| Menu actions | moderator "Create today's Qubro Haunted Board post" (one per day) and "Create a NEW ... post" (extra, for testing) |
| Trigger `onAppInstall` | creates the first post on install |
| Client helpers | `showToast`, `showLoginPrompt`, `navigateTo`, `context.username` |

## How it works

![Architecture](docs/images/architecture.png)

One TypeScript rule engine in `src/shared` runs in the browser (for instant play) and on the server (for verification). The client only sends the list of actions; the server rebuilds the board from the date, replays every action, computes the stats itself and writes the first finish of the day to the leaderboard. Details: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Evaluation and tests

100 automated tests (generator over 3,650 days, rule engine, a 400-run replay fuzz, tamper rejection, server API with an in-memory Redis, streaks, idempotent daily post), type check, lint and build all pass. Results: [eval/RESULTS.md](eval/RESULTS.md).

## Honest limits

- **Not yet playtested on real phones inside the Reddit app at publication time**; checks so far are automated tests plus a local preview in a headless browser (see [COMPLIANCE.public.md](COMPLIANCE.public.md)).
- Duel patterns come from the shared engine, which also runs in the browser. The server judges the submitted taps against the day's pattern, but it **cannot prove a human tapped**: a modified client could produce winning taps.
- The first live scheduled post at 00:00 UTC is unverified until deployed (the menu item is the fallback).
- The game has no free-text input (no typed names). There is no in-app report button in this version.
- Friends mode runs only in the browser: nothing is sent to the server, so it is not ranked and a refresh ends the group game.
- Reddit-native extras not in this version: posting comments for the player, user flair, snoovatars. Streaks and a comment-ready result are included.
- Day numbering starts at `FIRST_DAY` in `src/shared/dailyGenerator.ts`; set it to the launch date.

## Build, run and test

Easiest: `./run.sh` stops any old services first (this project and the preview port only), then builds, starts the preview and opens your browser. Other modes: `./run.sh stop | check | dev | deploy`.

```bash
npm install            # .npmrc sets legacy-peer-deps
npm run test:types     # tsc --build
npm run lint
npm run test:unit      # 100 tests
npm run build          # vite build -> dist/client, dist/server
npm run preview        # local preview (not Reddit) at http://localhost:4173/splash.html
npm run check:docs     # documents agree with the code (version, slug, links, test count, licences)
npm run fill           # fills every [FILL:..] / [PENDING:..] token from submission.config.json
npm run check:final    # same checks, and fails if any placeholder is still open
npx devvit login && npm run deploy   # upload (needs your Reddit developer account)
bash tools/semak.sh    # live check as a judge sees it: public repo, video, subreddit, post (read-only)
bash tools/skor.sh     # offline simulated score for the rules and the four judging criteria
```

## Repository layout

```
devvit.json              Devvit config (entrypoints, scheduler, menu, trigger)
run.sh                   stop old services, then preview / check / dev / deploy
src/shared/              rule engine, daily generator, duel logic, API types (client AND server)
src/server/              Hono app, routes, Redis store, post creation
src/client/              React UI, Three.js scene, sounds, splash
submission.config.json   the only file you edit to finish the documents (then: npm run fill)
tools/                   preview server, document verifier, fill script, version bump, live check (semak), simulated score (skor)
docs/                    architecture, API, user guide, live-app guide, diagrams, images
eval/RESULTS.md          test and verification results
demo-video/README.md     video notes (the video itself is hosted on a public video site)
```

## Originality and credits

Original game design, code, art (inline SVG, procedural 3D) and sound (WebAudio). No third-party images, audio, fonts or brands. Libraries are listed in [THIRD_PARTY.md](THIRD_PARTY.md).

## License

AGPL-3.0, see [LICENSE](LICENSE). Third-party notices in [THIRD_PARTY.md](THIRD_PARTY.md).
