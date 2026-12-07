# Brief: squads-watch.spec.ts:167 flake, fixed at its cause (Opus, effort high)

Effort high: a test-timing investigation in Squads' lobby and bot work, with a small fix.

**What failed.** PR #1320's e2e run (head 62768120, run 47884526911, shard 8, phone) failed once and passed on its retry:
`e2e/squads-watch.spec.ts:167` "who's watching…", at `nextDuty` (:37, called at :179). After `relayLobby` (Wes = a dressed
account, Ned = a plain SquadsClient, both with no engine and no `play`), Tess never got a duty within 90 s. It failed once before
too (410cc6a2, at :185, `toBeGreaterThan(0)`, received 0). That's 2 of about 143 stored runs.

**What the failure's page showed** (error-context of that run's report artifact `e2e-report-shard-8`, id 16090078690):
- Round 1 · Relay. Tess on Kings v Rooks, board 2, "Their move here".
- Rooks' clock 0:42 and running (78 s spent); Kings 1:50.
- Board 2's turn order: Skewer Sue (bot) next, You in 2, Quentin, Ned, Emma, Bert, Mabel, Wes.
- Wes "last played b3 on board 2"; Quentin d4 on board 1; Emma e3 on board 3.
- The lobby URL asks for a 60 s cap on a move (`clock=120,0,3,0,60`). Rooks' move had still not come after 78 s.
- The trace holds no socket frames or console lines.

**Ruled out:** Wes and Ned taking bot work. Only a client with an engine sends `speed`, and `r.devices` (`deviceUp`,
`pickDevices`) holds only those. Tess's phone page is the only worker device.

**Find:** why a Rooks bot move (or the half) can wait past the 60 s cap. Candidates:
- the bot-work fallback (`squads-lobby.ts` ~1704: `dutyDeadline - fallbackMarginMs` vs `liveCutoff * bots.inTime`) when the only
  device is a busy CI phone page;
- what the cap in the test URL actually caps;
- Wes and Ned's own duties (no `play`) adding a cap's wait to a half before Tess's.

Reproduce it locally under the e2e lock if you can (`--repeat-each`, CPU throttled), or prove it from the code with a unit test in
the lobby's tests. Fix the cause: the lobby's code if a real lobby can stall the same way, else the test's setup (for example, Wes and
Ned playing their own turns, or a wait that matches the rule). Never just raise the timeout without the reason.

**Lane:** targeted. Run only this spec (phone) and the lobby unit tests you touch. Branch `claude/squads-watch-167` from main. Push
your work and put the PR body (what the cause was, the fix, checks changed old → new) in `notes/pr-body.md` ON YOUR BRANCH. Don't
open a PR. Commits end with `Claude-Session: <your session URL>`, no Co-Authored-By. American English.
