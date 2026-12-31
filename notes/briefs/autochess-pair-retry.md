# Auto chess: Bob is paired, Ann never hears (one retry on main, Dec 31)

Read `notes/briefs/rules-common.md` first, then `docs/areas/matchmaking.md` and the Auto chess page.

**What happened.** Main run of d78459ecaad390ad29458c78e8dfa0205ab2646f (e2e run's shard job 163846394195), phone project:
`e2e/autochess-online.spec.ts:168` failed at line 215 and passed on its retry. Bob's ask was answered with a `code`, but Ann's stage
stayed on "Finding opponent…" from 0:01 to 0:05 and never said "Opponent found…". The merge before it (#1970) changed only the first
purchase's words.

**Not known: the cause.** One idea to test, not a finding: the test has Ann search, Cancel, get a refusal, then search again. Her first
ask is held by the server with no ticket told yet, so a ticket of a canceled search might stay in line and be the one Bob meets
(`packages/app/src/duel.ts` `start`, `tellCancel`, `params`; `packages/server/src/matchmaker.ts` `autochessNext`, `ask`, `cancel`; the
queue's `cancel(ticketId, search)`). 1 v 1 uses the same client class, so say whether it can happen there too. Other causes: the held
ask of Ann's second search answered late, or the test's own `route`/`unroute`.

**Do.** Find the cause by reading and by forcing the case (hold or delay the asks so the order is certain); a run that never meets the
case proves nothing. If the game is wrong, fix the game with a unit test that fails without the fix, and leave the e2e's checks as they
are. If only the test is wrong, make it wait for the right thing. No longer timeouts as a fix. If you can't make it happen, say so plainly
with what you ruled out.

**Then.** Push to your branch from main, with a decision note (≤250 words) and a PR body at `notes/pr-body-autochess-pair-retry.md` on
claude/director-notes (≤40 lines, changed checks old → new). Don't open the PR or wait on CI. Message the director with the cause, the
full sha, and exactly which tests you ran. If the cause could be abused on purpose, say that only in your message, never in a file.
