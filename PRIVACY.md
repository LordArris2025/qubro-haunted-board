# Privacy

Qubro Haunted Board v46.0.0 stores the minimum needed to run a daily game.

**What it stores (Devvit Redis, per subreddit install):**
- Your Reddit **username** (from Devvit `context.username`) on the daily leaderboard and your saved result.
- Your **action log** for each day (rolls, choices, duel tap times) so a refresh resumes and the server can verify the run. In-progress logs expire after 3 days. A small marker (a number) records that a duel is open, so leaving it counts as lost; it expires after 3 days too.
- Your **streak** (current, best, last date).
- The **ghost**: for each day, only the tile after each roll of that day's best run (no taps, no choices), shown with your Reddit username, the board date and your rolls.
- **Daily totals** (escapes, ghost grabs, duels played and won): counts only, no personal data.
- **Friends mode** (Player 1 to Player 5) stays in your browser and is never sent to the server. No names are typed anywhere in the game.
- A daily post claim key (no personal data).

**Voice:** the opening has a woman's voice that welcomes you, and the idle ghost can speak using the device's own speech synthesis (on-device voices only), or moan with a sound the game makes itself. Nothing is recorded, uploaded or sent anywhere.

**What it does not do:** no ads, no analytics, no tracking, no external network requests, no cookies of its own, no email or real-name collection, no payments. Logged-out viewers are not identified or stored.

**Browser storage:** `localStorage` keeps only three preferences (`qubro:seenhelp`, `qubro:lowgfx`, `qubro:muted`). It is optional; the game works without it.

**Visibility:** the public leaderboard shows `u/username`, rolls, duels won and ghost grabs for that day's top 10.

**Retention and deletion:** keys are scoped by date and username. In-progress action logs and open-duel markers expire after 3 days; finished results, leaderboard rows, streaks and ghosts stay until the app is removed. If you want your data changed or deleted, or your Reddit account or the post it came from is deleted or removed, contact the developer at lordharris2020@gmail.com with your username and it will be deleted. When the app is uninstalled from a subreddit, that subreddit's data goes with it.

This app follows Reddit's Developer Terms and Devvit rules; it makes no claim of certification by Reddit.
