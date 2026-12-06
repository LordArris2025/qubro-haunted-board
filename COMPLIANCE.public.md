# Compliance: official rule to evidence

Project: Qubro Haunted Board v44.0.0. Contest: Reddit's Game of the Day (Devpost, redditgameofday2026.devpost.com). Rules section numbers refer to the Official Rules.

Status words: **VERIFIED** = checked in code, tests, the local preview or the live app (with the date). **ENTRANT** = a statement only the entrant can confirm. **COMMITMENT** = something the entrant keeps in place until the Judging Period ends.

## Dates (Rules section 1)
| Item | Date | Malaysia time |
|---|---|---|
| Submission and Feedback Period | 11 Nov 2026 12:00 PM PT to 8 Dec 2026 6:00 PM PT | ends 9 Dec 10:00 AM |
| Judging Period | 9 Dec 12:00 AM PT to 16 Dec 6:00 PM PT | ends 17 Dec 10:00 AM |
| Winners announced | about 17 Dec 3:00 PM PT | 18 Dec 7:00 AM |

## Project and submission requirements (Rules section 4)
| Requirement | Evidence and status | Where |
|---|---|---|
| Create a new daily game with Reddit's Developer Platform, Devvit Web, Interactive Posts | VERIFIED: Devvit Web 0.15.4, interactive custom post with inline (`splash.html`) and expanded (`game.html`) entrypoints. | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), `devvit.json` |
| A "daily game": bite-sized, replayable, easy to learn, satisfying daily loop, integrated into Reddit | VERIFIED: new deterministic board and dice each UTC day, one new post per day (idempotency tests), runs of a few minutes, one-screen how-to, leaderboard, streaks, comment-ready result. | [README.md](README.md), [eval/RESULTS.md](eval/RESULTS.md) |
| Functionality: installs and runs consistently, works as the video and text say | Automated tests and local preview VERIFIED. Install and run on the real platform: VERIFIED on 2026-12-04. | [docs/LIVE_APP_FOR_JUDGES.md](docs/LIVE_APP_FOR_JUDGES.md) |
| New project, or significantly updated after 11 Nov 2026 (explain how) | ENTRANT: new project created [FILL: date]; explained in README "Competition entry". | [README.md](README.md) |
| Not a winner of a previous Reddit hackathon | ENTRANT: confirmed on the Devpost form. | Devpost |
| Third-party SDKs or APIs: authorised use | VERIFIED: only open-source libraries under permissive licences; no external APIs or data. | [THIRD_PARTY.md](THIRD_PARTY.md) |
| Text description of features and functionality (English) | VERIFIED: README and docs/DEVPOST_TEXT.md, all English. | [README.md](README.md), [docs/DEVPOST_TEXT.md](docs/DEVPOST_TEXT.md) |
| Demo video: optional; under 1 minute; shows the project on its device; public on YouTube, Vimeo, Facebook Video or Youku; link on the form | Link: https://www.youtube.com/watch?v=hxbcWrATMMk. Script ready. | [demo-video/README.md](demo-video/README.md), [docs/VIDEO_SCRIPT.md](docs/VIDEO_SCRIPT.md) |
| App listing link `developers.reddit.com/apps/{app-name}` | VERIFIED on 2026-12-04 https://developers.reddit.com/apps/qubro-haunted-board . Slug is 19 characters (limit 3-20). | [README.md](README.md) |
| Detailed `README.md` in the root describing the game and how to play | VERIFIED. | [README.md](README.md) |
| Demo post: link to a) the test subreddit and b) a post running the game; subreddit public, or install `devvit-dev-bot` so admins can join | VERIFIED on 2026-12-04 Subreddit: https://www.reddit.com/r/qubro_haunted_boa_dev/. Post: https://www.reddit.com/r/qubro_haunted_boa_dev/comments/1yc9h8o/qubro_haunted_board_12_20261204/. | [docs/LIVE_APP_FOR_JUDGES.md](docs/LIVE_APP_FOR_JUDGES.md) |
| Public repository (optional) | Link: https://github.com/LordArris2025/qubro-haunted-board | [README.md](README.md) |
| Developer Platform feedback survey (optional; for the Most Valuable Feedback prize; one per entrant; during the Feedback Period) | Optional. Submitted on: not provided (optional). | [SUBMISSION_CHECKLIST.md](SUBMISSION_CHECKLIST.md) |
| Only materials the entrant owns or is licensed to use; original work; no IP or privacy violation | VERIFIED: art is inline SVG and procedural 3D; sound is synthesised; no third-party images, audio, fonts, brands or real people. | [THIRD_PARTY.md](THIRD_PARTY.md) |
| No viruses, malware or harmful code (section 7) | VERIFIED: no external requests, no dynamic code loading, dependencies listed. | [THIRD_PARTY.md](THIRD_PARTY.md), [PRIVACY.md](PRIVACY.md) |
| Testing: free, unrestricted access until the Judging Period ends (16 Dec 2026, 6:00 PM PT); post in a public subreddit under 200 members | COMMITMENT: the app stays installed and the subreddit public until then; do not uninstall or privatise. | [docs/LIVE_APP_FOR_JUDGES.md](docs/LIVE_APP_FOR_JUDGES.md) |
| Language: English | VERIFIED: UI, documents and (planned) video are English. | [README.md](README.md) |
| Single entry per project; multiple entries must differ substantially | ENTRANT: one entry. | Devpost |
| Team representation | ENTRANT: Individual entry. | Devpost |
| No financial or preferential support from Reddit (funding, contract, commercial licence) for this project | ENTRANT: confirmed by the entrant. | Devpost |
| Eligibility (age of majority; not in a prohibited country; not a Reddit or Devpost affiliate or judge) | ENTRANT: confirmed by the entrant. | Devpost |
| Compliance with Reddit's Developer Terms, Developer Documentation and Devvit Rules | VERIFIED as far as code and docs show: no ads, no tracking, no off-platform calls, no real-money features. Not reviewed by Reddit. | [PRIVACY.md](PRIVACY.md) |
| Submit before 8 Dec 2026, 6:00 PM PT (9 Dec, 10:00 AM Malaysia time); no changes after the period ends | VERIFIED on 2026-12-04 | [SUBMISSION_CHECKLIST.md](SUBMISSION_CHECKLIST.md) |

