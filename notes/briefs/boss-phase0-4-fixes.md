# Boss phases 0 (#1077) and 4 (#1078): the review's fixes. Opus, high. One round, about 1.5 hours.

high: every boss's screen timing and every boss spec.

Read CLAUDE.md, `notes/briefs/rules-common.md` and the review (`git show origin/claude/boss-phase04-review:REVIEW.md`). Merge
`origin/main` into each branch first (they're two merges behind; the review found no conflicts).
**On `claude/boss-phase0`:** should-fix 1 (one table test in the boss kit: `bossTurnHoldMs(view, state)` against the eleven-term sum for
every boss's battle, and `bossTurnHoldMs(view)` against solo's), should-fix 2 (an app test on `BOSS_UI`'s order: the earlier answer wins,
`under` lets the next build on its fen, the list's first ids), and the nits (the decision note to 10 lines; a comment at Big Boy's
`bounceOf` on the old quirk; leave Sawyer's `under` as is). Commit and push, then:
**On `claude/boss-phase4`:** should-fix 1 (`settle: false` skips the settle wait; use it in the seven specs the review lists, matching
their old copies), should-fix 2 (trace `e2e/boss-battle.ts` in `areas.json` like `e2e/helpers.ts`, drop the hand list and the bosses
page's step 9 line that asks for it; prove it with `node e2e/ci-select.mjs files e2e/boss-battle.ts` and the ci-select test),
should-fix 3 (Alfil's loop: catch only "no move kept", or one `yourMove` then `wait: false`), and the nits: the PR body says "moves
picked by `pickMove`" with the picker changes listed, names `hollow.spec.ts`'s taunt test among the guard specs, and the grex and
boss-powers "no move kept" throws; `stranger.spec.ts`'s stacked JSDoc and `turnIn` polling `turnNow` itself; `timber.spec.ts`'s blank
first line. No assertion weaker, no timeout shorter. Run what you touched: typecheck, the kit and the new app test, and the specs you
changed on phone and computer (`--trace off`). Update each branch's `.pr-body.md` (at most 40 lines; changed checks old → new). Commit
AND push `.done2` on each branch (`git add -f`), check `git ls-remote`, stop. No PRs, no comments. Commits end ONLY with
`Claude-Session:` and your link (no Co-Authored-By, no model names). Never name the Hidden Boss.
