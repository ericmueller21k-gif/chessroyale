# Launch day: the checklist

The launch-day list, in order. Each item links to where it's done. Items marked **(Eric)** need Eric's hands: his accounts, his money, his sign-ups, his filings or facts only he has. Items marked **(session)** are for an AI session or for a PR. Work through the blocks in order, since each assumes the one before it is done. For the days after launch, read `RUNBOOK.md`.

## The day before

- [ ] **(Eric)** Set the Cloudflare budget alerts: one at $25 a month and one at $100 a month, plus the usage notifications for Workers requests and Durable Object duration. [DEPLOY.md, "Alerts to set"](../DEPLOY.md).
- [x] **(Eric)** Create the Discord webhook for the game's alerts, and set `ALERT_WEBHOOK` as a Secret. Set `ALERT_PING` too if you want a page to ping you. The health view says "Alerts: on" once it's set. [docs/areas/ops.md, "Alerts to Discord"](areas/ops.md); [DEPLOY.md, "Alerts to set," item 5](../DEPLOY.md). Done November 30, 2026.
- [ ] **(Eric)** Set the outside uptime check: the repository secrets `UPTIME_WEBHOOK`, `CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET`. Then run the uptime workflow once by hand. It posts one test line. GitHub runs this check only about every 8 hours, so also set up the free outside monitor, which checks every 5 minutes. [.github/workflows/uptime.yml](../.github/workflows/uptime.yml); [DEPLOY.md, "Alerts to set," item 4](../DEPLOY.md). The secrets are set since December 4, 2026; the outside monitor is left.
- [ ] **(Eric)** Set `ADMIN_EMAILS` to the admins' emails. Sign in, and check that `/admin/ops` and `/admin/fairplay` open for you and say "Not found" for anyone else. [DEPLOY.md, "Fair play," step 1](../DEPLOY.md).
- [ ] **(Eric)** If the automated reviewer will run, set `FAIRPLAY_REVIEW_TOKEN` as a Secret of at least 16 random characters. [DEPLOY.md, "Fair play," step 2](../DEPLOY.md).
- [x] **(Eric)** Turn on Turnstile for sign-in codes. Make the widget for hunchess.com and www.hunchess.com, then set `TURNSTILE_SITE_KEY` (Text) and `TURNSTILE_SECRET_KEY` (Secret). Check that the email box shows the check. [DEPLOY.md, "Turnstile on sign-in codes"](../DEPLOY.md). Both keys are in and the check is on since December 25, 2026. One real sign-up getting through will prove the secret key.
- [ ] **(session, after Eric's OK)** Close the test token path. `TEST_ACCOUNTS_CLIENT_ID` is set in the production variables of `wrangler.jsonc` today. First run `npx tsx scripts/cheater-demo.ts --delete`, which deletes the demo accounts and their fair-play files, then set the variable to `""` and deploy. Do this before the Access item below, because after it the script's token is refused. [ROADMAP.md, "The known blockers"](../ROADMAP.md); [docs/decisions/2026-11-10-cheater-demo.md](decisions/2026-11-10-cheater-demo.md).
- [ ] **(Eric, with a session at hand)** Set up Cloudflare Access on the admin pages, in the order DEPLOY.md gives. First the `HunChess scripts` application, with only `api/admin/health` and with both the ops scripts' and the residents' tokens. **(session)** gets a PR green that sets its AUD tag as `ACCESS_AUD`. Then Eric adds `api/admin/residents` to that application and the session merges straight away, because fair play's checks wait from that save until the deploy is live. Once `/admin/ops` shows a fresh heartbeat from the residents' host, add the `HunChess admin` application for `admin/*` and `api/admin/*` on both hostnames. Look at the heartbeat again after Access comes off the rest of the site. [DEPLOY.md, "The admin pages behind Cloudflare Access after launch"](../DEPLOY.md); [ROADMAP.md, "Only Eric can do"](../ROADMAP.md).
- [x] **(session)** Finish the legal pages. [Decided Nov 30](decisions/2026-11-30-legal-calls.md); no blank or draft mark shows on them since [Dec 25](decisions/2026-12-25-no-blanks.md).
- [ ] **(Eric)** Later, not before launch: the postal address and the copyright agent's details, below ("The legal pages, later").
- [ ] **(Eric)** Before coin sales open: turn on Stripe's email receipts, and set the Cloudflare Access bypasses for `/refunds`, `/prices` and `/contact`. Settle the Canada items listed there. [docs/areas/payments.md, "Before purchases open"](areas/payments.md).
- [ ] **(Eric)** Before coin sales open: make one test-mode payment, press the browser's Back, and press Pay again. The card should say that your last payment went through, and pressing Pay once more should open a new payment page. [docs/areas/payments.md, "One open checkout at a time"](areas/payments.md).
- [x] **(session)** Decide the loot-box rules before any crate costs real money. [Decided Dec 23: allowed, with four changes, made by Dec 24](decisions/2026-12-23-random-items-rules.md).
- [ ] **(session, then Eric)** Before the live Stripe key goes in: settle the test sales while the test key still works. Press Refund everything on the Payments tab for each admin who bought, and check that no `cs_test_` purchase or refund is pending. The live key can't reach them. Then tell Eric he can swap the keys. [docs/areas/payments.md, "Left from PR 8"](areas/payments.md).
- [ ] **(session)** Right before `PAYMENTS.live`: check that opening a crate still gives no crate or key, and look for a ruling in New York v. Valve and *Sutherland v. Electronic Arts*. [reports/random-items-rules.md, "Still open before sales"](../reports/random-items-rules.md).
- [ ] **(Eric)** Before coin sales open: say in the Stripe account's business description that coins can buy random cosmetic items. [The same list](../reports/random-items-rules.md).
- [ ] **(session, after Eric's OK on the guard)** Residents stay on at the opening (Eric, Dec 29), so `RESIDENTS_PLAY` stays `"1"`. `launch-flags.test.ts` still asks for `"0"` once launched. It's a guard, so its change needs Eric's OK: ask before opening day, then change it in the launch PR, along with the comments on these variables in `wrangler.jsonc`. [The decision](decisions/2026-12-29-bots-wait-a-minute.md).
- [ ] **(session)** The line about computer practice players stays in the Handbook (`packages/app/src/handbook/content.ts`) and the terms (`packages/app/src/screens/Legal.tsx`), and they stay on the ladder. Read both once more in the launch PR, so they still say what's true.
- [ ] **(session)** Rehearse a rollback with a dry run only: `npm run rollback -- previous --dry-run`. It changes nothing. [RUNBOOK.md, "A bad deploy"](../RUNBOOK.md); [docs/areas/ops.md, "Rolling back"](areas/ops.md).
- [ ] **(session)** Load-test with the ban gate on, on staging and never on production. [docs/areas/ops.md, "The ban gate"](areas/ops.md); [docs/areas/ops.md, "Rules for this area"](areas/ops.md).
- [ ] **(session)** Check each known blocker in [ROADMAP.md, "Launch readiness," item 7](../ROADMAP.md) against its own decision file. The engine container's Stockfish 17.1 against the browsers' 19 is still on the list.
- [x] **(session, after Eric's OK)** Run the staging restore drill (ROADMAP item 6). Done December 24, 2026: the restore took 17 seconds and the undo 12. [RUNBOOK.md, "The practice run on staging"](../RUNBOOK.md).
- [ ] **(session)** Go through every switch in "The launch switches" below and write down, in the launch PR, what each one is set to and why.
- [x] **(Eric)** Check the four Cloudflare settings in "Cloudflare settings for hunchess.com" below. Done December 17, 2026.

## The launch switches

These are all the switches in the code that are set one way for the beta and may need to change for launch. Search each file for the name. The test in `packages/server/test/launch-flags.test.ts` checks only the rows marked "guarded": once `LAUNCH.launched` is `true`, it fails until those rows are right. Nothing checks the other rows, so each one needs a decision by hand.

| Switch | File | Today | For launch |
| --- | --- | --- | --- |
| `LAUNCH.launched` | `packages/core/src/settings.ts` | `false` | **(session)** The launch PR sets it to `true`. Merge that PR last, because it turns the guard on. |
| `GLOBAL_CHAT_BOTS` | `packages/core/src/settings.ts` | `true` | **(session)** `false`. Eric asked for the chat bots to be off when the game goes live. Guarded. |
| `SHOP_FREE` | `packages/core/src/shop.ts` | `true` | **(session)** `false`, so shop items cost their prices. Guarded. |
| `TEST_ACCOUNTS_CLIENT_ID` | `wrangler.jsonc` | set | **(session, after Eric's OK)** `""`. See the test-token item above. Guarded. |
| `RESIDENTS_PLAY` | `wrangler.jsonc` | `"1"` | It stays `"1"` (Eric, Dec 29). The guard asks for `"0"` until it's changed: see the residents item above. |
| `RESIDENTS_CLIENT_ID` | `wrangler.jsonc` | set | It stays as it is: the host's checks come in with it. |
| `RESIDENTS_HOST_ON` | `wrangler.jsonc` | `"1"` | It stays `"1"`: the host checks games. |
| `OPS_ACCESS_CLIENT_ID` | `wrangler.jsonc` | the ops scripts' token, which is also the test accounts' token today | **(session)** It stays as it is. The guard fails while this id is also in `TEST_ACCOUNTS_CLIENT_ID` or `RESIDENTS_CLIENT_ID`, so it passes once `TEST_ACCOUNTS_CLIENT_ID` is `""` (the residents' token is another one). Guarded. |
| `ACCESS_AUD` | `wrangler.jsonc` | the whole site's application | **(Eric, then session)** The AUD tag of the `HunChess scripts` application. See the Access item above. |
| `TEST_SWITCHES`, `E2E_SQL`, `SALES_TEST` | Worker variables. `TEST_SWITCHES` is in `wrangler.jsonc` only in the staging block. | not set in production | **(Eric)** Check in the dashboard that none of them is set. The guard reads `wrangler.jsonc` and can't see the dashboard. |
| `PAYMENTS.live` | `packages/core/src/settings.ts` | `false` | **(session, its own PR, after Eric's go that day)** `true` opens coin sales. Eric wants them on at the public opening (Dec 25). Do this only after the Stripe and money items above are done. [docs/areas/payments.md, "Before purchases open"](areas/payments.md). |
| `PAYMENTS.buyers.notIn` | `packages/core/src/settings.ts` | Saskatchewan and Manitoba | It stays as it is: no packs there, for their sales tax. Built Dec 25. [2026-12-25-sales-tax.md](decisions/2026-12-25-sales-tax.md) |
| `BOSS_ADMIN_FIRST` | `packages/core/src/settings.ts` | `timber`, `dash`, `zebra`, `chandy`, `birdie` | **(Eric)** Each boss in the list is met by admins only. Eric says which ones go live, and a session takes those ids out. |
| `ADMIN.toolsShown` | `packages/core/src/settings.ts` | `true` | **(session)** `false`, so an admin plays as a player does until they turn off "See the game as a player" in Settings, Testing. A device that has already used the switch keeps its own choice. [2026-12-30-admin-sweep.md](decisions/2026-12-30-admin-sweep.md) |
| `MODE_RANKS_LIVE` | `packages/core/src/settings.ts` | `crowd: true`, `squads: true` | **(session)** Both are on since Dec 5, at Eric's word. Confirm that they stay on. |
| `TRADES.enabled` | `packages/core/src/settings.ts` | `false` | **(session, after Eric's go that day)** `true`: Eric wants trading on at the public opening (Dec 25). Until then only admins can trade. The terms' date (`UPDATED` in `Legal.tsx`) becomes that day's. |
| `TRACKERS.enabled` | `packages/core/src/settings.ts` | `false` | **(Eric)** Off means only admins use the Forge and see etchings counted. Eric says when players can. |
| `SNOW` | `packages/core/src/settings.ts` | `2026-11-30` to `2027-02-27` | **(session)** The town has snow between these dates. Check them against the launch date, and ask Eric if launch falls near the end. |

## Cloudflare settings for hunchess.com

**(Eric)** These four settings are in the Cloudflare dashboard, under the hunchess.com site. Each one makes Cloudflare add a script of its own to the game's pages. The security headers in PR #1451 allow only the game's own scripts, so with any of these on, the added script is blocked and `/admin/ops` fills with `csp` rows. Turn all four off, and search the dashboard for a setting's name if its menu has moved.

- [x] Bot Fight Mode and JavaScript Detections are off.
- [x] Web Analytics' automatic setup is off.
- [x] Email Address Obfuscation is off.
- [x] Rocket Loader is off.

## The hour before

- [ ] **(session)** `main` is green. `check` passes, and the latest `e2e` run on `main` has no red. [CLAUDE.md, "Never merge red"](../CLAUDE.md).
- [ ] **(session)** `npm run ops:report` prints "Needs attention: nothing." [RUNBOOK.md, section 1](../RUNBOOK.md).
- [ ] **(session)** `https://hunchess.com/api/status` lists nothing paused that shouldn't be.
- [ ] **(Eric)** In the Cloudflare dashboard, check the production variables by eye. No `PAUSE_` switch is set unless you mean it, `PAUSE_ALERTS` is not `1`, and `TEST_SWITCHES` is not set. The test can't see the dashboard's variables. `TEST_SWITCHES` belongs only to the staging block in `wrangler.jsonc`. [DEPLOY.md, "The admin pages behind Cloudflare Access after launch," step 4](../DEPLOY.md); [docs/areas/ops.md, "Test switches"](areas/ops.md).

## Go

- [ ] **(session)** Merge the launch PR with a merge commit, as `CLAUDE.md` asks. The deploy runs from `main` on its own.
- [ ] **(Eric)** Take Access off the rest of the site only after the admin application above is up. In a private window, `hunchess.com/admin/ops` should show Access's sign-in, and `hunchess.com` shouldn't. [DEPLOY.md, "The admin pages behind Cloudflare Access after launch," step 4](../DEPLOY.md).
- [ ] **(session)** `https://hunchess.com/api/status` answers in a private window, and the outside monitor shows the site up.

## The first hour

- [ ] **(session)** Watch `/admin/ops` for errors every 15 minutes, and watch the Discord channel for pages. A page that doesn't recover within an hour goes to Eric. [RUNBOOK.md, "Site down or erroring"](../RUNBOOK.md).
- [ ] **(session)** Read player reports as they arrive, bugs first.
- [ ] **(session)** Check the engine line in `/admin/ops`: the searches used against the budget, and the last failure.
- [ ] **(session)** If a rollback or a switch is needed, follow its playbook in `RUNBOOK.md` and tell Eric at once.
- [ ] **(Eric)** Play one match on a phone and one on a computer, in each mode that changed.

## The first day

- [ ] **(session)** Run the daily check in `RUNBOOK.md`, section 1, and read the morning digest.
- [ ] **(session)** Send Eric one report: errors, pages, player reports, refunds, bans and budgets.
- [ ] **(Eric)** Decide anything waiting for a person: bans, appeals and refunds on `/admin/fairplay` and `/admin/payments`.
- [ ] **(Eric)** Check that the Cloudflare budget alerts haven't fired.

## The legal pages, later

Left off on purpose (Eric, Dec 25); each is added to `packages/app/src/screens/Legal.tsx` when its time comes.

- [ ] **HunChess LLC's postal address (a P.O. box).** In the privacy policy's "Who we are", after "an Illinois limited liability company", and in the terms' "Copyright", after "Attn: Copyright Agent". Before the first news or offers email: US and Canadian law ask for an address in those ([Dec 2](decisions/2026-12-02-email-choices.md)).
- [ ] **The copyright agent's P.O. box and phone,** in the terms' "Copyright" and in the US Copyright Office's directory (an amendment, $6). The law's protection from claims over players' drawings asks for the agent's address and phone on the site, so soon after strangers start playing.
- [ ] **Contact's postal address and phone,** for some Canadian provinces' rules on online sales ([dropped before launch, Dec 2](decisions/2026-12-02-canada-later.md)).
- [ ] **EU and UK players:** a representative there and the UK Online Safety Act's assessment, before HunChess is offered or marketed there (Nov 30).
