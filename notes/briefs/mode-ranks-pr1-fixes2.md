# Mode ranks PR 1: the delta review's fixes (PR #993, branch `claude/mode-ranks`). Opus, xhigh, alone. One round, about 1.5 hours.

xhigh: ratings and rank points; a bug mis-ranks every player for a season.

Read CLAUDE.md, `notes/briefs/rules-common.md`, the delta review (`git show origin/claude/mode-ranks-review:REVIEW-2.md`), the PR body
(`.pr-body.md`) and `docs/decisions/2026-11-29-mode-ranks-fixes.md`. Work on `claude/mode-ranks` (pull first). The director's calls:
1. **Soften `squadShare`** to min(1, (RD² + k²) ÷ (mean RD² + k²)), k = 100 in `MODE_RANKS`. Keep the carry protection (the review:
   +5 in the first win, about 31 RP over 10); test the review's cases (friends at RD 100 → ~0.74, RD 80 → ~0.87, 30 days away →
   ~0.85) and loosen `mode-ranks.test.ts:318`/`:329` to match. Say in the design that teammates' RP can differ, and why.
2. **Last place** is the worst place among the real players who didn't leave: bots and leavers below don't count (bots never count).
   Tests: a bot cut below, a leaver below (both: the worst finisher gains no RP), ties for last, a leaver in last keeps their result.
3. **Per-player entry points** `crowdRankOf(id, freshRecord, entrants, now)` and `squadsRankOf(...)`: swap that player's row in, work
   out that one player only; a test that each equals `crowdRanks`/`squadsRanks`'s entry when nothing changed. The design's write path
   names them.
4. **Docs only:** the design's risk (2) says a party of one's fill bots follow its own rating (flattening counts ~3x; caps at 2400),
   and PR 2's sim must report solo and duo squads against full ones. Nits 5-7 as notes for PR 2/PR 3 in the design (small-share
   rounding; `scoreMinMoves` per window; `perMoveAt` keyed by cut or checked as k + 1 entries).
Add 2-3 lines to the decision note (no new file). Typecheck and core unit tests. Update `.pr-body.md` (at most 40 lines; changed
checks old → new). Commit AND push `.done2` (`git add -f`), check `git ls-remote`, stop. No PRs, no comments. Commits end ONLY with
`Claude-Session:` and your link (no Co-Authored-By, no model names).
