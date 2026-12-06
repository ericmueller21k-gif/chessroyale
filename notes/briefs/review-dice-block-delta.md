# Delta review: Dice Block review fixes (#1305), Dec 6

You are an independent reviewer for the HunChess director (repo ericmueller21k-gif/chessroyale). Opus, effort high. Read-only on the
code: never push to `claude/dice-block`. Don't message anyone; the director reads your file.

Read CLAUDE.md, then the first review `notes/review-dice-block.md` and the fix round's own account `notes/dice-block-fixes.md` (on
`claude/dice-block`), and `docs/decisions/2026-12-06-dice-block-review-fixes.md`. The fixes are the commits on `claude/dice-block` after
ea9bea42 (`git log ea9bea42..origin/claude/dice-block`; main was merged in at 2e7726d4, so read `git diff 2e7726d4^2..origin/claude/dice-block`
or per commit, not main's changes).

Check, with your own scratch tests where it helps (delete them; push nothing to the branch):
1. Each finding (B1, M1, M2a-c, m1-m4, the nits, the Stranger line) is really fixed, at its cause, and its test fails without the fix.
2. What the fixes could break: the shared `stockfishRefuses(fen, aloft)` and `ItemMarks` for the piece items (`tower-items.ts`); the
   kit's `sideTracked` moved to `bosses/index.ts`; `followBoard` after the dice step; holds letting go on `board.history`; the party seed
   drawn at prepare; the `nothing` state. Single-boss floors, the God King's own powers, solo and party.
3. The new sweep test: does it really cover every tower boss with powers live, and is it deterministic (no flake)?
Budget: about an hour. Write `notes/review-dice-block-delta.md` on branch `claude/director-notes` (fetch, add the file, commit, push;
message ends only with `Claude-Session: https://claude.ai/code/session_01JuCWRuPpvjpkJLcU3sM3cR`): a verdict line first (MERGE, or MERGE
AFTER FIXES with each must-fix as file:line and a failing case), then findings by severity.
