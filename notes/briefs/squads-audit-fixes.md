# Squads audit fixes (Fable round 2, Dec 3): review/fable-squads

Effort xhigh (server, fair play, matchmaking). Full lane (fair play). Starts after #1194 merges: it reuses #1194's `socket-limits.ts`
and its judges' rules. Branch `claude/squads-audit-fixes` from main. Read `git show origin/review/fable-squads:review.md` and its probes
(`probes/`, six failing tests: each becomes a test as it passes).

## PR 1 (this helper)
1. **The seed (issue 1, first):** every draw (bracket, Pairs coins, tie and tiebreak coins, timeouts, bots) from a 128-bit secret kept
   only on the server, through a keyed hash (Web Crypto HMAC-SHA-256 or similar), never FNV over a 32-bit seed. A bot's vote is sent
   when it is cast, never its time ahead. Old lobbies (an hour at most) can finish on the old path or be let go; say which.
2. **One socket stalls the lobby (issue 3):** #1194's per-socket limits on the Squads DO, a `hello` timeout, and sync only to the asker.
   Measure the probe's 1,000 messages after.
3. **Party seats (issues 4-6):** a party's held seats lapse as a solo promise does; Cancel removes the party's ticket from the line;
   one seat per account in a party; a party seated in the last seconds isn't split (check the hold against the fill, as 50 v 50 does);
   a member gone past a grace frees their seat, and the leader can kick.
4. **Smaller:** a seat a bot played all tournament pays no placement crate on a late `reclaim`; one person alone with bots gets the
   same reconnect grace as other modes, not a two-minute loss (pick the number, write it in settings).
5. **Promised, not done:** fix the Handbook lines (Squads isn't ranked yet; the coin is the server's secret draw; Squads' crate and
   its cap said plainly) per docs/rules/writing.md; fix squads.md and matchmaking.md's stale lines.

## PR 2 (a later helper; the director decides after PR 1)
Bots' moves in a lobby with people: a lone device answer never decides a bot's move, and agreeing devices are checked the way #1194's
judges are (audits, fail closed for the judges). Strikes go to fair play's record. Measure the engine server's added cost.

## For Eric (not built)
Mercenary (about 1,500 lines nobody reaches) and the Mode vote with two "Coming soon" cards (12 s a lobby): keep, move out of the live
path, or cut.

Push at each step; report in 5 lines; the director opens the PR. Commits end only with a `Claude-Session:` line (no Co-Authored-By).
