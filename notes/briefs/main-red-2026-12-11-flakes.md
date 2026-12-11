# Main red, Dec 11: two tests passed only on their retry (fix at the cause)

Main's full e2e run on 2d43e70ba (#1351's merge, the Stranger's Gravity Well) was red only because two tests passed on their retry
(main's rule since Nov 10: a flake is fixed at its cause, never hidden). Run 48703128667. While main is red, only fixes for this red merge.

1. `e2e/stranger.spec.ts:270` [phone], his farewell. Line 477: `expect(lastSeen.a).toBeLessThan(0.2)` got 0.2222. `a` is his fade at the
   door, 1 to 0 over STRANGER_FAREWELL.outMs (700 ms; tower-floor.ts farewellAt). The test samples by requestAnimationFrame; on CI's
   software GPU frames are about 100 ms apart and can stall longer, so the last frame with a > 0 can be 150 ms before the end. A fixed
   alpha threshold depends on frame timing. Lesson from 076902eb6: these checks go by the clock, not by sampled frames. Keep the check's
   intent (he fades out at the door and is gone at its end, not cut off early) and make it hold at any frame spacing.
2. `e2e/boss-side.spec.ts:420` [desktop], "moo's words said through his entrance stand at his head once he's in". Line 454: head.top -
   box.bottom was 8.09, needs >= 10. The same check flaked for smudgy on Dec 8 (notes/briefs/smudgy-words-flake.md; no fix landed). It
   is now twice, so find the cause: the head's top is read from the canvas's painted pixels at one moment (his idle bob or an entrance
   frame?) while the bubble's place may follow a fixed head line, or the bubble's rise is still moving after 600 ms. Decide whether the game
   or the test is wrong. If the bubble really can sit 8 px off his head, that is a game fix; if the test measures a moving thing at one
   instant, make it measure what the rule means.

Lane: targeted (e2e only unless the cause is in the game). Check docs/rules/eric.md: if either test is a guard, any change to its check
needs Eric's OK, so stop and report instead. Run `node scripts/impact.mjs` per CLAUDE.md. Prove each fix locally by running that test
repeatedly (e.g. `--repeat-each 10`, under the shared e2e lock, `-c` a local config with executablePath /opt/pw-browsers/chromium) and,
for #1, with frames slowed (e.g. CPU throttling or a busy loop) so a late last frame is reproduced before the fix and passes after.

Branch: claude/main-red-flakes-1211 from origin/main. Push work in progress at each real step. Write the PR body to
docs/ideas/main-red-flakes-1211-pr.md (what changed, the cause of each, the changed checks old -> new). Don't open the PR; the director does.
Decision note: about five lines in docs/decisions/2026-12-11-main-red-flakes.md. Commit messages end only with your Claude-Session
line (no Co-Authored-By naming a model). American English. Read notes/briefs/rules-common.md on claude/director-notes first.
Effort: high (timing and animation test work). About an hour. End with a short report.
