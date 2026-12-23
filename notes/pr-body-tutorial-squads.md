# The Squads tutorial: a scripted tournament on the real screens (admins only)

Part 4 of the tutorials. Admins open it at `/?tutorial=squads` (a step: `&at=<step id>`). Players see nothing until `TUTORIAL.live`.

**What it plays (31 steps):** your squad, the three votes, a Relay match with two of your moves and the mate, the bracket, a Pairs
pick with its coin, a same-move token, the final's vote, and the bracket won. The lines are in `tutorial/squads/words/en.json`.

**How:** a stand-in lobby on the device runs the real Squads rules with scripted picks and answers the app's own client in the real
protocol, so the real screens draw it. No server, engine, XP, coins, rank or history.

**Outside the tutorial's folder (no change for players):**
- `data-tut` marks on the Squads and vote screens.
- `Board` takes an optional `tut` name for its own box.
- `SquadsClient`'s `send` and `onMessage` are `protected`, were `private`.

**Changed checks:** none. New: `tutorial-squads.test.ts` (9), `e2e/tutorial-squads.spec.ts` (the whole part, and skipping it).

**Left out:** Mercenary (players see "Coming soon"), sudden death, Armageddon, move replay and the results page.

**Before this merges:** the kit's held clock, values in the beam's line and piece-then-square moves; the "Through!" card fix from
main; the translations; the final stills.

**Lane:** targeted.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRv3SsFCddJCML6xUGF
