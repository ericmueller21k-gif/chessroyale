# Boss architecture, phase 4: one harness for boss specs (branch `claude/boss-phase4`). Opus, high. About 2 to 3 hours.

high: tests every boss's battle leans on; a slip is a red main or a check that quietly checks less.

Read CLAUDE.md (the test lanes), `notes/briefs/rules-common.md`, `docs/areas/bosses.md`, `docs/rules/eric.md` and the design
(`git show origin/claude/boss-architecture:DESIGN.md`: sections 1 ("Two more, found on the way"), 2 (f), 3's phase 4). Branch from
`origin/main`. Build `e2e/boss-battle.ts` (`phase`, `yourMove`, `powers`, `squareAt`, `tap`, `play`, a frame recorder) beside
`pickMove`, and move the boss specs onto it: each spec's own copies of those helpers go. Done when `phase` is declared once (19 specs
today) and no spec has a move picker of its own. Every assertion stays as strong as it was: no check removed, loosened or retimed;
where two copies differed, take the one with the fix and say so. A spec that guards a rule in `docs/rules/eric.md` keeps its
assertions word for word (list each in the PR body). Add `e2e/boss-battle.ts` to `e2e/areas.json` (it maps to the boss specs) or
`check` fails. Prove it: typecheck, and every spec you moved on phone and computer (under the e2e lock; `--trace off`), plus
`e2e/boss-smoke.spec.ts`. Phase 0 runs beside you in the boss screens (`Boss.tsx`, `BossCharacter.tsx`, `boss-timing.ts`): don't
touch app code. Never name the Hidden Boss in text, commits or file names (internal id `recluse`). A decision note of about five
lines; the ops or bosses area page's test section updated. Push work in progress at each real step. PR body in `.pr-body.md` (at
most 40 lines; changed checks old → new; lane: targeted, tests only). Commit AND push `.done` (`git add -f`), check `git ls-remote`,
stop. No PRs, no comments. Commits end ONLY with `Claude-Session:` and your link (no Co-Authored-By, no model names).
