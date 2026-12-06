# Architecture

![Architecture](images/architecture.png)

## 1. Layout
| Part | Path | Role |
|---|---|---|
| Shared | `src/shared` | `dailyGenerator.ts` (board), `game.ts` (rules, replay, score), `duel.ts`, `types.ts`, `api.ts`. Imported by client and server. |
| Server | `src/server` | Hono app; `routes/api.ts` game API; `routes/{menu,scheduler,triggers}.ts` platform hooks; `core/store.ts` Redis; `core/post.ts` daily post; `core/time.ts` UTC helpers. |
| Client | `src/client` | `splash.tsx` (inline card), `game.tsx` + `App.tsx` (expanded game), `useGame.ts`, `api.ts`, `Board2D`, `HouseView` + `scene3d.ts` (lazy), `DuelOverlay`, `Dice3D`, `Devour` (ghost bite), `Celebration` (escape party), `IdleGhost` (idle nag), `Intro` (opening), `Pusher` (ghost shove and drawn ladder), `ResultSheet`, `HowToSheet`, `PartySheets` (friends mode setup and result), `TestLab` (local preview only), `sound.ts`, `platform.ts`, `icons`, `themes.ts`. |

## 2. Daily board
`generateBoard(date)` seeds Mulberry32 with the FNV-1a hash of the UTC date string. It places 6 ladders (rise 8-20), 8-9 ghost hands (fall 8-22), 5 chests, 4 cobwebs, 3 bone traps (fall 4), 3 ambushes, a 400-roll dice sequence and 16 duel seeds. A candidate is accepted only if a breadth-first search shows the end is reachable, minimum rolls are 4-14, par (always roll, skip chests, no charms, every hazard hits, ambushes won) is 11-36, and ladders never land on 64. Up to 1,000 attempts per day. Same date gives the same board on any machine.

## 3. Rules (one engine)
State: tile, rolls, charms (max 2), duels played/won, chest-and-ambush fight count, grabs, used chests and ambushes, webbed flag, phase (`roll`, `ghost`, `treasure`, `duel`, `done`). Actions: `roll`, `ghost {useCharm}`, `treasure {accept}`, `duel {moves, reward}`. `applyAction` is pure and throws `IllegalActionError` on any illegal action. Reaching or passing 64 ends the run. `duel.ts` holds the six duels: their seeded patterns and one `judgeDuel` function used by client and server.

## 4. Run verification (anti-cheat)
![Verification](images/run-verification.png)

The client sends only the action list. The server rebuilds the board from the date, replays every action with the same engine, and computes the stats itself. It rejects: illegal or malformed actions, more than 1,200 actions, actions after the finish, unfinished runs on `/complete`, future or malformed dates. Client-sent scores are ignored. The first valid finish per day is stored with `hSetNX`; later finishes are practice. Leaderboard score = `rolls*10000 + (99-duelsWon)*100 + grabs` (lower is better).

**Limit:** the server judges each tap (time and target) against the seeded pattern, with minimum reaction times, but cannot prove a human produced it. A modified client could compute winning taps; all 400 dice of the day are also sent to the client.

