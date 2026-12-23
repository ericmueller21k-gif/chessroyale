# Auto chess between two people: the server's half

The server's part of casual Auto chess between two people: the queue, the game and its fights. No screen uses it yet (the next PR), so players see no change.
It builds on #1687, which is merged.

**What it adds**
- A queue that pairs the two who waited longest, never two with a block between them. One open game per account.
- `AutoChessGame`, one object per game. The server decides gold, offers, purchases, placement, moves, the fight, damage and the result. Each player is sent only their own view.
- The server works out each fight a few moves at a time and sends both players the same moves.
- Every roll is drawn fresh, so there is no seed a player could work out.
- 60 s away loses, Leave loses at once, and both away means no winner. Three rounds in a row of doing nothing counts as away; any tap counts as being there, and only that player is told before the last one.
- Round 25 is the last: more HP wins, the same HP is a tie. (137 whole games between bots took 6 to 11 rounds.)
- The meeting's quick lines, under 1 v 1's chat rules.
- `AUTOCHESS_PVP.live` is false: only admins can search (and a server with test switches on). Kill switch: `PAUSE_AUTOCHESS`.
- **Migration `v9`** (`AutoChessGame`). Main's last tag was `v8` on Dec 23: look again before merging.

**Not in it:** the screens, inviting a friend, and the beta testers' check (their table comes with #1686).

**Lane:** full: `full-e2e`, and three independent reads (`notes/reviews/autochess-server.md` on claude/director-notes; the last one: merge, nothing to fix).
Good places to look: `AcRoom.view` (what each player is sent), `AcRoom.act` (made-up messages), `AcRoom.advance` (drops and restarts), and the matchmaker's shared `openGame` and `placePair`, which ranked 1 v 1 now uses too.

**Tested:** typecheck of every package; every unit test of server, core, anticheat and the app, plus the Auto chess rules' own; each new guard was removed once to see its test fail; on the real local server, two signed-in players through two whole rounds with a drop, a return and a leave. Whole games to 0 HP were played on the screens' branch, which holds this code. The other browser specs weren't run here.

**Checks changed**
- `ci-select.test.ts`, the Auto chess area's specs: three → four (`e2e/autochess-online.spec.ts` added).

**Checks removed:** none.

**Cost:** about $1 for 1,000 games, from the rows and messages counted in one simulated 7-round game.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrnmF6AK6nqM9BoaP7
