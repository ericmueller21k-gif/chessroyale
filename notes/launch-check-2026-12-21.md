# Could we go live, and what's in the way? (Dec 21, main at c9292c56, #1602)

**Not to the public today.** Two things we must build stand in the way: the database fails when 1,000 players arrive in a minute, and nobody has ever restored it. The rest is Eric's
sign-ups and settings, plus one launch PR. **An invited beta could start much sooner**, because Cloudflare Access can let in a list of testers (see the path at the end).

No date is implied: Eric said Dec 21 there's no release before Christmas. His settled calls stand and aren't raised here: no lawyer, the Hidden Boss's likeness,
Canada and Quebec extras, and the repo staying public.

Live health at 22:57Z (`npm run ops:report`): nothing needs attention, 0 errors in 24 hours, Discord alerts on, D1 answering in 31 ms, nothing paused.

## In the way

| # | Item | Verdict | Proof |
|---|---|---|---|
| 1 | **Load** | **We must build: half a day to big** | Last tested Dec 17 on staging: 1,000 players over 60 s, **677 failed** with "D1 DB is overloaded" (`reports/load/staging-1000-dec.md`). An arrival costs about 62 database statements, 37 of them in `/api/me`. Only fix 1 of 9 is merged (#1505). Left first: `/api/me` reading each table once, and an overload answered as "busy" instead of an error. Then re-run 1,000. Signed-in players and the ban gate have never been load-tested |
| 2 | **Backups and a restore drill** | **We must build: half a day** | No steps, no script, no drill (RUNBOOK.md, Gaps 1 and 9). D1's Time Travel is the plan (ROADMAP, launch step 6), never tried |
| 3 | **The outside uptime check barely runs** | **We must build: small, then Eric signs up** | `uptime.yml` asks for every 5 minutes. GitHub ran it **51 times in 17 days**, about every 6.5 hours, once 20.5 hours apart. A night-long outage could pass unseen. It needs a free outside monitor (Eric's sign-up) |
| 4 | **Our own checks point at the wrong address** | **We must build: small** | Since guests were locked down (#1415), `/api/live` answers **403** to anyone signed out (seen live today). DEPLOY.md, RUNBOOK.md and the launch checklist all use it as proof the site is up. `/api/status` answers 200 and is the one to use |
| 5 | **Residents: stay or go?** | **Director or Eric decides, then small to half a day** | ROADMAP and `launch-flags.test.ts` say remove them. But their host also runs fair play's judge replays and the 1 v 1 deep checks (ops.md, "Residents"), and pausing them pauses the replays. The Dec 2 and 3 decisions plan for them being there at launch. Removing them as written would switch off part of fair play and empty the 1 v 1 queue |
| 6 | **The launch PR** | **We must build: small, merged last** | `LAUNCH.launched`, `SHOP_FREE` and `GLOBAL_CHAT_BOTS` are still at their test values, and `TEST_ACCOUNTS_CLIENT_ID` and `RESIDENTS_CLIENT_ID` are set in `wrangler.jsonc`. `launch-flags.test.ts` fails the PR until they're right. Delete the cheater demo's accounts first |
| 7 | **Legal pages** | **Only Eric: the postal address** | Written, still headed "Draft". Two blanks, both `[postal address]` (`Legal.tsx:110` and `:616`). He needs a P.O. box, then amends the DMCA agent ($6). Then we take the draft box off: small |
| 8 | **Cloudflare Access** | **Only Eric** | Every page answers with Access's login today, `/terms` and `/privacy` included (checked signed out). Before it comes off: an app for `admin/*` and `api/admin/*`, one for the health path, and its AUD tag to us for `ACCESS_AUD` (DEPLOY.md has the steps) |
| 9 | **Turnstile on sign-in** | **Only Eric: two keys, free** | Built, and off on the live site (`/api/auth/config` has no `turnstile`). Without it a script can ask for sign-in codes and make accounts |
| 10 | **Payments** | **Only Eric, then a small PR** | `PAYMENTS.live` is false (`settings.ts:5546`). Stripe test mode works (#1382), with the webhook and its bypass set. His: one test refund, the bank account, Stripe's business details and tax, email receipts, live payment methods, bypasses for the public pages, then a live $1.99 buy and refund. Ours: settle the test sales, then turn it on. **A beta doesn't need this** |

## Ready

| Item | Proof |
|---|---|
| Security headers | #1451; HSTS, CSP and frame rules seen on the live site today. Cloudflare's four script settings are off (checklist, Dec 17) |
| Sign-in | Codes die after 10 wrong tries a day and then become 10 characters; codes a minute are capped per address (`SIGN_IN`); throwaway emails blocked (#1449) |
| Rate limits | `CAPACITY.rateLimits` per address, account, PLAY, friends, trades and dungeon saves; socket limits in `socket-limits.ts` |
| Admin pages | "Not found" to anyone outside `ADMIN_EMAILS`, a sign-in within 12 hours, their own CSP. Access on top is item 8 |
| Moderation | Filter (look-alike letters and contact details included), report, mute, block, chat bans, and a pause switch. A person must read reports daily; judging by a model isn't built |
| Fair play | `enforcement` is "pool": suspects play each other and only a person bans. Someone must work `/admin/fairplay` daily |
| Kill switches and rollback | A switch per mode, boss, shop, trades, sign-in and payments; `npm run rollback`. No gradual releases: a merge replaces the live site at once |
| Alerts | Discord on, with a daily digest. Eric's Cloudflare budget alerts are unconfirmed |
| What players are told about bots | 1 v 1: the Handbook and Terms say the queue includes computer practice players who move your rank. 50 v 50 and Squads: the queue says bots fill the rest. Not told: bot lines in the home chat (off at launch, item 6). There's no "beta, expect more bots" notice |

## Hidden from players today: Eric says which open

- Bosses: Timber, Dash, Zebra, Chandy, Birdie (`BOSS_ADMIN_FIRST`).
- The Holiday Dungeon: `dungeonAllowed` in `App.tsx`, and `HOLIDAY_DUNGEON`'s dates are empty. Before it opens, Santa's fight needs a run token,
  or anyone signed in can skip the maze and fight him for the crate (santa-match.md, "Open"): half a day.
- Champions (`champion-on.ts`), friend trades (`TRADES.enabled`), Scoresheets and the Forge (`TRACKERS.enabled`).

None of these blocks a beta: each stays hidden until its switch flips.

## Changes the day we launch (CLAUDE.md, "Pre-launch only")

- Every logic change goes back to the full lane, and PRs back to the full suite. "Merge on the PR's own green" is looked at again (Dec 5 decision).
- The repo stays public: settled by Eric. Its notes and fair-play thresholds stay readable by anyone.

## Soon after, not blocking

- Engine budget: at 1,000 daily players the engine's first evening hour runs 20 to 35% over what it can answer, and then close calls go unchecked (`reports/engine-budget-plan.md`).
  Mend the host's fallback first (half a day). The rise to 6,000 searches is Eric's, about $5.40 a month.
- Safari and Firefox aren't in CI (Chromium only). iPhones on iOS 15 lose the on-device engine under the new headers.
- No share tags and no `robots.txt`; a link pasted in Discord shows no picture. Small.
- The engine server runs Stockfish 17.1, the browsers 19. A daily triage session and the live-site bot aren't built.
- One mail to support@hunchess.com would settle whether it reaches Eric: launch-roadmap.md says yes, ERIC-SETUP.md says unconfirmed.

## The shortest path to a small public beta, in order

**Step 0, optional and nearly free: an invited beta.** Eric adds testers' emails to the Access policy (the free plan covers 50 people). Nothing has to be built, and it tests real people on real phones.
Tell them it's a test: the shop is free and accounts may be reset.

Then, for a public beta with coin sales off:

1. We: `/api/me` reads each table once, an overload says "busy", then 1,000 players on staging again. Full lane.
2. We: write the D1 restore steps and run the drill on staging.
3. We: point our checks at `/api/status`. Eric: a free outside monitor.
4. Eric: the P.O. box, then the DMCA agent. We: fill the blanks and take "Draft" off.
5. Eric: Turnstile's two keys, the Cloudflare budget alerts, and one test mail to support@.
6. Decide the residents, then we build that PR. Eric picks the bosses and whether the dungeon opens.
7. Eric: the two Access apps. We: `ACCESS_AUD`.
8. We: the launch PR (item 6), a rollback rehearsal, and main green.
9. Eric takes Access off the site. We watch the first hour (docs/launch-checklist.md).

Steps 1 to 5 can run side by side. The long wait is most likely Eric's P.O. box, not the code. Payments follow later on their own.
