# HTTP API

All routes are served by the Hono server inside Devvit. Types live in `src/shared/api.ts`. Errors are `{ "status": "error", "message": string }` with HTTP 400, 401, 409 or 500.

## Public (client) endpoints
| Method and path | Body | Returns |
|---|---|---|
| `GET /api/init` (`?peek=1` from the splash card) | none | `InitResponse`: `board`, `username` (or null), `isToday`, `savedActions`, `ghost` (`{name, rolls, path}` or null), `community` (`{escaped, grabs, duelsPlayed, duelsWon}`), `forfeited` (true when this load counted an unfinished duel as lost; never with `?peek=1`), `finished` (if done), `streak`, `leaderboard` (top 10), `totalPlayers`, `secondsToNext` |
| `POST /api/progress` | `{ date, actions }` | `{ type:'progress', ok:true }`. Saves only if every action is legal and continues the saved run (a stale shorter list is ignored; a different run gets 409). Clears the open-duel record once the duel is played. For logged-out viewers it returns ok and stores nothing. |
| `POST /api/duel-start` | `{ date, actions }` | `{ type:'duelStart', ok:true }`. Called just before a duel opens: the run must be legal, end at a duel and continue the saved run. Saves it and records the open duel; leaving it counts as lost on the next `/api/init`. |
| `POST /api/complete` | `{ date, actions }` | `CompleteResponse`: `scored`, `finished {stats, rank, shareText}`, `streak`, `leaderboard`, `totalPlayers`, `ghost`, `community`. Rejects illegal or unfinished runs, and (before the first scored finish) a run that does not continue the saved run (409). |

`Action` = `{k:'roll'}` | `{k:'ghost', useCharm}` | `{k:'treasure', accept}` | `{k:'duel', moves:[{t, at?}], reward:'charm'|'steps'}`. `t` is milliseconds since the duel began; `at` is the grave, candle, hand (0 left, 1 right), knot cell or skull place tapped (not used on the wheel). At most 24 moves. `reward` is only used for chest duels.

## Internal (platform) endpoints
| Path | Trigger |
|---|---|
| `POST /internal/menu/post-create` | Moderator menu item. Creates today's post (idempotent). |
| `POST /internal/scheduler/daily-post` | Cron `0 0 * * *` (UTC). |
| `POST /internal/triggers/on-app-install` | `onAppInstall`. |

The board date comes from the post's `postData.date`; invalid or future dates fall back to today (UTC).
