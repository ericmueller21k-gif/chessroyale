# Review: HunChess AntiCheat (#1139, one block, the silent pool). Read-only. Opus, xhigh. About 90 minutes

Full lane (fair play, matchmaking, stored data: two new D1 tables). Branch `claude/anticheat-unify`; PR body
`gh api repos/ericmueller21k-gif/chessroyale/pulls/1139 --jq .body`; brief `notes/briefs/anticheat-unify.md` on `claude/director-notes`;
`reports/anticheat-pool.md`; the decision notes it adds. Check, each with a failing case if wrong:
- **Honest players:** pool entry can't be reached by a path the sim doesn't model (a mode's adapter scoring moves it shouldn't: premoves,
  boss powers, tokens, theory, a locked opponent's moves counted against the other side); release really restores rating, deviation,
  rank points, peak and streak, once, and can't be gamed by short games or resigning (12+ counted moves each, read together); a second
  pooling within 90 days goes to a person.
- **The lock:** 2× the review bars; a locked player's own moves stop being scored and nothing else stops (their opponents' still are).
  A ban is never automatic.
- **Matchmaking:** pooled tickets meet only the pooled or a resident after 15 s; nothing tells a player they're pooled (no timing, UI,
  API or socket tell); an unpooled player is never paired with a pooled one.
- **Moved code:** the scorers moved from core into `packages/anticheat` without changing a number (1 v 1, 50 v 50, Squads, the boss
  results guard): compare outputs before and after on the existing tests and sims.
- **Stored data:** the migrations, the new tables' keys and indexes, deleting an account (both tables), a player in flight at deploy.
- **The design gap the helper names:** only 1 v 1 pool games lock or release, so a player pooled from 50 v 50 or Squads who never plays
  1 v 1 waits for a person. Say how big that is and the simplest fix; Eric's goal is every PvP mode.
- eric.md rules; changed checks listed honestly.
≤ one page `review.md` on orphan branch `review/anticheat-unify`, findings ranked (blocker, major, minor, nit) with a failing case and a
fix each. Commits end with only `Claude-Session: <your session URL>`. American English.
