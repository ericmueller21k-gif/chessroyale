# The Dice Block (Dec 6)

Eric, Dec 6: a 3D-looking item block, bought in the seal's shop, that hovers over the board's middle with a shadow, spins and stops on
one of six faces: a pawn, a knight, a bishop, a rook, a queen (rare), or a boss move "a third of the rolls", mostly the helpful ones, with
"a small chance it's a strong one or an ultimate". "I'll let you kind of make the decisions for it." Brief: `notes/briefs/dice-block.md` and
`notes/briefs/dice-block-build.md` on claude/director-notes (the director's calls 1 to 9 and the tiers); mockup: `docs/ideas/dice-block.md`
and `mockups/dice-block/` on claude/dice-block-mockup (its motion is the spec; Eric's answers of Dec 6 at its end). How it works now:
[battle-tower.md](../areas/battle-tower.md), "The Dice Block". Every number is `TOWER_SHOP.dice` in settings.ts.

## What was built

- **The item:** `dice-block` in `TOWER_SHOP.items`, 30 tickets, after floor 3 (the director's placeholders until the tower shop v2).
- **Rolled from the God King's menu** (call 2): his commands, a gold line, "Your items", then **Roll** ("Dice Block. Doesn't use your
  turn."). Greyed with why: "Used on this floor.", "Not while you're in check.", "Wait for your turn." With a Dice Block in hand his menu
  opens with no charges left too, Play move and Strike greyed "No charges left."
- **The roll** (core `tower-dice.ts` `diceDraw`): from the floor's dice seed and your moves made, over the faces and moves that can land
  now. Your turn as dealt is set aside, the roll lands as the runner's own step as your turn begins again (chess `tower-dice.ts`), and the
  turn is dealt afresh with its full clock: the roll doesn't use your move.
- **On screen** (app `components/DiceBlock.tsx`, `dice.css`): the cube pops in and bobs while the engine picks its square or target, then
  tumbles and lands (two turns one way and three the other, slowing, a tick a quarter turn), its face lighting with a gold burst and a
  ribbon ("Pawn!", "Boss move!"). A piece falls onto its square with the item landing's drop and thump. A boss move opens the reel (the
  Carrot Patch's, every move in the pool on a card: its boss's face and name, the ultimates gold, the strong one blue, the decent one
  green), stops on the move drawn, says what it does, then the move shows on the board. The boss says one of the shared reaction lines.
- **The seal's hint** (Eric, Dec 6): after the first Dice Block bought in a run he says "Tap your king in a match to use it." Once a run
  (`tower_shop.hinted_run`, the server's).

## Calls made (Eric can override any)

1. **The roll is a step as the turn begins again, never a change mid-turn.** Every power that changes the board does it before the crowd's
   turn is dealt (the judge, the bots' plan and the engines' searches start from the dealt position). So Roll sets the dealt turn aside
   (solo: its clock, the bots' progress, the hints; a party floor's room: the round, nobody's pick standing) and begins the turn again: the
   roll lands as the runner's step (the piece items' path: solo on this device's engines, a party's room asking its host), then the turn
   is dealt with its full clock. That is "doesn't use your move". A party floor: a member's roll resets the whole party's turn (it's the
   party's turn, and the board is about to change for everyone).
2. **Decided by the server's seed** (call 8). A floor's start gives each Dice Block a dice seed from the run's own seed (the server's,
   never sent alone) and the floor's id (a party's: the floor and the holder). The draw is a pure function of the seed, the turn and what
   can land, so a reload rolls the same, and a device can't choose its roll. A solo roll's use (`POST /api/tower/item/use`) carries what was
   drawn and what could land; the server draws it again and logs a roll that doesn't match (the item is used either way: a solo floor is the
   device's word, as its result is). A party's room draws it itself. Fair play counts the roll's turn, and every turn a hold shields one of
   his pieces, as a power turn (`diceTurn`).
3. **Once a floor, and a rolled Dice Block is never given back.** A free leave (before your 2nd move) gives a piece item back to land again
   on the replay, but a rolled Dice Block has been seen: given back, a free leave and a new floor (a new fight, a new seed) would roll it
   again. One never rolled stays carried.
4. **Where pieces land** (call 5): a pawn on your ranks 2 to 4, a knight, bishop, rook or queen on your half (ranks 1 to 4), empty, no
   boss's mark, and every piece item guard: the engine reads the position (no ninth pawn, no third knight or bishop while you have all 8
   pawns), you're not in check and have a move, the game goes on, the piece doesn't hang, no more of your material hangs, and no mate in one
   that wasn't there. The engine aims for the piece items' window (1 to 2 pawns, nearest 1.5): a pawn lands in or near it, a whole piece
   reads far above it, so it takes the square worth least. Eric's answer 1 holds: with all 8 pawns only the boss face can land.
5. **The pool built now: nine moves on two shared mechanisms**, so each is the boss's power as it already works, cast with the sides
   swapped (call 7's "every boss power that can be cast for the player", built in the order that costs least):
   - **Holds** (the board layer's held marks, binding the bosses): Freeze (Ginger: one of his 3 most valuable pieces, his next 2 moves),
     Moonbeam (Moo & Moon: one piece, his next move), Rapid Fire (Chandy: his 3 most valuable pieces that can move, dizzy for his next
     move), Super Freeze (Ginger: every piece of his in a 3 x 3 block holding two or more, his next move), and the ultimate Moonbeam Flurry
     (Moo & Moon: his 5 most valuable, his next move). Eric's answer 2: as each boss's own power lasts, no longer. Only pieces that would
     have a move on his turn, never his king. The engine picks the target: the piece his best move (as if it were his turn) would move.
   - **The held pieces' rule, mirrored** (Eric, Dec 4: "you can't just freeze your queen and then take it for free"): while a hold lasts,
     a held piece of his that isn't a pawn can't be taken by your moves (a shield on the board layer, binding you). Without it a Freeze on
     his queen was a queen: attack it, he can't move it, take it. Held pawns can be taken, as the boss's own rule lets him take yours.
   - **Board edits** (a base on the board, as the piece items land): Tusks (Alfil, Strong: two of your pawns fuse into a bishop on either
     square), the ultimate Gnaw (Timber: one of his pawns eaten; never one whose going opens a line onto his king, which the engine refuses
     anyway), Leapfrog (Chub & Chirp, Decent: a pawn of yours nose to nose with his hops to the empty square beyond, never onto the last
     rank), Lasso Drag (Wrangler, Weak: one of his pieces, not his king or a pawn, dragged one square). Each passes the piece guards above;
     the engine aims for its band (`band`: the drag 0.1 to 0.9, Leapfrog 0.75 to 1.5, Tusks 1.5 to 3, Gnaw 0.75 to 2) and its middle.
6. **Later (each its own small build, in this order):** the Sparkler (Grex's torch under one of his pieces, Eric's own example: a fire
   mark and a burn step after his 3rd move), Toy Tower, Pie, Scatter Shot and Beam (square walls: their looks), Saw Cuts (edges),
   Shields, Big Bounce and Hoops (ultimates), the Train and Frostfire (burns the judge must count), the Blizzard and the Mammoth Slam
   (pieces off and back over turns). Each tier already has a move, so the odds hold with fewer moves; adding one is a settings entry, its
   candidates, and its look.
7. **Tiers from the measured gains** (the mockup's 12 level positions, 20,000 nodes, the piece items' measure; its table below): Weak under
   0.75 pawns, Decent 0.75 to 1.5, Strong over 1.5, Ultimate a boss's ultimate whatever it measures. Odds `TOWER_SHOP.dice.tiers` 55 / 30 /
   12 / 3, every move in a tier equally likely, a tier with no move that can land left out and the rest re-weighted (as the faces are).
   Decent has only Leapfrog now, which lands in about half of positions; when it can't, its 30% goes to the others.
8. **The boss face's picture:** one boss's face for a holder's Dice Block on a floor, the same on every screen (call 9, cosmetic).
9. **The reaction lines** are the tower shop v2 design's drafts, used as drafted (`components/dice-lines.ts`; the category the effect
   names, one use in 4 "unfair!" or a shrug instead). Eric reads them with the v2 build; changing one is a line in that file.
10. **The dock says each result in 25 characters or fewer** ("His queen is frozen.", "A bishop for two pawns.") so it's whole on the
    smallest phone; the reel's line under the cards says it in full ("His queen is frozen for his next two moves.").
11. **The cube shows from the tap:** it pops in as Roll is tapped and bobs while the engine picks (often under a second); the tumble,
    the landing and the result are the moment's own, timed from the moment's start, so a screen that comes in during it picks it up there.

## The odds (everything can land)

| Face | Chance |
| --- | --- |
| Pawn | 45% |
| Boss move | 33% |
| Knight, Bishop | 7% each |
| Rook | 5% |
| Queen | 3% |

| Boss move | Boss | Tier | Of a boss-move roll | Of all rolls |
| --- | --- | --- | --- | --- |
| Freeze, Moonbeam, Rapid Fire, Super Freeze, Lasso Drag | Ginger, Moo & Moon, Chandy, Ginger, Wrangler | Weak | 11% each | 3.6% each |
| Leapfrog | Chub & Chirp | Decent | 30% | 9.9% |
| Tusks | Alfil | Strong | 12% | 4.0% |
| Moonbeam Flurry, Gnaw | Moo & Moon, Timber | Ultimate | 1.5% each | 0.5% each |

## The measured gains (the mockup's, `mockups/dice-block/gains.json`; median and mean in pawns over 12 level positions)

| Move | Median | Mean | Tier | Here |
| --- | --- | --- | --- | --- |
| Freeze | 0.04 | 0.21 | Weak | built |
| Super Freeze | 0.00 | 0.08 | Weak | built |
| Moonbeam | 0.00 | 0.06 | Weak | built |
| Rapid Fire | 0.00 | 0.39 | Weak | built |
| Lasso Drag | 0.50 | 0.39 | Weak | built |
| Leapfrog | 1.39 | 2.47 | Decent (6 of 12 landed) | built |
| Tusks | 4.88 | 3.87 | Strong | built |
| Moonbeam Flurry | 0.00 | 0.07 | Ultimate | built |
| Gnaw | 1.27 | 0.93 | Ultimate | built |
| Pie | 0.00 | 0.09 | Weak | later |
| Toy Tower | 0.04 | 0.25 | Weak | later |
| Saw Cuts | 0.12 | 0.21 | Weak | later |
| Scatter Shot | 0.06 | 1.23 | Weak, swingy | later |
| Beam | 0.10 | 0.69 | Weak, swingy | later |
| Shields | 0.00 | 0.66 | Weak | later |
| The Train | 0.71 | 2.22 | Weak, swingy | later |
| Frostfire | 0.53 | 1.84 | Weak, swingy | later |
| Sparkler | 1.00 | 1.22 | Decent | later (first) |
| Blizzard | 0.48 | 1.10 | Ultimate | later |
| Mammoth Slam | 0.16 | 0.24 | Ultimate | later |
| Big Bounce | 0.95 | 0.72 | Ultimate | later |
| Hoops | 0.06 | 1.85 | Ultimate, swingy | later |

The mockup measured the holds with your engine move not aiming at the held piece; with the mirrored rule above a hold can't be turned into
his piece won, so the Weak tier stays honest.

## Checks

Core `tower-dice.test.ts` (the faces and tiers over 40,000 seeds, never a face or move that can't land, the same roll for a seed and turn,
the test switch); chess `tower-dice.test.ts` (every face's and edit's candidates checked with chess.js over 120 seeded positions; the holds
only his movable pieces; each face and move rolled and landed through the runner with the boss kit's checks on every position after; once a
floor, never in check; the host's answer checked and the fallback; the holds binding his moves and shielding his held pieces through the
runner); server `tower-dice.test.ts` (the seed into the floor, the roll's check, no give-back on a free leave, the seal's hint once a run,
a party member's roll through the room: set aside, landed, dealt again, used once); `e2e/battle-tower.spec.ts` ("the Dice Block": a pawn
and a Freeze rolled from the menu, the drop, the reel, his frozen piece holding through his move, used on the server, Roll greyed after;
`@perf`: the roll on a slowed phone, p95 16.8 ms, 2 to 3% of frames over 20 ms; the longest, 200 ms, is the roll's pure work at the tap
at 4x slowdown, about 50 ms on a real phone).
