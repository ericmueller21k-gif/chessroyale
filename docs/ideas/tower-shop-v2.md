# Tower shop v2: a rotating shop of 20 items (design, Dec 6)

The brief is notes/briefs/tower-shop-v2-design.md on `claude/director-notes`, built on what steps 1 and 2 shipped
([battle-tower.md](../areas/battle-tower.md), "Tickets and the seal's shop" and "The piece items"). This page has no code. The numbers
come from two scripts in `mockups/tower-shop-v2/`, and their output is checked in beside them:

- `best-move-gap.mjs` measures best-move tickets on the fair-play bank's real positions (`best-move-gap.out.md`).
- `economy-sim.mjs` simulates climbs with the weights, prices and strengths below (`economy-sim.out.md`).

The mockups are in `mockups/tower-shop-v2/stills/`, and their README says what each one shows. Every number below is a first guess, a
setting Eric tunes from play.

## Eric's asks, and where each is answered

| Eric, Dec 6 | Here |
| --- | --- |
| About 20 items, with different strengths, costs and odds, rotating, and it scales | [The items](#the-items), [The shop's rules](#the-shops-rules) |
| One item for every piece: the pawn often, the rook less, the queen rarely, and the queen pricey | Extra Pawn, Pawn Pair, Reinforcement Bishop, Comeback Knight, Reserve Rook, Queen's Return |
| Cleanse is a staple that usually comes up | The heaviest weight (16) and cheap (6) |
| One free refresh every visit, so you can buy, refresh and see 3 new | [The refresh](#the-free-refresh) |
| Hold up to 3 items, engine lines at most 1 | [Holding](#holding-and-using) |
| Engine lines through the God King, not counted by fair play, at most 3 such moves a game whatever is sent | [Crystal Ball and fair play](#crystal-ball-engine-lines-and-fair-play) |
| Tapping the God King opens his whole menu, which grows | [The God King's menu](#the-god-kings-menu) |
| About 5 tickets a win, a little more deeper, and up to 3 more for best moves | [Tickets](#tickets) |
| A few more God King moves | [New God King commands](#new-god-king-commands-for-eric-to-pick-from) |
| The seal's "tap your king" hint once a run, and the bosses' reaction lines | [The seal's hint](#the-seals-hint-once-a-run), [Reaction lines](#the-bosses-reaction-lines-drafts-for-eric) |

## The items

Strength is in pawns of advantage when the item is used or lands. The three measured ones come from step 2's decision note: the Extra
Pawn gains 0.55 to 2.09 pawns, and a bishop or knight 6.4 to 7.9 from a level position, which is why they wait until you're 2 pawns down.
The rest are estimates. "Floors" is the measured effect in the sim: how many more floors a typical climber (about 1500) wins in a climb
when it carries that item into every floor, against none (12.2). Weight is how often the item shows: a slot draws by weight from the items
you've unlocked. Unlock is your best floor, as today. Use says how the item works:

- **start**: it acts as the floor begins.
- **lands**: it acts by itself once its rule holds. It shows in the God King's menu with what it waits for.
- **king**: you use it from the God King's menu, on your turn, and it doesn't use your move.

Every item is used at most once a floor.

| # | Item | What it does (the card's line) | Strength | Floors | Price | Tier, weight | Unlock | Limit | Use | Built on |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Extra Time | You get 30 more seconds on one move. | 0.2 | +0.1 | 4 | common, 10 | 0 | | king | The 50 v 50's Extra time (CROWD_MIDGAME) |
| 2 | Spyglass | The bosses' cards show when their next powers come. | 0.3 | +0.3 | 4 | common, 10 | 0 | | start | The powers' timings, already drawn from the seed |
| 3 | **Cleanse** | Clears the board of the bosses' effects. | 0.7 | +0.4 | 6 | common, **16** | 0 | | king | v1's Cleanse: each boss kit says what it clears |
| 4 | Hush | The bosses' next power doesn't come. | 0.5 | +0.3 | 6 | common, 10 | 0 | | king | Skips one passive's turn (no board change) |
| 5 | **Extra Pawn** | A pawn joins your third rank once you've lost a pawn. | 0.55 to 2.09 (measured) | +0.5 | 8 | common, 14 | 0 | | lands | Built (step 2) |
| 6 | Slow Start | The bosses' first power and ultimate come 5 turns later. | 0.6 | +0.4 | 8 | common, 10 | 0 | | start | v1's Slow Start: the first passive turn and the meter's start |
| 7 | Extra Strike | The God King gets one more Strike this floor. | 0.6 | +0.3 | 8 | common, 10 | 0 | | king | His Strike (`callStrike`) without a charge |
| 8 | Roadblock | Blocks the square the bosses most want to move to, for one move. | 0.6 | +0.4 | 8 | uncommon, 8 | 3 | | king | The held pieces' move filter (`heldSafe`), by square |
| 9 | Freeze | The piece the bosses most want to move is frozen for 2 of their turns. | 0.8 | +0.4 | 10 | uncommon, 8 | 3 | | king | The same filter, by piece; Ginger's ice drawn on his piece |
| 10 | Lullaby | The bosses' ultimate meters go back to empty. | 0.8 | +0.5 | 10 | uncommon, 8 | 5 | | king | The meters' state only |
| 11 | Sleepy Bosses | The bosses play their first 10 moves a little worse. | 0.8 | +0.6 | 10 | uncommon, 8 | 5 | | start | The careless draw (Maia floors), UCI_Elo 200 lower (Stockfish floors) |
| 12 | **Pawn Pair** | A pawn joins your third rank each time you lose one, twice. | 1.8 | +1.1 | 14 | uncommon, 6 | 5 | | lands | The Extra Pawn's step, twice |
| 13 | Second Stand | The God King's Last Stand can save you twice this floor. | 1.5 | +0.6 | 15 | uncommon, 5 | 8 | | lands | The Last Stand (`lastStandFor`), a second time |
| 14 | **Reinforcement Bishop** | A bishop joins your back rank when you're 2 pawns down after move 10. | 3 | +1.1 | 22 | uncommon, 5 | 5 | | lands | Built (step 2) |
| 15 | **Comeback Knight** | A knight joins your side when you're 2 pawns down after move 12. | 3 | +1.1 | 22 | uncommon, 5 | 10 | | lands | Built (step 2) |
| 16 | **Dice Block** | Roll it for a piece or a boss's power on your side. | 1.5 (average; its own brief) | +0.8 | 28 | rare, 4 | 5 | | king | notes/briefs/dice-block.md (its look is that helper's) |
| 17 | **Crystal Ball** | Shows the 3 best moves right now. | 1.5 | +0.9 | 30 | rare, 3 | 10 | hold 1 | king | The crowd's power-up (`showHints`, `powerUp`) |
| 18 | **Reserve Rook** | A rook joins your back rank when you're 4 pawns down after move 15. | 4.5 | +1.3 | 35 | rare, 3 | 10 | | lands | Step 2's piece code, a rook |
| 19 | Extra Life | You get one more life for this climb. | a life | +1.8 | 45 | rare, 2 | 10 | 1 a climb | when bought | v1's Extra Life (`BATTLE_TOWER.lives` + 1 for the run) |
| 20 | **Queen's Return** | A queen joins your back rank when you're 6 pawns down after move 12. | 7 | +2.1 | 60 | very rare, 1 | 15 | 1 a climb | lands | Step 2's piece code, a queen |

Bold rows are the ones Eric named. The other four of today's six (Slow Start, Cleanse, Extra Life and the pieces) keep their effects, at
new prices.

**Why these are safe for the engine.** No item needs a new search or a rule an engine can't follow:

- The pieces use step 2's `itemCandidates` and `pickItem`. The rook and the queen are new rows, and they take the square worth least, as
  the Dice Block's big pieces do. A rook leaves you at most 1 pawn up, and a queen at most 3. A queen or rook that promotions couldn't have
  made waits (`stockfishRefuses`).
- Freeze and Roadblock reuse the filter that already bars the bosses' moves for the held pieces' rule (`heldSafe` in `boss-powers.ts`).
  The piece or square comes from the bosses' own move list for that turn (Maia's listed moves, or Stockfish's lines), and they play the
  best move left. They never block the only way out of check and never leave the bosses without a move.
- Hush, Lullaby, Slow Start, Spyglass and Extra Strike change only the powers' state.
- Sleepy Bosses uses the draw settings that already exist. Second Stand reuses the Last Stand's own judge numbers.

**Left out, and why.** An undo would have to rewind the powers' state, which is many ways to break. A "pick your square" piece breaks
Eric's rule that the player never places anything. A ticket doubler would reward something other than winning. A third God King charge
is left out because Eric's fact says a floor has at most 4 engine-helped moves (3 of his and 1 Crystal Ball).

## Tickets

**A won floor pays its base plus 0 to 3 best-move tickets. A floor lost, drawn or left pays nothing.**

- **Base** (Eric: "about 5 a win, maybe a little more deeper"): 5 on floors 1 to 20, then 1 more every 20 floors, so 9 on floors 81 to 99.
  That's `TOWER_SHOP.tickets: { base: 5, every: 20, step: 1 }`, replacing today's 3 with 1 more every 10 floors. Today pays 12 on floors 91
  to 99, so the top pays less than today, but the best moves add up to 3.
- **Best moves:** +1 each, at most 3 a floor. The definition and the measurement are under [Best-move tickets](#best-move-tickets).

| Floors | Win | Best moves, typical (finds 30%) | Best moves, strong (finds 45%) | A floor's most |
| --- | --- | --- | --- | --- |
| 1 to 20 | 5 | +0.9 | +1.3 | 8 |
| 21 to 40 | 6 | +0.9 | +1.3 | 9 |
| 41 to 60 | 7 | +0.9 | +1.3 | 10 |
| 61 to 80 | 8 | +0.9 | +1.3 | 11 |
| 81 to 99 | 9 | +0.9 | +1.3 | 12 |

**What a climber has earned on reaching a floor**, spending nothing:

| Reaching floor | Typical | Strong | Every best move found | That buys this many Crystal Balls (30 each) |
| --- | --- | --- | --- | --- |
| 10 | 53 | 57 | 72 | 2 over 9 floors: at most 0.27 a floor |
| 30 | 181 | 193 | 241 | 8 over 29 floors: at most 0.28 a floor |
| 60 | 407 | 432 | 530 | 17 over 59 floors: at most 0.30 a floor |
| 99 | 772 | 813 | 976 | 32 over 98 floors: at most 0.33 a floor |

**Nobody can afford 3 Crystal Balls a floor, or even 1.** The richest floor pays 12, and a Crystal Ball costs 30, so even a player who finds
every best move on floors 81 to 99 can buy one about every 2.5 floors. You also hold at most one, and use at most one a floor. The
server's cap of 3 helped moves a game (below) is the last guard, never the one that does the work.

**By floor**, roughly: by floor 10 a typical player has about 53 tickets, enough for a Reinforcement Bishop, a Pawn Pair and a few
commons. By 30 they have 181, which is a rare item or two and a handful of commons a climb. By 60 they have 407, enough for most of what
shows up. By 99 it's 772, enough for a Queen's Return whenever one shows.

**Climbs with the shop** (2,000 accounts, 10 climbs each, tickets kept between climbs; `economy-sim.out.md` §3). A "spender" buys the most
help per ticket at every visit. A "saver" buys only the strong items.

| Climber | Floors won a climb, no shop | With the shop (spender) | With the shop (saver) | Tickets a climb | Floors with a Crystal Ball (saver) |
| --- | --- | --- | --- | --- | --- |
| casual (about 1000) | 9.8 | 10.1 | 10.3 | 50 | 0.4% |
| typical (about 1500) | 12.3 | 12.6 | 12.8 | 66 | 0.5% |
| strong (about 2000) | 26.5 | 27.0 | 27.4 | 166 | 0.8% |
| expert (about 2400) | 51.5 | 52.1 | 52.6 | 370 | 1.2% |
| top | 81.5 | 82.3 | 82.9 | 670 | 1.7% |

As priced, the shop is worth about half a floor a climb, and up to 2 with an Extra Life. That fits v1's "it brings you back without being
instantly game-winning". If Eric wants more, the knob is the prices: halving them roughly doubles the effect. That's open question 4.

**The sim's model** (all in the script's header): a floor is won with a logistic chance around each climber's "wall", the floor they win
half the time. The typical climber's wall of 15 matches the 1500 bot's careless climb in reports/tower-sim.md (median 13.5 floors won).
Floors 1 to 6 are won at least 90% of the time. An item used in a floor that was heading for a loss turns it into a win with 9% per pawn
of strength, up to 60%. That's half the Lichess win chance of that many pawns in a level game, because items get used when you're already
behind.

## Best-move tickets

**Definition.** One of your moves earns a ticket when all of these hold:

1. It's your 9th move or later (Eric: "not the obvious first moves").
2. By the judge's own scores, the best move beats the second best by at least 10 points of expected score
   (`TOWER_SHOP.bestMove.gap: 0.10`), and you played the best move.
3. It isn't a recapture on the square just taken on, it isn't played out of check, and the game isn't already decided (the best move is
   worth between 5% and 95%).
4. It's a turn fair play counts: a turn a boss power touched (`powerTurn`), a Crystal Ball move or the God King's move never earns one.

There are at most 3 a floor, and only a won floor pays them.

**Measured** on the fair-play bank's 960 positions after move 8 (30 real games, the judge's top 8 for each), with Maia-2200's odds for the
same positions:

| Gap | Positions that qualify | Big gaps left out by rule 3 | Maia-2200 finds it |
| --- | --- | --- | --- |
| 5 points | 18.6% | 90 | 43% |
| 8 | 14.2% | 83 | 45% |
| **10** | **12.5%** | 75 | 45% |
| 15 | 10.0% | 66 | 48% |
| 20 | 7.7% | 63 | 47% |

At a gap of 10, rule 3 leaves out 75 of 195 positions (38%), most of them recaptures and moves out of check. That's why the gap alone
isn't enough.

At a gap of 10, a won floor (about 25 of your moves after move 8) averages 0.9 tickets for a player who finds the move 30% of the time,
1.3 at 45% and 1.7 at 60%. So "+5 for your win, +1 for a best move" is the usual line, and 3 is a good floor. The 30% for a typical player
is an estimate (Maia's odds in the bank start at 2200).

**Who judges.**

- **On a solo floor** the device's engine judges, the same one that already scores your moves for the Last Stand, so nothing is searched
  twice. The result reports how many best moves were found (`best`, 0 to 3), and the server pays at most 3 on a won floor. That's the
  device's word, as a solo floor's tickets already are, which is fine while tickets buy only tower help.
- **On a party floor** the judge scores every member's own pick, as it does today. Each member earns their own, up to 3, and the room pays
  them with the floor's tickets (`payTickets`).

## The shop's rules

- **3 shown**, drawn by weight from the items your best floor has unlocked. A locked item never takes a slot, and the card's foot line
  says "More items unlock as you climb." until all 20 are unlocked. Drawing locked items too would gray more than half of a new player's
  slots.
- **It scales** (Eric: "and it scales"). Deeper floors show the rarer tiers more often: an item's weight × (1 + floor ÷ k), with k = 100
  for uncommon, 50 for rare and 33 for very rare, and commons unchanged. "Floor" is the floor you play next. At floor 60 a Queen's Return
  shows in about 1 visit in 10, counting the refresh (§6 of the sim's output), and at floor 15 about 1 in 20. A typical player sees one
  about every other climb, and buys one far less often.
- **Each tier has a color** on the slot's frame and the chosen item's title: gray for common, green for uncommon, blue for rare and
  purple for very rare (gold is already the chosen slot). Players see rarity without odds.
- **The counter is the server's.** `shopStock(seed, roll, draw)`: the account's private ledger id, the roll and which draw (0 the first
  three, 1 the refresh). It's a weighted draw from a shuffle seeded by `tower-shop:<seed>:<roll>:<draw>`, over the ids in a fixed order, so
  a price change never re-deals anyone (a weight change does, which is fine). The refresh's draw leaves out the first three, so it always
  shows 3 new ones.
- **A visit is between floors.** v2 moves the roll when any floor ends, won, lost or drawn (today it moves only on a win), so each visit
  has a new counter and a new free refresh. A free leave doesn't move it.

### The free refresh

Eric: "1 refresh is free every time you go to the shop." The card has one **New items** button, free, under Buy. Once it's used it grays
and reads "Refreshed", and stays there until the next visit (nothing hidden). You can buy, refresh and buy again from the new three.

It's stored on the server, one per roll, never by device: `tower_shop.refreshed`, the roll whose refresh was used, or null. Here's how it
works:

- `POST /api/tower/shop/refresh {roll}` sets it in one guarded statement, only while `refreshed` isn't that roll and the roll is current.
- `GET /api/tower/shop` answers the counter as it stands (`draw` 1 once refreshed) and `refresh: "free" | "used"`.
- A buy names its `roll` and `draw`, and is refused with "The shop has new items" when either has moved, as today.
- A reload or a second device shows the same refreshed counter, with the button grayed.

### Holding and using

- **Hold up to 3 items** (`TOWER_SHOP.carry: 3`), and at most 1 Crystal Ball (`holdMax: 1`). Two of most other items is fine. Extra Life
  takes no slot, because it's used the moment you buy it, during a climb, at most one a climb. With 3 held, the card's grayed reason is
  "Your hands are full".
- **Everything you hold goes into every floor.** Each item is used at most once a floor. You use a "king" item from the God King's menu, a
  "lands" item lands by itself, and a "start" item acts as the floor begins.
- **On a loss**, nothing changes from step 2. An item used or landed is spent whatever the result. One that never landed, or that you
  never used, stays yours. A free leave (before your 2nd move, or our pause) gives back everything that floor used, in the leave's own
  batch (`leaveFreeWithItem`, for every item now).
- **When a climb ends**, what you hold stays on your account for the next climb, since you bought it with your account's tickets.
- **A party**: each member's items are their own (as today), and each member uses theirs from their own God King's menu. A board item such
  as Cleanse or Freeze acts for the whole board. A Crystal Ball's lines show only to the member who used it.

## Crystal Ball (engine lines) and fair play

Eric: "Engine lines (or a better name)". I picked **Crystal Ball**, a plain word for "see what's coming", and it reads well in the God
King's menu and on the shop's shelf.

**What it shows.** You use it from the God King's menu, on your turn, and it doesn't use your move.

- It's the 50 v 50 power-up as it is today (Eric, Dec 6: "we should just be reusing the arrows that we already used"): the same 3 arrows
  with the engine's numbers on them, drawn by the same code (`showHints` and `hintsFrom` in solo, `top.get` online). Nothing new is drawn:
  no medal colors, no lines of moves in the menu. (Mockup 4 drew its own arrows and lines; that look is dropped.)
- When a boss power limits your moves, it shows the best 3 of the moves allowed, as the power-up does.
- It shows until your move goes in or your time runs out. The clock doesn't stop.

**Whose engine.** The device's own Stockfish works it out, at the strength it judges with, never the server. This is the crowd's power-up
path, already built: solo `showHints` (`runner.topMovesFor`), online `engines()` and `top.get`. Each line is the engine's own line from
the same search, so nothing extra is searched. One player's help is never the server's cost (Eric's computing priorities, 2 and 3).

**The helped move, marked on the server.**

- **Solo:** the device asks before it shows anything: `POST /api/tower/item/use {fight, item: "crystal-ball", ply}`, op
  `tower-use:<fight>:<ledger id>:crystal-ball`. It spends the item and writes the helped ply into the floor's record on the server.
  Without that answer, the lines don't show. The result's report lists the helped plies too. The server keeps their union, and at most 3.
- **A party floor:** the member sends `{ t: "towerItem", key, item: "crystal-ball" }`. The room checks that the member holds one (the
  room's `carriedItems`), marks that member's pick in this round helped (`round.helped[playerId]`, beside `round.powerUps`), and spends it
  as it lands (`takeItemUses`). `noteFair` skips that pick with the reason `towerHelp`.
- **The hard cap of 3 a game, whatever is sent:** the server and the room count helped marks per player per game. The 4th and later are
  ignored: no mark, so that move counts in fair play like any other, and no item is spent. A device that sends 50 gets 3. With one held and
  one a floor, real play never gets past 1.
- **Only that one move.** The mark is for the round it was used in. The next move counts again. It's never a switch that turns fair play
  off.
- **No best-move ticket** for a helped move (rule 4 above).
- **The boss results guard records the helps.** `fairplay_bosses` gets `items` (every item used that floor, replacing `item`) and `helps`
  (helped moves, 0 to 3). A floor with any item still counts as a win or a loss, and never as the strongest boss beaten or the highest
  floor won (the guard's rule since #1283). The player's page lists each floor's items and helps.

**Files and lane.** This is the **full lane** (fair play, stored data, a protocol message).

- core `settings.ts` (`TOWER_SHOP.items`, `crystalBall: { lines: 3, plies: 4 }`, `helpedMax: 3`)
- server `tower-shop.ts` (the use route, the cap)
- server `tower.ts` (the result's `helped`)
- server `lobby.ts` (`towerItem` use, `round.helped`, `noteFair`'s `towerHelp` skip, the cap)
- chess `protocol.ts` (the message)
- server `fairplay-bosses.ts` and a migration (`items`, `helps`)
- anticheat `boss-guard.ts` (the reason line names helps)
- app `solo.ts` and `net.ts` (the use, reusing `showHints`)
- app `components/BossDock.tsx` (the menu row)
- no new component: the board's existing power-up hints (the arrows and their numbers) show the Crystal Ball's moves
- docs `fairplay.md` ("Recording", "The boss results guard") and `battle-tower.md`

## The God King's menu

Eric: "tapping on him should enable the entire menu ... we can just make his menu expandable more".

- **One tap opens it all**, in the Battle Tower: first his commands (Play move, Strike), then a thin gold line and "Your items", then each
  item you hold, in the order you bought them. With no items, it's today's menu. It keeps today's look, the blue Final Fantasy box with
  the ▶ cursor (`.gk-command`), and grows upward. On a phone it may cover part of the board while it's open (Eric, Nov 4: over the board is
  fine).
- **Each row says what it does, or why it's grayed** (nothing hidden):
  - A "king" item is live on your turn ("Shows the 3 best moves."). It grays with "On your turn" during the bosses' turn, "Not in check"
    where its rule says so, "Nothing to clear" for a Cleanse on a clean board, or "Used this floor".
  - A "lands" item can't be tapped. It shows step 2's waiting words ("Wait: move 11", "Wait: a pawn lost"), or "Landed".
  - A "start" item shows "On this floor".
- **With no charges left**, today's tap gets his soft "can't" and no menu. In the tower with items held, the menu opens with Play move and
  Strike grayed "No charges left" and the items live. With no charges and no items, it's today's "can't".
- **The top line's chip** (step 2's `TowerItemChip`) shows up to 3 small item icons, each lit once used or landed, with the waiting words
  of the next one to land. It's still one line, checked at 360 px.

### New God King commands, for Eric to pick from

These are simple ones he could add beside Play move and Strike, each spending his charges. Each reuses code that exists. None shows you an
engine move, so none adds a helped move.

1. **Guard** (1 charge): the bosses can't take your piece in the most danger on their next move. It uses the held pieces' filter, and the
   piece is the one the bosses' best move would take. My first pick.
2. **Calm** (1 charge): the bosses' ultimate meters drop by a quarter. It's the strike's rage gain run the other way
   (`BOSS_POWERS.rageStrike`). My second pick.
3. **Smite** (2 charges): his bolt takes one of the bosses' pawns, the one whose loss changes the score least. It's step 2's candidate
   check inverted, and never a pawn whose loss leaves a check.
4. **Shove** (1 charge): one of the bosses' pieces is pushed back a square, using Wrangler's drag. It waits on the Dice Block helper's
   check of which powers can be cast for the player.

If Eric picks Guard or Calm, Freeze and Lullaby stay in the shop as the stronger, bought forms.

## The seal's hint, once a run

After the first item you buy in a run, the seal's bubble says: **"Tap your king in a match to use it."** It's said once a run. A new run
gets it again, and it never repeats within a run. There are no arrows and no pop-ups. The flag is the server's:
`tower_shop.hinted_run`, the open run's id. The buy that sets it answers `hint: true`, so a reload never repeats it.

## The bosses' reaction lines (drafts for Eric)

When you use an item or a God King command, or an item lands, the boss on the board says one line in his usual bubble. With 2 or 3
bosses, the one whose piece was hit says it, or else the boss to move. The line is random within its category and never repeats in a
floor. `{piece}` is the piece's word (pawn, knight, bishop, rook, queen) and `{pieces}` its plural. A line marked (pawn) or (queen) is
used only for that piece. All of these fit the bubble at 360 px (the longest is 38 characters).

**One of his pieces frozen** (Freeze, a Dice freeze, a blizzard)
1. My {piece}! It's frozen solid.
2. Cold tricks won't save you.
3. Thaw out, you useless {piece}!
4. Ice? Really?
5. Brr. I'll remember that.

**One on fire** (a Dice torch)
6. Hot, hot, hot! Move, {piece}!
7. You set my {piece} on fire?
8. Something smells burnt.
9. Who brings a torch to a chess game?
10. A little fire won't stop me.

**One stunned** (a Dice stun, Shove)
11. My {piece} is seeing stars.
12. Wake up, {piece}!
13. A cheap shot. I'll remember that.
14. Dizzy? Not for long.
15. Shake it off, {piece}.

**A piece dropped in for you** (the piece items, a Dice piece)
16. Another {piece}?
17. Where did that {piece} come from?
18. One more {piece}. Still not enough.
19. Bring all the {pieces} you like.
20. Reinforcements? How desperate.
21. A measly pawn's not going to save you. (pawn)
22. A queen? Now that's just rude. (queen)

**A general power used** (Cleanse, Hush, Lullaby, Extra Strike, Roadblock, Crystal Ball, Guard, Calm)
23. What was that?
24. I don't like tricks.
25. The old man has new toys.
26. Spend all you want. I'm still winning.
27. Ooh, shiny. It won't matter.

**"Unfair!"**
28. Unfair!
29. Hey! That's against the rules!
30. I'm telling the seal.
31. That's not chess!
32. Who sold you that?

**Shrugging it off**
33. You think that's going to help you?
34. Is that all?
35. Cute.
36. I've seen worse.
37. That won't save you.

Which category plays: the effect's own category when there is one (frozen, fire, stunned, a piece). Otherwise "general". One use in 4
takes "unfair!" or "shrug" instead, half each, so the same item doesn't always draw the same kind of line. Each boss's own voice
(Hollow's taunts and the like) still plays where it does today. These lines are shared by every boss.

## The build in steps

Each step is its own PR. "Full" is CLAUDE.md's full lane: the `full-e2e` label, an independent review and delta reviews.

| Step | What | Lane, effort |
| --- | --- | --- |
| 3a | **The v2 counter.** The 20 items' table in settings (tier, weight, unlock, holdMax, `ready` false until built); the weighted, scaling draw with `draw`; the free refresh (column, route, card button); carry 3; the roll on every floor's end; the seal's hint flag; the rarity frames. Only the built items are for sale, and the rest are "Coming soon". | Full (odds, stored data), xhigh |
| 3b | **Tickets v2.** The new base, best-move tickets (solo `best` in the result; the party's judge per member), the result screen's line ("+5 for your win, +2 for 2 best moves"). | Full (wallet), xhigh |
| 3c | **The God King's menu** with your items (`CommandMenu` grows a section), the no-charges case, and the chip of up to 3. No new items yet. | Targeted, high |
| 3d | **Crystal Ball** and fair play's helped moves (the cap, `towerHelp`, `fairplay_bosses.items` and `helps`). | Full (fair play), xhigh |
| 3e | **The state items:** Extra Time, Spyglass, Hush, Slow Start, Extra Strike, Lullaby, Sleepy Bosses, Second Stand, and Extra Life (lives are stored run data). | Full for Extra Life, else targeted; xhigh |
| 3f | **The board items:** Cleanse (each boss kit says what it clears, checked by the boss kit test), Freeze, Roadblock. | Boss lane, xhigh |
| 3g | **The new pieces:** Pawn Pair, Reserve Rook, Queen's Return (step 2's code, new rows and their checks). | Targeted, xhigh (the engine's squares) |
| 3h | **The Dice Block**, from its own brief, priced here: 28 tickets, rare, unlock 5. | Full, xhigh |
| 3i | **The bosses' reaction lines**, once Eric has read the drafts. | Targeted, high |

3a and 3b can run side by side, and so can 3c and 3e. 3d needs 3c, and 3f to 3h need 3c.

## What changes in what step 2 built

- `TOWER_SHOP`: `carry` 1 → 3; `tickets` `{3, 10, 1}` → `{5, 20, 1}`. Prices: Extra Pawn 10 → 8, Slow Start 15 → 8, Cleanse 20 → 6,
  Reinforcement Bishop 25 → 22, Comeback Knight 35 → 22 (the two are equal now: the Bishop's edge is its earlier move, the Knight's its
  squares), Extra Life stays 45. Every item gains `tier`, `weight` and `holdMax` where it has one.
- Core `tower-shop.ts`: `shopStock` takes weights, the floor and `draw`; `itemState`'s `carrying` reads "Your hands are full" at 3 (and
  "You have one" for a second Crystal Ball); the card lists the counter's three by price, as today.
- The fight carries a list: `Fight.item` → `Fight.items`. The use op gains the item (`tower-use:<fight>:<ledger id>:<item>`), so two
  items used in one floor are two ops. `leaveFreeWithItem` gives back each of them.
- `usedMidFloor` (a buy refused while a used item's floor is under way) stays, now meaning any used item.
- `fairplay_bosses.item` → `items` (a list) plus `helps`. That's a migration, and the review page lists each.
- `TowerItemChip`: up to 3 icons. Its widest words are checked at 360 px again.
- The card's lines in `TOWER_SHOP.items` are rewritten as in the table, and so is the Handbook's "The Battle Tower's shop". The
  Bishop's and the Knight's lines get shorter: the card gives a line two rows (38 px), and at 360 px a line of their length (the
  Queen's first draft, 81 characters) lost its last words in the mockup. Every line in the table is 70 characters or fewer.

## Calls made (each goes into its own `docs/decisions/` file with the build)

1. **"Crystal Ball"** for engine lines.
2. **Hold 3, one of each item a floor, Crystal Ball held 1.** "One of each" keeps two Cleanses from stacking in one floor.
3. **The counter draws only unlocked items.** Otherwise most of a new player's slots would be grayed.
4. **The rarer tiers grow deeper in the tower** (Eric's "it scales"). Prices stay fixed, and the pay rises with depth.
5. **The roll moves on every floor's end**, so every visit between floors has a new counter and a new free refresh.
6. **Best-move tickets:** a gap of 10 points from your 9th move on, not a recapture, not out of check, not decided, and only on turns fair
   play counts. Measured to average about 1 a won floor.
7. **The Crystal Ball's lines come from the device's engine**, the crowd's power-up path. The server only marks and caps.
8. **Queen's Return is insurance:** it lands only once you're 6 pawns down after your 12th move, and leaves you at most 3 up. A queen in a
   level game would win it outright, against v1's rule. Reserve Rook works the same way at 4 down after your 15th move.
9. **Extra Life is used when bought** and takes no slot.
10. **Held items outlive the climb.**
11. **The Dice Block** is priced at 28, rare (weight 4), and unlocks after floor 5. Its own brief's 30 and floor 3 were placeholders for
    this design.

## Open questions for Eric

1. **Is "Crystal Ball" the name?** I recommend it. Other names I'd take: Foresight, or the God King's Eye.
2. **The queen: insurance or a plain, pricey queen?** I recommend insurance, which means it lands only when you're 6 or more pawns down. A
   queen dropped into a level game ends it.
3. **Which new God King commands?** I recommend Guard first, then Calm.
4. **How much should the shop help?** As priced, a typical climber wins about half a floor more a climb, or about 2 with an Extra Life.
   I recommend starting here and halving the prices if it feels too little in play.

## Eric's answers (Dec 6) and the director's calls

- **Crystal Ball** is the name. It reuses the 50 v 50 power-up's arrows and numbers as they are (above).
- **Queen's Return** (Eric: "it comes when you're down roughly that much material ... on your turn ... somewhere safe but not aggressive,
  where it just gives you something free ... it shouldn't really appear that often in the shop"): it stays very rare. It lands on your turn
  once you're about 6 pawns down, on a square no boss piece attacks, never giving check and never attacking a boss piece. Of those
  squares it takes the one worth least, as the pieces already do.
- **Items must get used** (Eric: "we need to make sure items get used ... maybe you can sell items"). Director's call: the seal buys back
  any item you hold for half what you paid, rounded down, from the counter. This frees a slot without forcing a use. Eric can override.
- **Guard and Calm: no** (Eric, Dec 6: "let's pass on those"). The God King's own built-in powers stay Play move and Strike. Every item
  you buy (Dice Block, Crystal Ball, and the rest) is still used from his menu, under "Your items".
- **Prices: as designed.** The shop's pull (about half a floor more a climb) is tuned after Eric's playtests, not before.

## Mockups

`mockups/tower-shop-v2/stills/` (its README says what each shows):

- the seal's counter with Queen's Return showing and the free refresh, fresh and used;
- the God King's open menu with your items;
- the Crystal Ball's 3 lines on the board;
- the result screen's ticket line.

Each is shot at a phone size and at 1366 × 768. The phones are 390 × 844, plus 360 × 640 for the counter and the result. They're HTML at
true size, built from the game's own stylesheet, piece set and sprites, because v2's new parts don't exist in the app yet.
