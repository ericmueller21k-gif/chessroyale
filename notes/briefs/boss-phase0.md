# Boss architecture, phase 0: the screen's hooks (branch `claude/boss-phase0`). Opus, high. About 3 to 4 hours.

high: animation and timing; a bug is a boss moment that shows wrong or a turn that waits too long, online or alone.

Read CLAUDE.md, `.claude/LESSONS.md`, `notes/briefs/rules-common.md`, `docs/areas/bosses.md` and the design
(`git show origin/claude/boss-architecture:DESIGN.md`: sections 1, 2 (b) and (c), 3's phase 0). Branch from `origin/main`.
Build (b) and (c) only: `turnHoldMs(view)` on each boss's rules and `turnMoments(view)` on each screen, one sum in `boss-timing.ts`
replacing the two; four hooks on `BossUi` (`shownBoard`, `prewarm`, `reset`, `jolt`), and `Boss.tsx` folds over the bosses on the side
in roster order (the chains' order today: keep it, it decides who wins) taking the first answer. Done when `Boss.tsx` and
`BossCharacter.tsx` import no boss file (19 and 18 today) and the holds are summed in one place. Nothing a player sees changes.
Prove it: typecheck, the unit tests of what you touch, the boss kit (`packages/chess/test/boss-kit.test.ts`), the boss specs whose
screens you moved (`node e2e/ci-select.mjs files <paths>` says which; phone and computer), and frame by frame before and after on
Big Boy's bounce and Birdie's train (`npm run frames:boss`; a few stills, not every frame). Don't touch e2e helpers or specs beyond a
check that must follow a moved name (phase 4 runs beside you, in the specs). Never name the Hidden Boss in text, commits or stills
(internal id `recluse`). A decision note of about five lines in `docs/decisions/`; `docs/areas/bosses.md` updated. Push work in
progress at each real step. Write the PR body in `.pr-body.md` (at most 40 lines: what changed, player-visible (none), changed
checks old → new, lane: targeted). Commit AND push `.done` (`git add -f`), check `git ls-remote`, stop. No PRs, no comments.
Commits end ONLY with `Claude-Session:` and your link (no Co-Authored-By, no model names).
