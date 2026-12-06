## The Dice Block (Eric, Dec 6): rolled from the God King's menu for a piece or a boss's power

**Lane: full** (a stored item bought, held and used; board changes the server must agree on; the client-server protocol gains a message; a
new column; odds). Add the `full-e2e` label; an independent review after. Branch `claude/dice-block`, from main at `f3d4489d`. Brief:
`notes/briefs/dice-block-build.md` and `notes/briefs/dice-block.md` on `claude/director-notes`; the mockup's motion is the spec
(`claude/dice-block-mockup`). Decision note: `docs/decisions/2026-12-06-dice-block.md` (every call, the odds, the measured gains table for
re-tiering). Area pages: `battle-tower.md` ("The Dice Block"), `god-king.md` (the menu's items).

- **Core** (`tower-dice.ts`, `settings.ts` `TOWER_SHOP.dice` and `items["dice-block"]`): the item (30 tickets, after floor 3); the six
  faces' weights (pawn 45, boss move 33, knight and bishop 7, rook 5, queen 3); the boss move's tiers (55 / 30 / 12 / 3) and its nine moves;
  `diceDraw`, the pure roll from the floor's dice seed and your moves made over what can land, a face or move that can't land never drawn
  and the rest re-weighted. `MatchState.towerItems[i].roll` keeps it.
- **Chess** (`tower-dice.ts`, the runner): where each face and move can land (pure, the same on the server, a party's host and solo); the
  roll landing as the runner's own step as your turn begins again, after the piece items' (the engine's pick in the piece items' window, or
  each edit's band; a hold's target is the piece his best move needs); the holds on the board layer (his pieces held for his moves; a held
  piece of his that isn't a pawn can't be taken by your moves while it lasts, the held pieces' rule mirrored), merged into the runner's
  `bossAllowed` and `crowdAllowed`; fair play's power turn on the roll's turn and a hold's turns; `answerDice` for the host.
- **Server:** a carried Dice Block gets its dice seed as the floor begins (the run's seed and the floor's id; a party's from the floor and
  the holder); a solo roll's use carries what it drew and the server draws it again (a mismatch is logged); a free leave never gives a
  rolled one back; a party member's `dice` message sets the room's turn aside, lands the roll through the host and deals the turn again
  (`LobbyCore.rollDice`; the use goes out through `takeItemUses`); the seal's hint once a run (`tower_shop.hinted_run`, a new column).
- **App:** the God King's menu with "Your items" and Roll (greyed with why; it opens with no charges left when you hold one), the roll in
  solo and online, the cube (CSS 3D on transforms and opacity only), its two moments (the piece's drop; the reel, the Carrot Patch's, then
  the move on the board), his held pieces' look, the dock's words, the bosses' shared reaction lines (the v2 design's drafts), the top
  line's chip, the shop's icon, the seal's hint, the Handbook's line, the `?dice=` test switch.

**What players see:**
- A new item in the seal's shop, the Dice Block (30 tickets, after floor 3): "Roll it once a floor from the God King's menu for a piece or
  a boss's power." After the first one bought in a climb the seal says "Tap your king in a match to use it."
- On a floor, the top line says "Dice Block · Roll from the God King", lit "Rolled" once rolled.
- Tapping the God King: his commands, a gold line, "Your items", then Roll ("Dice Block. Doesn't use your turn."). Greyed with why when it
  can't: "Used on this floor.", "Not while you're in check." With a Dice Block his menu opens even with no charges left (his commands
  greyed "No charges left.").
- Roll: a charcoal-and-gold cube pops up over the board's middle with a shadow, tumbles and lands on a face ("Pawn!", "Boss move!"). A
  piece drops onto its square. A boss move spins a reel of every move in the pool and stops on one ("His queen is frozen for his next two
  moves."), then it happens on the board: his piece iced, moonlit or dizzy, or the board changes (two of your pawns fuse into a bishop, his
  pawn eaten, his piece dragged a square, your pawn hops his). The boss reacts in his bubble ("Thaw out, you useless knight!", "Another
  bishop?", "Unfair!"). Your turn then starts again with its full clock.
- Stills and GIFs: `notes/assets/dice-block/` on `claude/director-notes` (the phone's pawn and Freeze rolls, the laptop's Tusks and pawn
  rolls, the key-size sheets of the menu, the landing, the reel and the frozen piece after).

**Checks added (none changed but these, old → new):**
- New: core `tower-dice.test.ts` (9), chess `tower-dice.test.ts` (10), server `tower-dice.test.ts` (5); `e2e/battle-tower.spec.ts` "the Dice
  Block" (a pawn and a Freeze from the menu, phone) and its `@perf` roll on a slowed phone (p95 16.8 ms, 2 to 3% of frames over 20 ms; the
  longest, the roll's pure work at the tap at 4x slowdown, 283 ms before its guard was made quicker, 200 ms after).
- `core/test/tower-shop.test.ts` "in this build the three piece items are for sale…" → the three piece items and the Dice Block are for sale.
- `server/test/tower-shop.test.ts` "in this build the three piece items can be bought…" → the same with the Dice Block (it was seeded, so
  it failed only when the Dice Block was on that account's counter).
- `server/test/account-data.test.ts` pins `tower_shop`'s columns: `user_id roll at` → `user_id roll at hinted_run`.
- `chess/test/boss-kit-lib.ts`: a `crowdTurn` hook on a kit battle (the crowd's own doing as its turn begins: the Dice Block's roll). No
  check of the kit changed.
- `e2e/areas.json`: the Dice Block's files in the tower's area, the cube and menu row in the boss dock's too.
- No guard test of `docs/rules/eric.md` was edited. Ran locally: the 30 unit test files the impact map names (474 tests, all pass after
  the shop test above), `several-bosses.test.ts` (49), the typecheck, the two Dice Block e2e tests and every key size by eye.

**For Eric:**
- **The pool is nine moves now** (Freeze, Moonbeam, Rapid Fire, Super Freeze, Lasso Drag, Leapfrog, Tusks, Moonbeam Flurry, Gnaw), every
  tier covered; the Sparkler ("a torch under it", your own example) comes first in the next round, then the walls and the rest (the
  decision note's list). Each later move is a settings entry, its candidates and its look.
- **The reaction lines** are the v2 design's drafts as they stand; you read them with the v2 build.
- **On your iPhone:** whether the cube's tumble and the reel look smooth (the frame numbers are headless).
- Prices and unlock floor (30 tickets, after floor 3) are the director's placeholders until the tower shop v2.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtCcUPthQ8uQvhD1cN
