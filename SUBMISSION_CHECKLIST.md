# Submission checklist

**Deadline: 8 Dec 2026, 6:00 PM PT = 9 Dec 2026, 10:00 AM Malaysia time.** No changes after the Submission Period ends. Keep everything online until the Judging Period ends: **16 Dec 2026, 6:00 PM PT = 17 Dec, 10:00 AM Malaysia time**.

Run `./run.sh check` any time (documents vs code). Run `npm run check:final` last: it must pass before you submit. An AI reviewer screens first, so open placeholders, contradictions or broken links can cost the entry before a human sees it.

## Required by the rules
- [ ] Register on https://redditgameofday2026.devpost.com ("Join Hackathon") and sign up at developers.reddit.com.
- [ ] `./run.sh check` passes (types, lint, 100 tests, build).
- [ ] Set `FIRST_DAY` in `src/shared/dailyGenerator.ts` to the launch date (UTC); rebuild and re-test.
- [ ] `npx devvit login`, then `npm run deploy`. The app slug is `qubro-haunted-board` (3-20 chars). Devvit renames the app on upload if the name is taken or you change it: when that happens copy the new name into devvit.json, package.json, project-manifest.json and the docs; `npm run check:docs` reports any mismatch. Note the app listing link `developers.reddit.com/apps/qubro-haunted-board`.
- [ ] Create a **public** subreddit with **under 200 members** (or install https://developers.reddit.com/apps/devvit-dev-bot if it is private). Install the app. Confirm a post exists (install trigger or the menu item).
- [ ] Play the post on a phone in the Reddit app and on desktop. Fill the table in docs/LIVE_APP_FOR_JUDGES.md with real results.
- [ ] Watch for the scheduled 00:00 UTC post at least once; record the date.
- [ ] Explain on Devpost that this is a new project created after 11 Nov 2026 (docs/DEVPOST_TEXT.md has the wording).
- [ ] Devpost "Enter a Submission": text description (docs/DEVPOST_TEXT.md), images (docs/images), app listing link, test subreddit link, demo post link.
- [ ] Open `submission.config.json`: fill `values` (links, dates, name) and put a real date under `done` for each item you actually verified (uploaded, installed, first_post, demo_post, cron_seen, phone_test, desktop_test, leaderboard_streak, logged_out, submitted). Leave a `done` entry empty if you did not verify it; the honest limit then stays in the documents.
- [ ] `npm run fill`, then `npm run check:final`. It must print FINAL CHECK PASSED (no open placeholders, version/slug/links/test count/licences consistent).
- [ ] Confirm as entrant: age of majority, eligible country, not a previous Reddit hackathon winner, no funding or contract from Reddit for this project.
- [ ] Submit (not only save a draft) before the deadline. Look at the Devpost page logged out.

## Optional (extra chances, not required)
- [ ] Demo video under 1 minute (docs/VIDEO_SCRIPT.md), public on YouTube, Vimeo, Facebook Video or Youku; add the link on Devpost and in README.
- [ ] Public repository link (no secrets in this project; verify before publishing).
- [ ] Developer Platform feedback survey (Most Valuable Feedback prize, $200 x 5): one per entrant, actionable comments (bugs, doc gaps, UI, integrations), during the Feedback Period. Record the date in COMPLIANCE.public.md.
- [ ] Devvit Helpers prize: help others in the Devvit Discord and r/devvit during the Submission Period.
