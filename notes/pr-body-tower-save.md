**The champion saves you in the Battle Tower again, once a floor.** Eric, Dec 23: "We need to turn back on the God King saving in Battle Tower … Like once per game, he still does his save." This replaces his Nov 19 "no save in tower".

**What players see**
- On every tower floor (one, two or three bosses, alone or in a party), any champion takes back one disastrous move, by Boss Battle's rules.
- He gets up again, so his charges and your items keep working for the rest of the floor (Eric, Dec 7: "he dies and then he can't use any of his moves"). Nothing turns into power-ups there, because he keeps his charges.
- He sits out while a Freeze, a Roadblock or a Dice Block's hold is on the board, as he does for a boss's power.
- New words: "The God King is back up" ("He is back up" on a phone) and "Pick again" ("The crowd picks again" in a party). He says one of the lines he already has for getting up, except on a phone in a party, where it would cover the Players list.
- Boss Battle is unchanged. The shop's Second Stand stays off.

**Still true, not changed:** the Handbook ("once a battle, he takes back a disastrous move") and the tutorial's words.

**Changed checks (old → new)**
- `several-bosses.test.ts`: "no Last Stand on a tower floor, the test switch's included" (undefined) → it comes on a floor of several too (defined).
- `e2e/battle-tower.spec.ts`: "no Last Stand on a floor; a free leave…" (no save, `lastStand` null) → the save comes once, he gets up, his 3 charges stay and his menu still works; the rest of the test is the same.
- New: solo floors of one, two and three bosses and the items' holds (`last-stand.test.ts`), a party's floor (`lobby.test.ts`). No guard test of `docs/rules/eric.md` changed.

**Worth knowing:** by the same rule as Boss Battle, he sits out while a boss's power has changed the board. In simulated battles from move 6 on he was ready on about 29% of turns on floors of two bosses and 22% on floors of three.

**Lane:** full (it adds an optional field to the protocol): the `full-e2e` label and a second helper's read before merging.
**Pictures:** branch `stills/tower-save`, every key size.
**Left out:** pictures of a party on a floor of two or three bosses (a party was looked at with one). At 900×700 the item icons cover "Floor 2" in the header; that is there without a save too, so it is not touched here.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvSHoGo7nhdAWUgQQY
