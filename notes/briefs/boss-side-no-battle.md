# boss-side.spec without the played battle (Opus, high)

Effort high: a test change on one of Eric's guard tests (CLAUDE.md effort rules). Branch: `claude/boss-side-no-battle` from `origin/main`.
Lane: targeted. **Eric approved this guard-test change (Dec 7, 12:55 AM Central): "go ahead with the boss test fix".**

## Why (pipeline audit Dec 7, N1: notes/pipeline-audit-2026-12-07.md on claude/director-notes)
`e2e/boss-side.spec.ts` went 572 → 1,140 s of test time a full run (now the slowest spec). #1262 (Dec 5, "every key size") added one test
per boss in `BOSS_KITS`: each loads `?brain=stockfish&pace=quick`, waits up to 60 s for play, plays to `results` (30 s), and only then
steps through the key sizes. The battle is played only to reach the two screens being measured; it also puts Stockfish in a layout test.

## The job
- Reach both screens without playing a game: the battle screen right after `play`; the result screen from a debug end (use the
  existing `?debug`/test-switch way to end a boss battle at once if there is one; if not, add the smallest test-switch-only one).
- Keep every boss and every key size and every assertion: what's checked stays identical; only the way in changes. List any assertion
  whose wording changes, old → new, in the PR body (Eric's rule for guard tests: docs/rules/eric.md).
- While there, one look (no fix unless it's obvious and tiny): why boss-bar.spec grew +33% on the same 13 tests.
- Run `node scripts/impact.mjs --diff` before pushing. Locally run just boss-side.spec, both projects, under the shared e2e lock;
  report its time before and after.

## Output
Push the branch; write a 40-line-max PR body to `notes/pr-body.md` (what changed, the time saved, checks changed old → new; decision
note ≤ 250 words if a call was made). Don't open the PR or message anyone; the director does. Commits end only with
`Claude-Session: <your session URL>` (no Co-Authored-By). American English. Work lean (CLAUDE.md "Working lean"); about an hour.
