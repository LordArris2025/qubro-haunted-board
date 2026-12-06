# Devpost text (copy into the form)

**Name:** Qubro Haunted Board

**Tagline:** One haunted board a day, the same for everyone. Fewest rolls to tile 64 wins.

## Inspiration
Daily puzzle posts work on Reddit because everyone shares the same challenge and compares results in the comments. We wanted a board game with that rhythm: fair dice, real decisions, and a result you can paste in a thread.

## New project statement
New project created inside the Submission Period (after 11 Nov 2026): 11 Nov 2026. No earlier codebase reused.

## What it does
Every day at 00:00 UTC a new haunted board arrives as a Reddit post. Everyone gets the same 8×8 board and the same dice. Climb ladders; dodge ghost hands, cobwebs and bone traps; decide whether to spend a ghost-proof charm; and fight your way out in six different mini-games: Graveyard Shoot, Wheel of Souls and Séance Candles guard chests and ambushes; Grave Grip, Cut the Web and Skull Shuffle decide whether a ghost hand, cobweb or bone trap gets you. Chest duels are optional and win a charm or 2 free steps. Reach tile 64 in the fewest rolls. One ranked run per day, top-10 leaderboard, day streak, and a one-line result to paste in the comments.

## Community
A pale ghost flame races you along the path of the day's best run (tile path only, never the duel taps). The game shows today's totals for everyone: escapes, ghost grabs and duel win rate. Friends mode lets 2 to 5 people take turns on one device on the same board and dice (Player 1 to Player 5, each with its own colour and its own dice; the die is tinted to match). Escaping sets off fireworks, paper scraps and a dancing ghost; a nine-second opening (four ghosts walk to a haunted house, a woman's voice welcomes you, and the white ghost unrolls that day's board and throws a die onto it) welcomes you; a big ghost also floats up in the hallway and nags you, with a low spoken voice, if you leave the game waiting. The game has no typed text at all.

## Atmosphere
Dice are thrown in 3D. Lose and a ghost lunges and bites; ghosts then shove your flame across the board, and push you up ladders as they appear. The board is haunted on purpose: mist over worn stone tiles, pulsing ghost-hand tiles, a candle-flame token, eyes blinking in the dark, and an eerie soundscape synthesised entirely in code (drone, wind, creaks, whispers, bells, heartbeat in duels). No audio or image files are used. Reduced-motion, Low-GFX and mute are built in.

## How we built it
Reddit Devvit Web (inline splash card plus expanded React game), Hono server, Redis (leaderboard, results, streaks, saved runs), scheduler cron for the daily post, moderator menu and install trigger as fallbacks. One shared TypeScript rule engine runs in the browser and on the server: the server replays every submitted run and ignores client scores. Boards come from a seeded generator checked for solvability and fair par. Three.js corridor view is lazy-loaded with automatic 2D fallback.

## Challenges
Making daily boards always fair and solvable (tested over 3,650 days); making the leaderboard cheat-resistant without trusting the client; keeping the first load tiny inside a Reddit feed post.

## Accomplishments
100 automated tests including 400 fuzzed replays and tamper rejection; idempotent daily posting; no external assets or requests.

## What we learned
Deterministic generation plus server replay is a simple, strong pattern for fair daily games on Devvit.

## Honest limits
The server cannot prove a human played a duel. Leaving a duel open counts it as lost and a saved run cannot be rewound, but a modified client that skips the duel-start call or never sends progress is not stopped. There is no in-app report button. Friends mode is local and not ranked. Real-device playtest and the first live cron run are tracked in the live-app checklist. No flair, auto-comments or snoovatars yet.

## What's next
Weekly challenge boards, subreddit-vs-subreddit totals, optional comment posting for players who opt in.

**Built with:** Devvit Web, TypeScript, React, Three.js, Hono, Redis, Vite
**Links:** https://www.reddit.com/r/qubro_haunted_boa_dev/ · https://github.com/LordArris2025/qubro-haunted-board · https://www.youtube.com/watch?v=hxbcWrATMMk
