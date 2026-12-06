# Verification results (v48.0.0)

Run on the build in this package. Re-run any time with the commands shown.

| Check | Command | Result |
|---|---|---|
| Type check | `npm run test:types` | clean |
| Lint | `npm run lint` | 0 problems |
| Unit and API tests | `npm run test:unit` | **100 passed, 0 failed** (4 files) |
| Production build | `npm run build` | succeeds; `dist/client` (game ~100 kB, React ~229 kB, lazy 3D ~539 kB), `dist/server/index.cjs` ~1.5 MB (v33) |
| Local preview, headless browser, 390×844 | `npm run preview` | on v33: the opening (frames of the die throw), tap to skip, a played run to a chest decision with no console errors. Earlier versions: a full run by script (v17), a 3-player friends game (v20), all six duels played to a win (v15). Sound and speech cannot be heard in headless tests |

## What the tests cover
**Generator (9):** PRNG determinism; date numbering; tile layout; **3,650 consecutive days** deterministic, valid and playable, and different day to day.
**Rule engine (37):** moves, ladders, ghosts, charm choice, cobwebs, bone traps, ambushes, treasure skip/duel, rewards (charm cap 2, +2 steps), penalties, one fight per chest or ambush, hazard duels (escape or effect), the six duels (deterministic, winnable, lost by doing nothing), **400 random complete runs replayed to identical results**, par run equals `board.par`, tampered runs rejected, a forged duel win changes the outcome, scoring order, share text.
**Friends mode (15):** each seat gets its own dice start (same daily sequence, same board), Player 1 to 5 labels and colours, whose turn is next, the round that ends the game, finished players skipped, ranking and ties, comment text.
**Server API (39):** init for new/old/future-dated posts; complete verifies, ranks, starts streak; only first finish counts; illegal, unfinished, extra-action, bad-date, bad-body runs write nothing; client score ignored; logged-out viewers not stored; two players ranked by rolls; streak growth/reset/older-board rule; community totals; the day's ghost (named by Reddit username) holds the tile path only (never duel taps) and is replaced only by a better run; progress save/resume; a saved run cannot be rewound (stale saves ignored, a lost duel cannot be swapped for a won one, a finished run must continue the saved run); leaving a duel counts it as lost once (duel-start, splash peek, record cleared when the duel is played, no record means the first return only records it); idempotent daily post, claim released on failure, moderator force-new-post. (Redis is an in-memory mock in tests.)

## Not verified yet (honest list)
- Behaviour inside the real Reddit app on physical phones.
- First live scheduled post at 00:00 UTC.
- Real Redis latency and the live leaderboard under load.
- Screen reader audit.
- How the synthesised sounds and the spoken voices actually sound on real devices (tested only with a fake voice list and a stubbed audio state; the Safari "Tap to enter" screen is simulated).
- Frame rate on low-end phones (a fallback guard exists, not benchmarked).
Status of each is tracked in [../COMPLIANCE.public.md](../COMPLIANCE.public.md) and [../docs/LIVE_APP_FOR_JUDGES.md](../docs/LIVE_APP_FOR_JUDGES.md).
