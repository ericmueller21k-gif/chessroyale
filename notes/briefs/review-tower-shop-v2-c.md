# Independent review: PR #1319, tower shop v2 phase C (the Crystal Ball and best-move tickets)

Model Opus, effort **xhigh**, read-only (no pushes to the PR branch). Full lane: fair play, stored data, a protocol message, tickets.
Time box about 45 minutes. PR: https://github.com/ericmueller21k-gif/chessroyale/pull/1319, branch `claude/tower-shop-v2-c`, head
494bd180 (main e58e0950 merged in). Its brief: `notes/briefs/tower-shop-v2-c.md`; the build brief `notes/briefs/tower-shop-v2-build.md`;
the design `docs/ideas/tower-shop-v2.md` ("Crystal Ball (engine lines) and fair play", "Best-move tickets", "Tickets"). Phase B's
reviews (`notes/review-tower-shop-v2-b.md`, `notes/delta-review-tower-shop-v2-b.md`) for what's built. All on `claude/director-notes`.

## Look hardest at
1. **The Crystal Ball can't be abused:** spent first, server-side, once; solo's ply check (same ply again yes, any other no); a party's
   lines told only to the member who used it, once, never after their pick; the cap of helped moves (`helpedMax: 3`) holds whatever a
   client sends; no power-up spent, turn not re-dealt. Engine lines never reach anyone else (the room's broadcast, spectators, replays).
2. **Fair play:** helped moves left out of every signal (judged-move strength, hard finds, timing) exactly as the God King's own moves
   are; `helpedOn` marks only that player's move that turn; the boss records' new `items` and `helps` columns (migration, old rows,
   erase, download) and `helpedBy`.
3. **Best-move tickets:** the design's four rules as built in `tower-best.ts` (gap 0.10, no recapture on the square just taken, not out
   of check, not a decided game, never a power turn, the God King's move or a helped move); at most 3, paid only on a win, once, in the
   floor's ticket op; the client can't claim more (solo's result sends `bestMoves`: is the server's count checked, or trusted?). The
   calibration against the bank.
4. **Phase B's leftover:** a kicked never-came admit marked `revoked` and kept: their end gets written, a start item comes back, the
   copy's fight clears; no new way in for a revoked member (their pass refused everywhere).
5. **Screens:** the menu row, the lines, the result line at every key size (`notes/assets/tower-shop-v2/crystal-*-sheet.png`); nothing
   hidden or shifting; text per docs/rules/writing.md.
6. The changed checks (PR body) and the helper's two calls flagged in the decision note
   (`docs/decisions/2026-12-07-tower-shop-v2-crystal.md`). No guard test of Eric's rules may change.

## Output
Write `notes/review-tower-shop-v2-c.md` on `claude/director-notes` (`git pull --rebase` first): a verdict line (MERGE / MERGE AFTER
FIXES / BLOCK), then findings ranked Blocker, Major, Minor, each with file:line, the failing case and the fix. Push it, then end with a
short report.
