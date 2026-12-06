# Qubro Haunted Board: one page for judges

| | |
|---|---|
| Game | Qubro Haunted Board, v43.0.0 |
| Test subreddit (public) | https://www.reddit.com/r/qubro_haunted_boa_dev/ |
| Demo post running the game | https://www.reddit.com/r/qubro_haunted_boa_dev/comments/1yc9h8o/qubro_haunted_board_12_20261204/ |
| App listing | https://developers.reddit.com/apps/qubro-haunted-board |
| Demo video (optional, under 1 minute) | https://www.youtube.com/watch?v=hxbcWrATMMk |
| Devpost | https://devpost.com/software/qubro-haunted-board |
| Source | https://github.com/LordArris2025/qubro-haunted-board |
| Platform | Reddit Devvit Web (custom post: inline card + expanded game) |

## What it is

A daily puzzle-board game. Each UTC day the app posts a new haunted board. All players get the same 8×8 board and the same dice; the goal is tile 64 in the fewest rolls. Choices matter: spend or save a ghost-proof charm, risk or skip a treasure chest guarded by a ghost duel, and fight out of ghost hands, cobwebs, bone traps and ambushes (six different duels). One ranked run per day, a top-10 leaderboard, a day streak, and a comment-ready result line.

## 60-second way to try it

1. Open the daily post and tap **Enter the board** (the first visit shows a short How-to-play sheet).
2. Tap **Roll the dice** repeatedly. Hazards and ambushes start a duel on their own; each explains itself before **Begin the duel**. When a chest appears choose **Risk a duel** or **Skip the chest**; when a ghost hand appears and you hold a charm choose **Use charm** or **Fight the hand**.
3. On reaching tile 64 the report opens: rolls, duels won, ghost grabs, rank, streak, top 10 and **Copy for comment**.
4. Refresh mid-run: your run resumes. Leaving a duel open counts it as lost. After finishing, **Practice run** replays without changing your rank.
Step by step with screenshots: [docs/USER_GUIDE.md](docs/USER_GUIDE.md).

## Stage 1 (fits the theme and uses Devvit) and where the evidence is

| Question | Answer | Evidence |
|---|---|---|
| Is it a daily game? | Yes. New deterministic board and dice every UTC day, new post every day, per-day leaderboard and streak. | [README.md](README.md), `src/shared/dailyGenerator.ts` |
| Does it genuinely use Devvit? | Devvit Web custom post with inline and expanded entrypoints, server routes, Redis, scheduler, menu action, install trigger, `submitCustomPost`, toast and login prompt. | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), `devvit.json` |
| Is it playable without setup? | Yes, in the post, no install. Logged-out viewers can play (not ranked). | [docs/USER_GUIDE.md](docs/USER_GUIDE.md) |
| Is it original and clean? | Original code, inline SVG, procedural 3D, synthesised sound; no third-party assets or brands. | [THIRD_PARTY.md](THIRD_PARTY.md) |
| Documentation complete? | README, this page, compliance table, architecture, API, user guide, privacy, test results. | [COMPLIANCE.public.md](COMPLIANCE.public.md) |

## Stage 2 criteria (equally weighted) and where to look

- **Delightful UX:** a nine-second opening (four ghosts, a haunted house, a spoken welcome, the white ghost unrolls the day's board and throws a die; tap to skip), haunted-board theme with a 3D corridor that reacts to events, a 3D dice throw, a ghost that lunges and bites when you lose, ghosts that shove your flame up ladders and back down, fireworks and a dancing ghost when you escape, an idle ghost that nags you to roll, one-tap flow, a one-screen How-to-play sheet, large touch targets, readable board with a legend, synthesised sounds, Low-GFX and reduced-motion support, resume after refresh. Screenshots: [docs/images/](docs/images).
- **Polish:** loading and error states with Try again, save errors surfaced with a retry, no external requests, clean build, lint and type check, 100 tests ([eval/RESULTS.md](eval/RESULTS.md)).
- **Reddity:** its own identity (a shared haunted board game, not another word puzzle), `u/` leaderboard, a pale ghost flame that replays the day's best run, today's community totals (escapes, ghost grabs, duel win rate), a 2 to 5 player Friends mode on one device (Player 1 to Player 5, each with its own colour, no typed names), day number in the post title, a result line made for the comments, day streaks. Honest gap: no flair, auto-comments or snoovatars in this version.
- **Daily Content:** a new seeded board, dice and duel seeds every UTC day, checked for solvability and fair par; new post every day; per-day leaderboard; streak.

Under the hood (supporting Stage 1 and Polish): one shared rule engine for client and server, server-side replay verification (the client is never trusted), idempotent daily post creation. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Honest limits

- Not yet playtested on physical phones inside the Reddit app at the time of writing (see [COMPLIANCE.public.md](COMPLIANCE.public.md)).
- The server judges duel taps against the day's pattern, but cannot prove a human tapped; a modified client could produce winning taps.
- Leaving a duel unfinished counts it as lost and a saved run cannot be rewound, but both rely on what the server has seen: a modified client that skips the duel-start call or never sends progress is not stopped (details in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)).
- The game has no free-text input: no typed names, no Hall of Fame. The ghost and leaderboard show the Reddit username only. There is no in-app report button in this version.
- Friends mode is local to one browser: not ranked online, not saved on refresh.
- The app does not post comments or set flair.
- Leaderboard and streak depend on Devvit Redis and a logged-in Reddit user.
