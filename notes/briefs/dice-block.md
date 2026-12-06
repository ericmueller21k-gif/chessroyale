# The Dice Block (Eric, Dec 6; the name may change)

Eric's words (Dec 6, from his chat message; cleaned up):
- "A 3D-looking block, almost like your typical Mario Kart style item block, that rolls and shuffles, with different things on its sides.
  You buy it from the shop."
- "It hovers a bit over the center of the board, with a little shadow below it. It spins for a few seconds, then randomly stops."
- The faces: a pawn dropped in a balanced spot, a bishop, a knight, a queen at maybe 5%, and a blocker it drops on the board. "We'll just
  make this one always the same 6 things."
- He wants a third of the rolls to be a random boss move you get to use, mostly ones that help the player: "you freeze one of the boss's
  pieces, you put a torch under it". There's a small chance it's a strong one or an ultimate.
- Not every ult. Leave out the Stranger's ult and board-sawing in half. Use "strong ults that give you a little advantage".
- The boss-move face shows a different boss's face on each dice block. "It doesn't have any meaning though. It's just so it adds variety."
- When the dice lands on the boss-move face, "reuse the rabbit or the grasshopper ... the current shuffle thing for when it wins the
  carrot race ... like a little slot sort of spin" in the middle of the screen. It shows a handful of boss moves and spins, "and there's
  always like an ultimate on there that has a low chance".
- "I'll let you kind of make the decisions for it."

## The director's calls (Dec 6)

These go into `docs/decisions/` with the build. Each can be changed in settings.
1. **An item in the seal's shop.** It works like the piece items: you carry it into a floor and it's used once.
   - Price 30 tickets, unlocks after floor 3. These are placeholders until the tower shop v2 design sets prices and rarity.
2. **You play it from the God King's menu** (Eric, Dec 6: "everything comes from the menu item, which is like when you tap on the king").
   - In the Battle Tower, a tap on the God King opens his whole menu: his usual commands first, then your items below them, if you have
     any.
   - The Dice Block's row there has **Roll**. On your turn it's live; otherwise it's greyed with the reason (nothing hidden). The roll
     doesn't use your move.
   - Not while you're in check.
   - Once a floor.
   - The mockup shows this menu on a phone and a computer: the God King's commands, then a line, then "Your items".
