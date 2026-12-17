# Launch day: the checklist

The launch-day list, in order. Each item links to where it's done. Items marked **(Eric)** need Eric's hands: his accounts, his money, his sign-ups, his filings or his sign-off. Items marked **(session)** are for an AI session or for a PR. Work through the blocks in order, since each assumes the one before it is done. For the days after launch, read `RUNBOOK.md`.

## The day before

- [ ] **(Eric)** Set the Cloudflare budget alerts: one at $25 a month and one at $100 a month, plus the usage notifications for Workers requests and Durable Object duration. [DEPLOY.md, "Alerts to set"](../DEPLOY.md).
- [ ] **(Eric)** Create the Discord webhook for the game's alerts, and set `ALERT_WEBHOOK` as a Secret. Set `ALERT_PING` too if you want a page to ping you. The health view says "Alerts: on" once it's set. [docs/areas/ops.md, "Alerts to Discord"](areas/ops.md); [DEPLOY.md, "Alerts to set," item 5](../DEPLOY.md).
- [ ] **(Eric)** Set the outside uptime check: the repository secrets `UPTIME_WEBHOOK`, `CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET`. Then run the uptime workflow once by hand. It posts one test line. [.github/workflows/uptime.yml](../.github/workflows/uptime.yml).
- [ ] **(Eric)** Set `ADMIN_EMAILS` to the admins' emails. Sign in, and check that `/admin/ops` and `/admin/fairplay` open for you and say "Not found" for anyone else. [DEPLOY.md, "Fair play," step 1](../DEPLOY.md).
- [ ] **(Eric)** If the automated reviewer will run, set `FAIRPLAY_REVIEW_TOKEN` as a Secret of at least 16 random characters. [DEPLOY.md, "Fair play," step 2](../DEPLOY.md).
- [ ] **(Eric)** Turn on Turnstile for sign-in codes. Make the widget for hunchess.com and www.hunchess.com, then set `TURNSTILE_SITE_KEY` (Text) and `TURNSTILE_SECRET_KEY` (Secret). Check that the email box shows the check. [DEPLOY.md, "Turnstile on sign-in codes"](../DEPLOY.md).
- [ ] **(Eric)** Set up Cloudflare Access on the admin pages: the `HunChess admin` application for `admin/*` and `api/admin/*` on both hostnames, with the Admins and Scripts policies. Give the health path its own application, and give its AUD tag to a session for `ACCESS_AUD`. [DEPLOY.md, "The admin pages behind Cloudflare Access after launch"](../DEPLOY.md); [ROADMAP.md, "Only Eric can do"](../ROADMAP.md).
- [ ] **(Eric)** Sign off the legal pages. The privacy policy, the terms and the copyright page are drafts. [docs/areas/accounts.md, "The privacy policy, terms and copyright page"](areas/accounts.md). `RUNBOOK.md`, Gaps, item 11, says which document governs the sign-off, and it's still open.
- [ ] **(Eric)** Before coin sales open: turn on Stripe's email receipts, and set the Cloudflare Access bypasses for `/refunds`, `/prices` and `/contact`. Settle the Canada items listed there. [docs/areas/payments.md, "Before purchases open"](areas/payments.md).
- [ ] **(Eric)** Loot-box rules, before any real-money crates. [ROADMAP.md, "The known blockers"](../ROADMAP.md).
- [ ] **(session)** Residents. `RESIDENTS_HOST_ON` is `"1"` in the production variables of `wrangler.jsonc` today. The purge PR sets it to `"0"` and takes out the host's `containers` entry, binding and class, with the deleted-classes migration. **(Eric)** then deletes the Worker secret `RESIDENTS_CLIENT_SECRET`. [ROADMAP.md, "The known blockers" (last item)](../ROADMAP.md); [DEPLOY.md, "Residents"](../DEPLOY.md).
- [ ] **(session, after Eric's OK)** Close the test token path. `TEST_ACCOUNTS_CLIENT_ID` is set in the production variables of `wrangler.jsonc` today. First run `npx tsx scripts/cheater-demo.ts --delete`, which deletes the demo accounts and their fair-play files, then set the variable to `""` and deploy. [ROADMAP.md, "The known blockers"](../ROADMAP.md); [docs/decisions/2026-11-10-cheater-demo.md](decisions/2026-11-10-cheater-demo.md).
- [ ] **(session)** Rehearse a rollback with a dry run only: `npm run rollback -- previous --dry-run`. It changes nothing. [RUNBOOK.md, "A bad deploy"](../RUNBOOK.md); [docs/areas/ops.md, "Rolling back"](areas/ops.md).
- [ ] **(session)** Load-test with the ban gate on, on staging and never on production. [docs/areas/ops.md, "The ban gate"](areas/ops.md); [docs/areas/ops.md, "Rules for this area"](areas/ops.md).
- [ ] **(session)** Check each known blocker in [ROADMAP.md, "Launch readiness," item 7](../ROADMAP.md) against its own decision file. The engine container's Stockfish 17.1 against the browsers' 19 is still on the list.
- [ ] **(session)** Write the D1 restore steps and run the staging restore drill (ROADMAP item 6). Neither exists yet. See `RUNBOOK.md`, Gaps, items 1 and 9.
- [ ] **(session)** The launch PR sets `LAUNCH.launched` to `true` in `packages/core/src/settings.ts` (line 5761). The test in `packages/server/test/launch-flags.test.ts` fails while a test token is still in `wrangler.jsonc`, so merge this PR after the test-token item above. [DEPLOY.md, "The admin pages behind Cloudflare Access after launch," step 4](../DEPLOY.md).
- [ ] **(session, its own PR, after Eric's OK)** Open coin sales: `PAYMENTS.live` to `true` in `packages/core/src/settings.ts` (line 5168). Do this only after the Stripe and money items above are done. [docs/areas/payments.md, "Before purchases open"](areas/payments.md).

## The hour before

- [ ] **(session)** `main` is green. `check` passes, and the latest `e2e` run on `main` has no red. [CLAUDE.md, "Never merge red"](../CLAUDE.md).
- [ ] **(session)** `npm run ops:report` prints "Needs attention: nothing." [RUNBOOK.md, section 1](../RUNBOOK.md).
- [ ] **(session)** `https://hunchess.com/api/status` lists nothing paused that shouldn't be.
- [ ] **(Eric)** In the Cloudflare dashboard, check the production variables by eye. No `PAUSE_` switch is set unless you mean it, `PAUSE_ALERTS` is not `1`, and `TEST_SWITCHES` is not set. The test can't see the dashboard's variables. `TEST_SWITCHES` belongs only to the staging block in `wrangler.jsonc`. [DEPLOY.md, "The admin pages behind Cloudflare Access after launch," step 4](../DEPLOY.md); [docs/areas/ops.md, "Test switches"](areas/ops.md).

## Go

- [ ] **(session)** Merge the launch PR with a merge commit, as `CLAUDE.md` asks. The deploy runs from `main` on its own.
- [ ] **(Eric)** Take Access off the rest of the site only after the admin application above is up. In a private window, `hunchess.com/admin/ops` should show Access's sign-in, and `hunchess.com` shouldn't. [DEPLOY.md, "The admin pages behind Cloudflare Access after launch," step 4](../DEPLOY.md).
- [ ] **(session)** `https://hunchess.com/api/live` and `https://hunchess.com/api/status` both answer, and the uptime check posts nothing.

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
