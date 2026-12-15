# Smudgy's rook-taken moment shows with no paint and no drip on a slow device (Opus, high; boss lane)

Effort: high: a boss moment's timing in the app, played on real phones.

Found by the boss-beat-clocks helper (Dec 15, PR #1432; its PR body: notes/pr-body-boss-beat-clocks.md). Under CPU load (4 busy
loops), Smudgy's rook-taken moment (`.pm-taken`) is on screen for about 1.1 s with no frame gap over 0.4 s, yet its paint never shows
and the drip sound never plays. The helper's guess: the moment's `now` against its `at` in the app (a moment that starts late reads
as already past its paint/drip beats, so they're skipped). e2e/smudgy.spec.ts's hidden-rook drip check (as #1432 leaves it) is the test
that shows it: it fails under load on purpose.

Do:
1. Reproduce locally under load (the e2e lock; 4 busy loops) on the smudgy spec's check, on main with #1432's branch merged in if
   it's not on main yet (`git fetch origin claude/boss-beat-clocks`).
2. Find why the paint and drip are skipped: the moment's clock, the beat schedule, or the sound's start. Fix it in the app so a late
   start still plays the paint and the drip (the whole moment plays out, as Eric's rules ask of every animation: docs/rules/eric.md),
   in solo and online. Check the other bosses' moments that use the same beat code for the same flaw (name them; fix the shared code).
3. Prove it: the smudgy check under load before (fails) and after (passes, 10 runs); the boss kit's unit tests
   (packages/chess/test/boss-kit.test.ts) and the app's unit tests you touch.

Branch claude/smudgy-taken-paint from origin/main (merge claude/boss-beat-clocks in if #1432 isn't merged yet). Push as you go. No PR:
write the PR body (at most 40 lines; rules-common.md's template) to notes/pr-body-smudgy-taken-paint.md on claude/director-notes and
report in under 15 lines with send_message to "@parent". About an hour.
