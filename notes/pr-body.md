## H1: "the game ended a move early", fixed at its cause

**Cause.** None of the five flakes (boss-powers:379, recluse:116, zebra:89; pig:260, xp:568) stopped early or ran out a clock. In each one,
the boss really won over the board while the test still needed the game: Boingo mated after 7 moves, Don Dough mated the knight
shuffle, Ginger mated through his Blizzard, and on Dec 4 pig's failed try showed "Defeat, Wrangler wins" right after his reply to the
forced duel (its error-context snapshot). Each earlier fix guarded only its own spec's way of losing (pickMove's mate-in-one guard,
`?ult=0`), so the next way showed up in another spec.

**Fix (one switch, set by the harness).**
- `?spare` (`settings.bossSpareTest`): in a solo boss battle the boss never plays a move that ends the game (mate, stalemate or a
  draw on the board) while he has another. The runner's `spared` narrows his allowed moves only when one of them would end the game.
  Otherwise his search and brain run exactly as before.
- `e2e/helpers.ts` `bossesSpare`: every test context starts with it on (an init script, like `quietEvents`). `?spare=0` turns it off.
  It is read only where test switches are allowed, and Eric's own playtests never have it unless he asks.
- Tests end a battle themselves (resign, `?mate=1`, `endBattle`); none relied on the boss mating them on his own (checked every
  "Defeat" in e2e).
- pig.spec's showdown picks a duel whose engine-best reply doesn't end the game, because that reply is the one the switch replaces.

**Player-visible changes:** none (a test switch).

**Specs run (locally, phone, under the e2e lock):** the five tests, plus a throwaway check that the switch is on by default and off
with `?spare=0` (not committed). All 7 passed (2.8 min; a newer local Chromium, 158). Unit: `king-attack.test.ts`, new "the spare test switch": with a mate in one on
the board, off he mates, on he plays another move and the game goes on. That is the before and after. The flake itself (once in
about 80 main runs) wasn't reproduced locally.

**Changed checks (old → new):**
- pig.spec showdown: the duel was the first whose best reply takes back, else the first → the same among duels whose best reply goes
  on, else as before.
- Added: king-attack.test.ts, the spare switch (on/off). No check removed; no guard test of docs/rules/eric.md touched.

Lane: targeted (a test switch in the runner and app, the e2e harness). Decision: `docs/decisions/2026-12-07-boss-spares-tests.md`.
