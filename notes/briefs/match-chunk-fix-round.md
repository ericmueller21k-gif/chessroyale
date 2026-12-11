# #1362 fix round: three tests the match's new load order breaks

Effort xhigh (the match's load order; a slip breaks a match). Opus. Fresh helper; push WIP at each real step.

## Where it stands
PR #1362, branch claude/match-chunk-per-boss: `packages/app/src/match-load.ts` loads the bosses' art pieces (characters/effects/*,
ten figures, then characters/kits.ts) before `screens/game-screens.ts` (`loadGame`, lazy-game.ts) or `solo.ts` (`loadSolo`, App.tsx).
Read the PR body, the decision note docs/decisions/2026-12-11-match-chunk-pieces.md and the diff first
(`git diff origin/main...origin/claude/match-chunk-per-boss`).

Its full run on f47990d2 (run 48781477271) failed four tests, each on both tries:
1. `e2e/live-window.spec.ts:24` [desktop]: nodes +47 (< 40). FIXED by the director (268bd3df): the head grew 20 -> 68 with the
   pieces' preload tags after the baseline; body did not grow. The test now counts after `matchScreens`.
2. `e2e/xp.spec.ts:687` [phone] "Resume whose game won't load": aborts `/assets/solo-*.js` until the page loads again; after the
   reload the match never reached "play" (received undefined at :705). The failed-chunk path through loadSolo differs from a
   plain `import("./solo.ts")` (stale.ts, lazy.tsx). Also check its sibling tests right below (a dropped file with no deploy).
3. `e2e/tiger.spec.ts:435` [desktop] "Babur online: a reload mid-hoops draws the rings as they are": after the reload the recorded
   rings lack the three `:burn` blocks (expected a3/d3/g5:burn). Something reads the effects or kits before they're in, or a module
   now evaluates in a different order on a reload into a live match.
4. `e2e/battle-tower.spec.ts:1896` [phone] (v2's items, the God King's menu): failed at a helper, `e2e/battle-tower.spec.ts:47`.
Read each failure's trace (artifacts of run 48781477271; `notes/tools/ci-fail.sh <sha>` for the summary), and the next run on
268bd3df (it shows whether 2-4 still fail).

## Job
Find the cause of each (one cause may explain several) and fix it in the load code, not the tests, unless a test assumed the old
single chunk in a way a player never would (then say exactly why, old -> new). Keep the gains (longest task into a match, measured as
before) and Eric's rules: load first, then show; a chunk that fails is tried once, then the plain Reload message; simple beats flashy.
If the piece-by-piece load can't be made safe simply, say so and propose the smaller version (for example art pieces for the screens
only, solo unchanged) with its numbers.

Before you start: run `node scripts/impact.mjs --diff` on the branch and read what it names. In your report, say what it printed that
you used, what it missed, and about how long it saved or cost you.

Branch: `git fetch origin claude/match-chunk-per-boss && git checkout -B claude/match-chunk-per-boss origin/claude/match-chunk-per-boss`
(push to it; never force-push). Update the PR body in `notes/pr-body-match-chunk-per-boss.md` on claude/director-notes (at most 40
lines; list changed checks old -> new, including the director's live-window one), then report to the director,
session_01JuCWRsjucXVmvWfxQAC7Dn, by send_message. Never `.pr-body.md` or `.done` on the branch. Read notes/briefs/rules-common.md
first. Locally run only the four tests and those you change. Commit messages end only with your Claude-Session line. American English.
