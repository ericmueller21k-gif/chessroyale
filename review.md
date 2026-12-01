# Review: PR #1127, 1 v 1 fair play simplified (independent, read-only, head e18a186d)

**One must-fix, five should-fix, three nits.** Core and server duel suites and account-data pass locally (93/93); CI `check` is green.
Probes are paired sim runs at seed 1201 with filtered groups, which makes them a second draw of the people: the drift on, read from the
run's oldest game, and off (`cheatTop,heldTop`), and the deep read on and off (`heldMore`). Nothing was pushed to the PR.

## Must-fix

- **M1. One side Maia can't price stops the deep check for good.** `scripts/residents/human.ts:90` reads a deep side only when the
  pricing list is empty, and the server keeps listing a side the program failed on, last (`fairplay-duel.ts:507`, `:528`; test
  `fairplay-duel-detection.test.ts:570`). `run.ts:341` starts that one loop. After one failure, no report, press or `deepFirst` is read
  again, and past the range everything falls to the devices-only floor without a warning. A deep post the server refuses (400 or 409)
  is never counted as a failure either, and `limit=1` lists it first on every pass. *Fix:* read a deep side when the pass priced
  nothing (`!worked`), and post `failed` when the deep post isn't answered 200.

## Should-fix

- **S1. A "lie" catches nobody and can charge an honest player.** A device's number never stands alone, because ours replaces any
  disagreement (`plyOf`, `:266-275`), so lying gains a cheater nothing. A device is still charged (`:650-652`; a watch at two opponents,
  `duel-fairplay.ts:696-699`) whenever it differs from our program for a reason the build string misses: an ARM phone
  (`judge-determinism.md`: "Untested here: real ARM phones"; our host is x86), a forgotten `DUEL_JUDGE_REV` bump, the residents' host on
  older code than the app, or an old page whose worker restarts onto a newer engine file (app `engine.ts:5-6` has no version in the URL).
  When the cheater posts nothing, the honest opponent's device is the one compared (`x.theirs`). The reviewer's brief says honest
  devices "never" do this (`fairplay-reviewer.md:102-104`). *Fix:* show lies on the case page without a watch until real phones' logs
  show no honest mismatch, with the device's app version beside them (N1).
- **S2. In range, "the higher read stands" raises honest improvers' reviews by about a third, and the PR doesn't show it**
  (`duel-fairplay.ts:694-698`; #1126's S4 asked for it past the range). Paired, deep read on against off: improving 1300 to 1800 52.5
  against 35.0 per 1,000; 1500 to 1800 70.0 against 55.0; returning 85.0 against 60.0; prep at 2100 820 against 640 (985 of 1,000 are at
  watch, so nearly every game is read twice). *Fix:* keep the higher read past the range; in range let the deep read replace the
  devices' for the games it read, as main's server check did, or put the paired rows and what it buys (part-timers) in the PR body.
- **S3. The honest numbers are one draw's, and the drift slope was chosen on that draw.** The second draw gives 2900 at 27.5 per 1,000
  (11 of 400; the PR says 6.7, range 2.6 to 17.0), seeded 2500 playing 2800 25.0 (PR 16.7), improving 1300 to 1800 52.5 (PR 28.3, range
  17.8 to 44.9) and returning 85.0 (PR 75.0). Pooled, they're about main's, so "the honest numbers improved" isn't shown. *Fix:* choose
  on one draw and report another, or pool two, in the PR body and the report.
- **S4. The drift allowance reads the rating that an engine user's wins earned.** `duelAboveDrift` takes the run's newest game
  (`duel-fairplay.ts:657`). Newest (now), oldest and no drift, paired: a new account seeded at 2300 is reviewed within 5 games 45%, 64%
  and 68%, and within 10 86%, 100% and 100%; 2700 within 10 85%, 90% and 100%. Honest players seeded at 2500 playing 2800 read 25.0, 55.0
  and 275 per 1,000. The PR body doesn't give the catch lost against main (seeded 2300 within 5: 65% to 44%; 2700 within 10: 98% to
  86%). *Fix:* state it. Moving to the oldest game trades that catch against that honest row, which is the director's call.
- **S5. The queue estimate leaves out launch.** "About 276 sides a day" assumes 6% for reports, upsets and new accounts, but at launch
  nearly every account has fewer than `newGames` (10) games, so it's at tier 2. Waits never end, and the late scan in
  `residentsJudgeList` reads the oldest 100 waiting rows (`fairplay-duel.ts:386`), so a stale tier-2 backlog hides newer games' missing
  plies. *Fix:* price the launch case, and end a tier 2 or 3 wait after a few days.

## Nits

- **N1.** `judged.a` (the app version) is written (`:313`) and never read, and it's dropped at settle (`:683`), so the decision note's
  "kept beside it for a person" isn't true. Copy it onto the side, or drop it.
- **N2.** The case page's press sends 1 v 1 games to the deep check only when the engine server is configured (`admin.ts:648-655`), which
  1 v 1 no longer needs. Call `checkDuelGames` outside that branch.
- **N3 (item 7).** Yes, this PR makes prep worse: S2's in-range deep read takes it from 640 to 820 paired. Scoring unscored moves helps
  it a little.

## Checked and fine

- Only our program posts as it: the judge, human and deep posts refuse an admin's session (`residents.ts:350`, `:359`, `:368`), and no
  player path reaches them. Two builds are a missing check, never a lie. On a shared device no device's number counts. Posting nothing
  or claiming another build only sends the game to our program.
- The removals: nothing live refers to `aloneCap`, `disputeTie`, `serverFirst`, `cheatServer` (comments only), the look-back or the
  points. Main's bars (`duel-fairplay.ts:794-798` on main) reduce to evidence 12 and 20, so the points never changed a level.
- Unscored moves: one restricted judge search per full-top ply (about 19% of plies, at most 20 moves), the judge's own method for a pick
  outside its top. It only adds to Maia's sound share.
- Page switches are counted per move and capped at 99. They aren't in the game view (`duel-room.ts:173`), the download or any player's
  read, and they're never evidence. The privacy sentence is plain and true.
- `away` is a nullable added column (instant on a full table, re-runnable), kept with the game under "deleted" on erasure as `times` and
  `checked` are. `judged`'s new keys are cleared at settle.
