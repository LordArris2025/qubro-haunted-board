# Live app for judges

| | |
|---|---|
| Public test subreddit | https://www.reddit.com/r/qubro_haunted_boa_dev/ (public, under 200 members; if it is private, install https://developers.reddit.com/apps/devvit-dev-bot so admins can join) |
| Today's daily post | https://www.reddit.com/r/qubro_haunted_boa_dev/comments/1yc9h8o/qubro_haunted_board_12_20261204/ |
| App listing | https://developers.reddit.com/apps/qubro-haunted-board |

## Availability
The app stays installed, the subreddit stays public and the game stays free and unrestricted **until the Judging Period ends on 16 Dec 2026, 6:00 PM PT (17 Dec, 10:00 AM Malaysia time)**.

## Play
Open the daily post in the Reddit app or on new Reddit, tap **Enter the board**. No install, no extra login beyond Reddit. See [USER_GUIDE.md](USER_GUIDE.md).

## If the post is missing or stale
A moderator of the test subreddit can use the subreddit menu item **Create today's Qubro Haunted Board post**. It is idempotent: it creates one post per UTC day and otherwise reports that it exists. Older posts keep their own day's board.

## Deploy it yourself (for reviewers)
Shortcut: `./run.sh deploy` (stops old services, runs all checks, uploads).

```bash
git clone https://github.com/LordArris2025/qubro-haunted-board.git && cd qubro-haunted-board
npm install
npx devvit login
npx devvit upload          # or: npm run deploy
npx devvit install <your-test-subreddit> qubro-haunted-board
```
The `onAppInstall` trigger creates the first post.

## Verification record
| Check | Result |
|---|---|
| App uploaded and installed on the test subreddit | VERIFIED on 2026-12-04 |
| First post created by install trigger or menu item | VERIFIED on 2026-12-04 |
| Scheduled post appeared at 00:00 UTC | VERIFIED on 2026-12-05 |
| Run completed on a phone in the Reddit app | VERIFIED on 2026-12-06 |
| Run completed on desktop | VERIFIED on 2026-12-04 |
| Leaderboard and streak updated | [PENDING:leaderboard_streak] |
| Logged-out view loads and can play | [PENDING:logged_out] |
