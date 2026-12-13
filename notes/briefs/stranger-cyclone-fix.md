# Brief: the Cyclone's fix round (#1401)

Model Opus, effort `xhigh` (hidden information online, the server). Lane: boss. Work ON branch `claude/stranger-cyclone` (PR #1401):
merge origin/main into it first (a merge, never a rebase), then fix. The review: `notes/review-stranger-cyclone.md` on claude/director-notes.

## Fix (the review's calls; a different fix is fine with a reason in the decision note)
- **B1** the order shows which is real: sort the two new squares after `from` (or shuffle by the secret seed) in pickCyclone, so
  `landed`, the event's `squares` and the scene's fling order say nothing.
- **B2** the host can compute the real one from its own scores: the server picks the real one with the battle's secret seed among the
  three within `cycloneGain`, never as a pure function of what the host sent.
- **B3** the host's `allowed` list (lobby.ts about 2913) reveals it when only the real square is released: decide holds from public
  facts only (the same danger rule for all three; all three released when he has no other move; all three held until they vanish), or
  drop the danger exception. Least code that leaks nothing.
- **S1** the dock lines: every Cyclone dock line whole on a phone and at 900 × 700 (18 characters or fewer, or measured), its test to match.
- **S2** a back-rank twister must not cover "The Stranger" in the boss bar on a phone: measure the room up to the bar's bottom edge only.
- **S3** the decision note gets the review's numbers (24 of 24 engine games got one, median after crowd move 13, range 8 to 30).
- **S4** if #1399 (boss lines, its guard `packages/app/test/boss-lines-count.test.ts`) is on main when you merge it in, add the Cyclone's
  announce and poof sets to that guard.
- The nits if they're one-liners.

## Checks
- A unit test per blocker that would have caught it (e.g. over many seeds the real one is the 2nd/3rd landed square about equally; the
  host's request and `allowed` are identical whichever of the three is real).
- `node scripts/impact.mjs --since` before pushing; typecheck; the touched unit tests; `e2e/stranger.spec.ts` locally. Stills only for S2
  (phone, a back-rank twister) and one phone dock still for S1.
- Push; update `notes/pr-body-stranger-cyclone.md` (a "Fix round" section: each finding → what changed; changed checks old → new);
  report with send_message. Don't open a PR. Standing rules: American English; commits end only with the Claude-Session line; never
  force-push; no secrets.
