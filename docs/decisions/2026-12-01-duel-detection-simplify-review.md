# 1 v 1 detection, simplified: the independent review's fixes (Dec 1, 2026)

The independent review of #1127 (`review.md` on `review/duel-detection-simplify`) found one must-fix, five should-fixes and three nits.
The director's calls, as built:

- **M1.** A side Maia can't price stays listed, last, so the pricing loop, which only read a deep side when the list was empty, never read
  one again after a single failure. The loop now reads a deep side whenever a pass priced nothing (`scripts/residents/human.ts`,
  `humanPass`), and a deep post the server refuses (400 or 409) is posted again as failed, so it's listed after the rest and stops after
  `deep.failTries`.
- **S1.** A device's numbers that differ from our program's on the same build are never a watch (`duel.disputeWatch` is off, `null`).
  Ours replace any difference, so lying gains a cheater nothing, while an honest device can differ in ways the build doesn't name: an ARM
  phone (judge-determinism was measured on x86 only), a forgotten `DUEL_JUDGE_REV` bump, or a page whose engine file was updated under it.
  The case page shows each difference with each device's app version (**N1**: kept on the side as `a`). Turn the setting back on once
  real phones' logs show no honest mismatch.
- **S2.** Within Maia's range the deep check's numbers replace the devices' for the games it read (`deep.inRange` "replace"), as main's
  server check did. Keeping the higher of the two reads raised honest improvers' and returning players' reviews by 36% to 45% (pooled), and nearly every game of a
  player at watch is read twice. Past the range the higher read stands (#1126's S4). The report's "The deep read within Maia's range"
  scores the same careers both ways.
- **S3.** Every honest number in the report and the PR body pools two draws of the people (seeds 1201 and 1202), so no number rests on
  the draw the bars were chosen on.
- **S4.** The drift allowance past the range keeps the newest game's rating. It holds honest new accounts seeded at 2500 playing 2800 to
  20 per 1,000 pooled (the review's probe: 25 on the newest game's rating, 55 on the oldest's, 275 with no drift). Against main it costs
  engine users within 5 games 20 points seeded at 2300, 11 at 2600 and 28 at 2700, and within 10, 14 seeded at 2300 and 9 at 2700; at
  2400 and 2500 it catches more than main (the PR body has the rows).
- **S5.** At launch nearly every account has fewer than `deep.newGames` games, so tier 2 alone is about every side played: priced in the
  report's "The deep check's queue". A tier 2 or 3 wait now ends `deep.waitDays` (3) after its game (`endStaleWaits`, run by the
  schedule's `duelRun`), so an old backlog can't hide newer games; reported games and watched or reviewed players' (tiers 0 and 1) wait
  until they're read.
- **N2.** The case page's press sends 1 v 1 games to the deep check whether or not the engine server is configured.
- **N3** (preparation) is the theory job's: `2026-12-01-duel-detection-theory.md`.

The fixes are on `claude/duel-detection-simplify-fixes`, cut from #1127's head so it fast-forwards #1127's branch (the helper didn't push
to a PR it didn't open).

**The delta review** (`review/duel-detection-simplify-delta`). **D1:** the engines start before the per-side catch (`HumanWork.start`),
so an engine that won't load idles the loop and charges no side; only a 400 is posted again as failed (a network error, a 5xx or a 409
isn't held against the side). **D2:** the sweep leaves out reported games and the games of a player at watch or review, whatever tier
their side stored, by the deep list's own test; a report or a case can come after the game settled. **N-b:** its last statement
touches only rows whose every waiting side was at tier 2 or 3. **N-a:** the sim's method text says the deep read replaces the devices'
within the range.