## Judging (Rules section 6)
| Stage | What judges look for | Our evidence |
|---|---|---|
| Stage 1 (pass/fail) | Reasonably fits the theme; reasonably applies the required APIs/SDKs | Daily game on Devvit Web interactive posts with Redis, scheduler, menu, trigger, `submitCustomPost`, expanded mode. See [JUDGES.md](JUDGES.md). |
| Stage 2: Delightful UX | Exciting layouts and themes; easy and fun to uncover what the app offers | Haunted-board theme, one-tap flow, 3D corridor, how-to sheet, sound, Low-GFX. Screenshots in [docs/images](docs/images). |
| Stage 2: Polish | As close to publishable as possible; compliant with Devvit Rules; understandable by interacting with example posts | Loading, error and retry states, resume, no external requests, clean build, lint, type check, 100 tests. Real-device check not done yet. |
| Stage 2: Reddity | Own identity, community-minded, fresh to the platform | New board-game daily, `u/` leaderboard, a ghost of the day's best run, community totals, Friends mode (Player 1 to 5 on one device, own colours), day-numbered posts, comment-ready result, streaks. Not yet: flair, auto-comments, snoovatars. |
| Stage 2: Daily Content | Recurring content, challenges and intrigue; smart use of fresh content | New seeded board and dice every UTC day; par target; daily leaderboard; streak. |

## Other
| Item | Evidence and status |
|---|---|
| Privacy | VERIFIED: username, action log, ghost path, daily totals and streak only; no analytics. No free-text input anywhere (no typed names); no in-app report button. [PRIVACY.md](PRIVACY.md) |
| Accessibility basics | VERIFIED in code: labelled buttons and dialogs, focus management, `prefers-reduced-motion`, Low-GFX, icons not colour alone. Not audited with a screen reader. |
| Mobile layout | VERIFIED at 390×844 in a headless browser. Real phone in the Reddit app: VERIFIED on 2026-12-06. |
| Cron at 00:00 UTC | VERIFIED on 2026-12-05 First scheduled post on the live platform at 00:00 UTC; the menu item is the fallback. |
| Licence | VERIFIED: AGPL-3.0-only. [LICENSE](LICENSE) |

Further reading: [JUDGES.md](JUDGES.md), [docs/README.md](docs/README.md).