**Saved runs and open duels (v19).** A saved run is never rewritten. `/api/progress`, `/api/duel-start` and `/api/complete` all require the submitted actions to continue the run the server has already saved (compared action by action). A shorter list that matches the start of the saved run is a late, stale save and is ignored; any other difference is refused with HTTP 409. Before a duel opens the client calls `/api/duel-start` with the run so far; the server replays it, checks it ends at a duel, saves it and records that a duel is open (`duel:{date}:{user}`). If the player leaves, the next time the game opens (`/api/init`, not the splash card's `?peek=1`) the server appends a no-move duel action, which every duel judges as lost, and clears the record. The record is cleared when the played duel arrives through `/api/progress`. Tests: `src/server/api.test.ts` ("a saved run cannot be rewound", "leaving a duel counts as a lost duel").

**Limits (not reproduced on Reddit):**
- The open-duel rule depends on the client calling `/api/duel-start`. If that call fails or times out (4 s) the duel still opens, so a bad connection is not punished; the first return then only records the duel and the second one counts it as lost. A modified client that never calls it, or that never sends progress and submits only a finished run, is not stopped.
- Rewinding is refused only against what the server has already seen. A run whose saves never reached the server can still be submitted as a whole.
- A second browser tab that plays a different path is refused with 409 once the first tab has saved.
- The ghost shows where the best run's flame was. The best run is whoever ranks 1 on that day's board, so a modified client that cheated its way to rank 1 would also appear as the ghost.
- An older day's post can still be finished and ranked on that day's leaderboard (streaks are not affected).

**Ghost and community totals (v20, names removed in v21).** On the first scored finish of a day the server adds the run to the day's totals and, if the player is now rank 1, stores the **ghost** under the Reddit username. The ghost is built by the server by replaying the run and keeping only the tile after each roll (`turnPath`); the browser never receives the duel taps, so a winning duel cannot be copied from it. These extras are best effort: a failure is logged and never turns a valid finish into an error. The game has no free-text input, so there are no names to filter.

**Friends mode (v20, v21)** is client-only: `src/shared/party.ts` holds the turn and ranking rules. Players are `Player 1` to `Player 5` with fixed colours (`SEAT_COLORS`), shown as a number too so colour is never the only clue; the die takes the current player's colour. Each seat reads the day's dice from a different start (`seatBoard`, a rotation of the same sequence; seat 0 is the daily sequence) so players do not roll identical numbers. Each player's run is replayed with the same engine; nothing is sent to the server, so it can never reach the leaderboard.

## 5. Redis keys
| Key | Type | Content |
|---|---|---|
| `lb:{date}` | sorted set | member username, score as above |
| `res:{date}` | hash | username to stats JSON (first finish) |
| `run:{date}:{user}` | string, 3-day expiry | saved in-progress actions |
| `duel:{date}:{user}` | string, 3-day expiry | run length at which an unfinished duel opened |
| `ghost:{date}` | string, 30-day expiry | `{name, rolls, path}` of that day's best run |
| `stats:{date}` | hash | escaped, grabs, duelsPlayed, duelsWon (first finishes only) |
| `streak:{user}` | hash | current, best, last date |
| `daily:{date}:post` | string | `pending` claim, then post id |

## 6. Daily post
![Daily cycle](images/daily-cycle.png)

Cron `0 0 * * *` calls `/internal/scheduler/daily-post`. The moderator menu item and `onAppInstall` call the same idempotent function. A Redis `set nx` claim prevents duplicates; on failure the claim is released so a retry can post. Posts carry `postData {date}` so an older post still shows its own board.

## 7. Streaks
Bumped only when finishing today's (UTC) board: consecutive day increments, a gap resets to 1, repeats the same day do nothing. Older boards never change the streak.

## 8. Client performance and animation
Moves are animated from the rule engine's events: a CSS 3D die, step-by-step walking, a ghost bite scene over the 3D view, and a ghost that shoves the flame up a drawn ladder or back down. All are skipped under reduced motion.

Inline splash is tiny (no 3D, no sound). The game loads Three.js lazily (separate `scene3d.js`, ~539 kB; main game chunk ~84 kB + React ~229 kB). A frame-rate guard (<18 fps twice) or missing WebGL falls back to the 2D board. No external fonts, images, audio files or network calls: the soundscape (`sound.ts`) is synthesised with Web Audio (oscillators, filtered noise, a generated reverb impulse, a compressor), and the atmosphere is CSS gradients and animations.

**Escape party (v23).** `Celebration.tsx` draws fireworks and paper scraps on a canvas (about 4 s, capped pixel ratio, no library) with an SVG ghost; `sfx.cheer()` is synthesised like the other sounds. It runs on the `finish` event, never blocks input, and is a still picture with reduced motion. The Test Lab has buttons to watch it.

**Idle ghost (v24, v25).** `App.tsx` arms a 25 s timer while the game is waiting for a move (roll, ghost choice or chest) and no sheet is open; any pointer, touch or key press resets it. When it fires, `IdleGhost.tsx` shows in the hallway view for 9 s (full screen on narrow layouts, like the bite), with `sfx.rise()` and the line from `idleLines.ts`. `voice.say()` in `sound.ts` speaks the line with the browser's `speechSynthesis`, only with an on-device English voice (`localService`), so no network voice is ever used; the first line waits up to 0.8 s for the browser's lazily loaded voice list; with none available the ghost plays a synthesised wordless moan (`moan()` in `sound.ts`); when muted it stays silent. Nothing is sent to the server. With reduced motion the ghost does not move.

**Opening (v29, v32, v33).** The ending is a CSS-3D bone die (`BoneDie`, six pip faces) thrown by the white ghost in a bounce arc onto the real board, with a gold burst on landing; it is decorative and does not touch the game state. `Intro.tsx` is one SVG scene (sky, moon, bats, a house with flickering windows, four ghosts with CSS keyframes on one 6.6 s timeline, a door that opens with a light beam, a dead tree, rounded gravestones, an iron fence, drifting clouds, a lightning flash with thunder, and eyes that glow in the attic) plus an HTML floor where the day's real board (the same tile classes and icons as the game, built from `board`) unrolls with a CSS perspective transform. About 8 s, then it fades out. It plays every time the game opens, never with reduced motion, and any tap or Escape skips it. It fits tall screens by cropping the sides and wide screens by showing the whole scene. Browsers such as Safari keep audio suspended until a tap, so `unlockAudio()` (resume raced against 250 ms) decides: if audio is blocked a "Tap to enter" gate comes first and the tap starts both the sound and the show. Sounds (`gust`, `wail`, `thunder`, `creak`, `unroll`, `chime`) are synthesised; `voice.narrate()` speaks two lines with the browser's `speechSynthesis`, preferring an on-device woman's English voice (Victoria, Samantha and similar) at low pitch and slow rate, never a network voice, and silent if none exists or when muted. Timers are cleared and speech is cancelled on skip. No images, video or fonts are loaded.

**Test Lab (developer tool):** when the page is served from `localhost` or `127.0.0.1` (the local preview), a **Test Lab** button replays any duel, die throw or sound. The button is not shown on any other host. It never calls the server and nothing it does is saved or ranked.

## 9. Known limitations
- Duel human-proofing (see section 4).
- Not yet playtested on real phones in the Reddit app.
- First live cron run unverified until deployed (menu item is the fallback).
- No comment posting or flair; no multi-subreddit leaderboard.
- Day numbers start at `FIRST_DAY` (set to the launch date).
