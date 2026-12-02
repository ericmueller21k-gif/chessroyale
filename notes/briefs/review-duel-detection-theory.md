# Review: 1 v 1 opening theory is never evidence (PR for branch claude/duel-detection-theory). Read-only. Opus, xhigh. About 45 minutes

Full lane (fair play). Read `CLAUDE.md`, `docs/areas/fairplay.md`, the brief `notes/briefs/duel-detection-theory.md` (branch
`claude/director-notes`), the PR body (`gh api "repos/ericmueller21k-gif/chessroyale/pulls?head=ericmueller21k-gif:claude/duel-detection-theory"`),
then `git diff origin/main...origin/claude/duel-detection-theory`.
1. **Can a cheater hide behind theory?** A move counts as theory only while every earlier move stayed in the set; the move that leaves
   counts, and so does everything after. Any way to stay "in theory" with engine moves (transpositions, hash collisions in 32-bit hashes,
   a position reached by a different order)? Collision odds at 14,887 entries.
2. **Honest players:** the set and where counting starts are the same for devices, our residents' program and the deep check; sides
   stored before are read correctly; nothing honest is newly counted.
3. **The sim's sharding** (`SHARD=i/N`, `DUEL_MERGE`): the merge gives the same report as one box (spot-check), and the paired runs are
   fair comparisons.
4. **The build script** respects the explorer's limits and is reproducible; the 72 KB set ships where the judge reads it, not in the app.
Each finding: severity, file:line, the failing case, a one-line fix. ≤ 1 page `review.md`, pushed to orphan branch
`review/duel-detection-theory`. Don't edit the PR's branch. Commits end with only `Claude-Session: <your session URL>`.