3. **The six faces and their odds.** Each face shows once on the cube. These are `TOWER_SHOP.dice` in settings.ts:
   - Pawn 45%
   - Boss move 33% (Eric: "a third of the time")
   - Knight 7%
   - Bishop 7%
   - Rook 5% (Eric, Dec 6: the Block face replaced by a rook)
   - Queen 3% (Eric hesitated over the queen, so it's rare and easy to set to 0)
4. **Faces that can't land right now** are shown greyed on the cube and are left out of the draw. Examples:
   - A pawn while you have all 8 pawns.
   - A third bishop or knight, which promotions couldn't make.
   - No safe square for the piece.

   The draw re-weights over the faces left.
5. **Every square and target is the engine's choice.** Eric's rule is that the player never places anything.
   - Pieces use the piece items' code (chess `tower-items.ts`: its candidates and checks).
   - The pawn aims for the +1 to +2 window.
   - A knight, bishop, rook or queen is the lucky roll, and the engine takes the square worth least.
6. **No Block face** (Eric, Dec 6: "instead of the block at 5% ... replace that with a rook at 5%"). The rook lands like the other
   pieces: the engine picks the square worth least.
7. **The boss move** reuses the Carrot Patch's spin (app `carrot-race.ts`) in the middle of the screen.
   - The reel shows 5 or 6 boss moves, always with one ult.
   - The ult hits about 10% of boss-move rolls (`TOWER_SHOP.dice.ultShare`), so about 3% of all rolls.
   - The pool is helpful powers cast for you against the bosses. The engine picks the targets.
   - Candidates to check in the mockup:
     - Freeze one of his pieces.
     - A Moonbeam stun on one of his pieces.
     - Fire or a torch under one of his pieces.
     - Big Boy's block.
     - Wrangler's drag of one of his pieces by a square.
   - Ult candidates: Blizzard, Mammoth Slam (his pieces in the air for 3 turns), a flurry of beams.
   - Never: Board Saw, the Stranger's or the Hidden Boss's ult, anything that changes the clock, and anything that changes the whole
     board.
8. **The roll is decided on the server** from the floor's seed: solo through the result's check, as the piece items do, and on a party
   floor by the room. A device never decides it. It's PvE, so fair play counts the roll's turn as a power turn (`powerTurn`).
9. **The boss-move face's picture** is a random boss's face on each block, drawn from the bosses' portraits. It's cosmetic only.

## Step 1: mockup (high, Opus; it waits for the Opus slot)
- The cube is drawn in code: CSS 3D transforms on six pixel-art faces, the shop's charcoal and gold, a ? on the sides while it tumbles.
- It hovers over the board's center with a soft shadow, bobs, tumbles for about 2.5 s with ticks, slows, lands on a face, and the face
  lights.
- Then each kind of result, starting from the menu's Roll tap:
  - a pawn or a rook dropping onto its square;
  - the boss move handing over to the carrot-race reel in the middle of the screen.
- GIFs at phone size and laptop size, plus a key-size sheet at the moment the face lands.
- Before building anything, check every boss power against "cast for the player" and propose the pool as a table:
  - the power and its boss;
  - what it does for you;
  - whether the current code can cast it for the crowd side, and roughly what that costs;
  - its rough gain;
  - whether it goes in or out, and why.
- Frame budget: the cube must not drop frames on a phone (CSS transforms only, no canvas loop). Show the perf numbers.

## Step 2: build (xhigh, full lane: a stored item, board changes, the server)
This comes after Eric picks from the mockup. It's a full-lane build: the `full-e2e` label, then an independent review.

## Eric, Dec 6: hints and reaction lines
These are shared with the whole tower shop (notes/briefs/tower-shop-v2-design.md, its last section):
- The seal's "tap your king" line, once a run, after your first buy.
- The bosses' shared reaction lines when you use something. Each Dice Block result (a piece, a freeze, fire, an ult) triggers the
  matching category.

The mockup shows one reaction bubble after a roll.

## Eric, Dec 6: the boss move's odds come in tiers (replaces call 7's "about 10% ult")
Eric: "most of the time it gives you one of the lower strength ones, but then sometimes you might get the pawn fuse, sometimes you might
get an ultimate ... like a 50, 25, 12.5 type of thing ... I don't actually know how we measure the strength of some of their moves ...
I'm sure it's fine, whatever you come up with."

**The director's call:**
- **The reel shows every move in the pool** in a fast shuffle (the Carrot Patch's spin, sped up), then stops on the one drawn.
- **The pool can hold every boss power that can be cast for the player.** Alfil's Tusks (two of your pawns fuse into a bishop) is one
  of the strong ones.
  - Still never: the Board Saw, the Stranger's ult, the Hidden Boss's ult, anything about the clock, and anything that changes the whole
    board.
- **Each move's tier comes from the engine, not from guesses.** The mockup helper measures every candidate's gain in pawns over about
  a dozen near-level positions: 20,000 nodes, your expected score before against after, `bouncePawnLogit`, as Alfil's Slam and the
  piece items measure. Each move is then placed in a tier:

  | Tier | Gain | Chance of a boss-move roll | Chance of all rolls |
  | --- | --- | --- | --- |
  | Weak | under 0.75 pawns | 55% | about 18% |
  | Decent | 0.75 to 1.5 | 30% | about 10% |
  | Strong (Tusks and the like) | over 1.5 | 12% | about 4% |
  | Ultimate (a boss's ult, whatever it measures) | | 3% | about 1% |

- Within a tier, every move is equally likely.
- The tiers and their odds are settings (`TOWER_SHOP.dice.tiers`). The table of measured gains goes in the decision note, so moves can
  be re-tiered later from numbers.
- **The mockup's pool table** gives each move: its boss, what it does for you, whether the code can cast it for the player, its
  measured gain, its tier, and in or out with why.
