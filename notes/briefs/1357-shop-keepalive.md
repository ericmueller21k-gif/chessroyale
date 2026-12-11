# #1357: shop.spec:2385 fails only on this PR (Dec 11)

Effort: xhigh (CI/test-infra cause that blocks a main-red fix; must be proven, not inferred). Opus. Push work in progress at each real step.

## Context
- PR ericmueller21k-gif/chessroyale#1357, branch `claude/ban-test-hangup` (head 022e118f5). It adds `noIdleReuse()` to
  `playwright.config.ts`: sets `keepAlive = false` on Playwright's `httpHappyEyeballsAgent` (Node side: page.request, request fixture,
  route.fetch), so no idle pooled connection is reused (cause of main's "socket hang up" in fairplay.spec:74; see the PR body
  `docs/ideas/ban-test-hangup-pr.md`). Also removes live-window.spec.ts:114's transport retry.
- Run 48731173969: 14/15 shards clean, 0 flaky. Shard 3: `e2e/shop.spec.ts:2385` [phone] failed 4 of 4 (first try, retry, the
  one allowed re-run's try and retry). Main passed it in each of its last 3 runs (1.5-3.1 s). Locally (this container) on the PR head:
  the test alone 3/3 and the whole shop.spec phone 33/33. So it reproduces only in CI's shard 3, only with this PR.
- Failure: last step (a failed save): after `page.route("**/api/locker/equip", fulfill 500)`, a Beanie tap shows "Updating your look…"
  then "", never "Not saved: your last look is back." The trace (artifact e2e-report-shard-3, run 48731173969) has NO network entry
  and NO route call for that equip, and stage 2's second save also had none: the save reached the real server unrouted.
- Mechanism found: the app sends the equip with `fetch(..., { keepalive: true })` (packages/app/src/account.ts saveLook, Dec 5).
  playwright-core 1.56.1 `lib/server/chromium/crNetworkManager.js` `_onRequest` (~line 288): a paused request with no frame
  (`!frame && !this._serviceWorker`) is `Fetch.continueRequest`-ed with no route and no event. A keepalive fetch Chromium hands to its
  browser-side loader seems to arrive frame-less. Unknown: why this PR's config change turns that on in CI every time.

## Job
1. Find WHY with proof (reproduce it: CI's exact shard 3 file list and env (E2E_PREBUILT=1, TOWN_DOUBLED=1, 2 workers, the CI image
   if it matters), PR vs main; or a minimal case). Check requestWillBeSent/requestPaused frameId for the equip in each case.
2. Fix the cause (CLAUDE.md "fix the cause"). Candidates to weigh, not presumptions: the test must not depend on routing a keepalive
   fetch Playwright may not route; or the PR's agent change needs narrowing; or something else the proof shows. Never skip, disable
   or quarantine a test. Changing shop.spec's checks: list old -> new in the PR body (not an eric.md guard? check docs/rules/eric.md).
3. Push to `claude/ban-test-hangup` (same PR; merge main in if needed, never rebase/force). Update `docs/ideas/ban-test-hangup-pr.md`
   (a short "shop.spec:2385" section: cause, fix, proof) and the decision note. Lessons only if it's a new kind of slip.
- Helpers push and report; don't open PRs or wait on CI. Commits end with only the `Claude-Session:` line. American English.
- Testing budget: the touched specs locally (shop.spec phone, fairplay:74, live-window:114), typecheck. No fuzz marathons.
