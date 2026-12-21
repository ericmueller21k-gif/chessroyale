# Brief: Santa's fight only at the end of the maze (Dec 21)

Full lane (`full-e2e`, an independent review after): it guards a prize. Branch `claude/santa-run-token` from main. Read rules-common.md, wave-dec21.md (rules 4 to 8),
docs/areas/dungeon-tokens.md, santa-match.md ("Open"), packages/server/src/dungeon.ts.

Today anyone signed in can skip the maze and fight Santa for his crate. Before the Holiday Dungeon opens to players, his fight must need a run that got there.
- The server gives the right to one Santa fight when the saved run says he was reached: this account's, current, used once, with what was really beaten on the way.
  The maze's map lives in the app, so say plainly what a cheater could still fake and what it would cost him.
- An honest player is never locked out: a save still on its way, offline, two devices, a reload mid-fight, a run saved before this change, a lost answer. When in doubt
  he fights, and the prize waits for proof.
- The admin's test path and Santa in Boss Battle stay as they are.
Tests for each, failing first. dungeon-easier edits the maze and its lives at the same time: stay in the server and Santa's match where you can.
PR body to notes/pr-body-santa-run-token.md. About 2 hours.
