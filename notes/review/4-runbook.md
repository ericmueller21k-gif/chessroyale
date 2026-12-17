# Item 4: Runbook and launch-day checklist

PR: https://github.com/ericmueller21k-gif/chessroyale/pull/1447 (draft, not merged). Repo is public.

Eric asked for a runbook an AI session can follow when something goes wrong on hunchess.com, and a launch-day list (ROADMAP.md, "Launch readiness", item 5). `RUNBOOK.md` at the repository root is the runbook; `docs/launch-checklist.md` is the launch-day list, in order. Docs only.

**Director's note for the reviewer:** the checklist says Eric signs off the privacy policy and terms (following ROADMAP.md). That contradicts the newer standing rule in CLAUDE.md ("Legal calls are ours", Nov 30; `docs/decisions/2026-11-30-legal-calls.md`): the project decides legal calls with reasons written down, and Eric gives only facts, sign-ups, filings and money. The newer rule wins; the fix round should change the checklist line. Flag anything else like it.

## Where
Branch `claude/runbook` at `b1cedcb`, base `origin/main` `ae7df42e6bfcd4e3e7e28eeb52ee477857f324c5`. Commits `87a0eab` (the files), `00b1a88` (open tabs after a rollback), `b1cedcb` (the rollback's terminal rule).
- `RUNBOOK.md` (new, 234 lines): the whole runbook.
- `docs/launch-checklist.md` (new, 52 lines): the launch-day list.
- `docs/decisions/2026-12-17-runbook.md` (new, 11 lines): the calls made.
- `docs/areas/ops.md` (line 3, one sentence): a pointer to both files.
Nothing else changed: no code, tests, config, `DEPLOY.md` or `ROADMAP.md`.

## Design calls
1. **Refunds: the session prepares, Eric approves.** `docs/areas/payments.md` (line 102, "The email path") says support refunds any purchase in full without review; `ROADMAP.md` says Eric approves money decisions. The stricter reading was taken.
2. **Bans: a person decides.** `docs/areas/fairplay.md` ("The review page"): the automated reviewer never bans, decides appeals or lifts a ban. `docs/rules/eric.md` ("Accounts and fair play").
3. **Switches and variables are set in the Cloudflare dashboard** (`DEPLOY.md`, "Kill switches and the maintenance banner"). Only `scripts/load/staging.sh` writes a Worker setting (staging's), so the runbook doesn't claim a script can.
4. **Gaps are listed, not written around** (ten items under "Gaps"), e.g. no invented D1 restore steps.
5. **Legal sign-off:** see the director's note above.
6. **Every playbook starts with the smallest switch:** stop the damage, then find the cause (`docs/areas/ops.md`, "Degrade, don't die", "Rolling back").
7. **Thresholds are the ones the code acts on:** "Needs attention" (20 errors this hour, or 3× the hour before once at least 5), `ALERTS.page.inARow` 2, the digest at 8 am Central; the 80% budget line from `docs/areas/ops.md`, "Health".
8. **An AI session can't assume an admin sign-in:** `/admin/*` needs an admin's own sign-in; the runbook leaves that to Eric.

## Where to look hardest
The risk is a playbook naming a switch or command that doesn't do what its text says. Each name was grepped on `ae7df42`:
- **Commands:** `npm run rollback` → `package.json:51`, `scripts/rollback.ts:4-5,33,34,40,42,90`; terminal/CI refusal `scripts/rollback-pick.ts:95,101-105` (called from `rollback.ts:112`). `npm run ops:report` → `package.json:52`, `scripts/ops-report.mjs:4,11,63,88`.
- **Switches:** `PAUSE_<NAME>` list `packages/core/src/pauses.ts:33` (`PAUSABLE`, 17 names), `:40-41` (`pauseVariable`, bosses `PAUSE_BOSS_<ID>`), town chat `:13`. `PAUSE_RESIDENTS` `packages/server/src/kill-switches.ts:64`. `PAUSE_BOSS_RECLUSE` `packages/core/src/boss.ts:305` (roster `:185-314`). `PAUSE_TRADES` `packages/server/src/trades-api.ts:57`; `TRADES.enabled` `packages/core/src/settings.ts:5283`. `MAINTENANCE_BANNER` `kill-switches.ts:9,15`. `ENGINE_OFF` `packages/server/src/engine.ts:24,27`; `ENGINE_DAILY_SEARCHES` `:83`. `PAYMENTS.live` `settings.ts:5168`, `refundDays` `:5170`, `closed.keepDays` `:5240`. `LAUNCH.launched` `settings.ts:5761` (guard `packages/server/test/launch-flags.test.ts`). `ALERTS.digest` `:6073`, `page.minErrors` `:6055`, `page.inARow` `:6060`. `ALERT_WEBHOOK` `packages/server/src/alerts.ts:4,37`; `ALERT_PING` `:39`. `ADMIN_EMAILS` `packages/server/src/admin.ts:6`; `FAIRPLAY_REVIEW_TOKEN` `:8`. Turnstile keys `packages/server/src/api.ts:107-108`; Stripe secrets `packages/server/src/stripe.ts:25-26`. `wrangler.jsonc`: cron `:102`, D1 `DB` `:57`, `RESIDENTS_HOST_ON` `:95`, `TEST_ACCOUNTS_CLIENT_ID` `:85`, `TEST_SWITCHES` `:127` (staging block from `:112`).
- **Pages and routes:** `/admin/ops` `packages/server/src/ops-admin.ts:51`; `/api/admin/health` `:50`. `/admin/fairplay` filter `admin.ts:737`, decisions `:750`. `/admin/payments` `packages/server/src/payments-admin.ts:547`; support refund route `ops-admin.ts:49`; refund in full `payments-admin.ts:65`; refund everything `:82`. Second chargeback closes an account `packages/server/src/purchases.ts:1606`. Ban ends the session `packages/server/src/ban-gate.ts:57-61`. "Sign out everywhere" `packages/server/src/accounts.ts:749`, from `api.ts:1452`. Town line "Remove" `api.ts:1217`. `/api/status` `packages/server/src/index.ts:343`; `/api/live` `api.ts:343`. Uptime check `.github/workflows/uptime.yml:13,49,59-63`.
- **Must never happen:** a wrong switch name (each is in `PAUSABLE` or from `pauseVariable`; no unit test checks the runbook's table); a rollback bringing bad code back (`previous` steps past settings-only versions, `scripts/rollback-pick.ts`); a secret printed (variables named only, never values); a refund or ban without a person (payments step 4 needs Eric's OK; a person decides a ban).

## Tests
No test added or changed (docs only; `scripts/impact.mjs --diff` names none). Uncommitted checks run by the author: every relative link and backticked repo path resolves; banned British spellings absent; each `PAUSE_`, env and binding name found in `packages/`, `scripts/`, `wrangler.jsonc` or `.github/workflows/` (47 names, 0 problems).
**Not tested:** no command was run (`npm run rollback` changes production; a dry run needs the token); no admin page was fetched. Line numbers are as of `ae7df42` and may move.

## Try it
Nothing on the live site changes. Read `RUNBOOK.md` on the branch. As an admin open https://hunchess.com/admin/ops and check RUNBOOK section 1 against its Health section; open https://hunchess.com/api/status (its `paused` list should be empty) and `/api/live`. To rehearse a switch (e.g. `PAUSE_SHOP`), set it on a staging Worker, check `/api/status`, delete it.

## Out of scope
No code, tests, config, `DEPLOY.md`, `ROADMAP.md` or `CLAUDE.md`. Gaps not built: D1 restore steps and drill, gradual deploys, trade reversal and lookup (tonight's item 1 builds reversal), ending one account's sessions without a ban, a support process, a stop-every-write switch, a monitoring token for AI sessions, a daily triage session, the live-site bot. Older shorthand paths and two British spellings elsewhere in `docs/areas/ops.md` left as found. The residents host and test-account token in production variables are listed for launch, not changed here.
