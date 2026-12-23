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

**Sizes:** looked at in every key size and 1536 x 730, light and dark. Only `bracket` isn't right yet: the "Through!" card covers the
clocks on phones and the upright tablet, and at 900 x 700 your next match is cut at the foot of the window.

**Before this merges:** the "Through!" fix from main (`claude/squads-after-relay`), then the `bracket` pictures and the phone video again;
the kit; the translations.

**Lane:** targeted.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRv3SsFCddJCML6xUGF
