# Brief: review of "legalMoves from chess.js's own generator" (#1215)

Model Opus, effort high (the chess rules every mode uses). Read-only on the PR's branch. About 30 minutes.
PR #1215, branch `claude/duel-detection-cost`: `packages/chess/src/rules.ts` now builds legal moves from chess.js's internal generator
(the duel-detection test 226 s to 30 s), and Squads' board uses it. Read CLAUDE.md, the PR body and its decision note.
1. Is it the same set of moves as before, in every case: castling (both sides, through check, after rook moves), en passant (pinned,
   discovered check), promotion (all four pieces, with capture), check and double check, stalemate, Squads' boards? Write a probe that
   compares old and new over many random and hand-made positions (a few thousand), and say what it found.
2. Does it lean on a chess.js internal that a version bump could change silently? Is the version pinned, and does a test catch a change?
3. Same move order where anything depends on order (bots' picks, the opening book, replays)?
Output: review.md on an orphan branch `review/duel-detection-cost` (verdict SHIP or FIX, findings with file:line and probe); report.
