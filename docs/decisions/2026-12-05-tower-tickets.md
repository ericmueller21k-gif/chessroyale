# The Battle Tower's Tickets, the seal's shop card and the result screen's ticket stack (Dec 5, 2026)

Step 1 of the tower shop (notes/briefs/tower-shop-1-tickets.md; the design Eric OK'd on Dec 5: notes/briefs/tower-shop-design.md).

**Eric's words (Dec 5):** a tower-only currency earned after each game and spent at the seal's shop on consumables that stay true to chess;
"something you save for, not buy every game"; "maybe a rotating shop". "Tickets are a good idea… we can draw our own tickets." On the
result screen: "they just kind of shoot out in different directions and then… land… or… stacks of 5… a single stack." "Some items greyed
with 'Unlocks after floor N' until reached. Prices and unlock floors are tuned after the shop is built."

**What's built:**
- **Tickets** are the wallet's `tickets` column, moved only through the ledger (asset kind `tickets`), the same way coins and boss tokens
  are: one place (ledger.ts), reconciled by the daily check, moved by a guest's sign-in, closed by deleting the account. A floor WON pays
  `floorTickets(floor)` (core): 3 on floors 1 to 10, then 1 more every 10 floors (12 on 91 to 99). A loss, a draw or a counted leave pays 0.
  Every number is `TOWER_SHOP` in settings.ts.
- **Once per floor result:** the pay is an op keyed by the floor's fight id and the account (`tower-tickets:<fight>:<ledger id>`). The
  solo finish pays in the result's own batch, so the result and its tickets go in together or not at all; the same result sent again (a
  retry whose answer was lost, two tabs) answers what the first paid. (Fixed after the review of #1276, M1: the pay first came after the
  result, in a batch of its own, and a missed pay could be lost for good once a later floor's result was written over the row.) A party
  floor's match room pays each copy's holder before writing their copy, as a crate floor's crate, so its retry never pays twice and never
  loses it (a ledger fault holds the end for MATCH_SAVE.strictMinutes, then the floor is written without its tickets, logged).
- **The counter** shows 3 of the 6 items (the design's five plus Cleanse), drawn from the account's ledger id and its `roll`
  (`tower_shop.roll`: floors cleared since the shop began), raised by the same op that pays the floor. So the three change only when you
  clear a floor, never by reloading, and a result sent again never re-rolls it. The draw shuffles the ids sorted by id, and the card lists
  them by price, so tuning a price never re-deals anyone's counter (adding an item still does, once, at that deploy).
- **The buy path** is built and unit-tested (POST /api/tower/shop/buy: tickets out, the item into `tower_items`, once per tap's request id,
  every check again in the ledger's guard in the buy's own statement), but every item is `ready: false`, so the card shows each greyed
  "Coming soon" and the server refuses it. Steps 2 to 4 switch an item on by setting its `ready` with its effect.
- **The seal's card** is his shop: your tickets, the three items (name, price, what it does, a button greyed with why), "New items each
  time you clear a floor.", and his Talk (kept). It stands in the middle of the room as the clerk's panel does, one size loaded or not.
- **The result screen** after a won floor: the floor's tickets shoot out in a few directions and fall into one stack, then its count
  ("+3") lands and "You have 26 tickets." shows beside it, with the result's line ("Next: floor 2 …") under them, beside the stack too.
  CSS only, one animation per ticket; the count reuses the end screen's `es-land`. The stack's box is kept from the moment the match is won,
  so nothing moves when the server answers. The ticket is drawn in code (an SVG).

**Calls made (Eric can override any):**
1. **Payout:** 3 a floor, +1 every 10 floors. Prices: Extra Pawn 10, Slow Start 15, Cleanse 20, Reinforcement Bishop 25, Comeback Knight
   35, Extra Life 45; unlocks after floor 5 (Bishop) and 10 (Knight, Extra Life). With 3 a floor the cheap item is about three floors'
   tickets and the dearest about fifteen: saved for, not bought every game.
2. **One item carried at a time** (`TOWER_SHOP.carry` 1), into your next floor. Buying a second while carrying one is greyed "You're
   carrying an item". The design said "one item carried into a floor"; holding one at a time means no picker is needed in step 2.
3. **"Unlocks after floor N" reads your best floor** (the higher of solo and squad), so an item stays unlocked when you start a new climb, as
   beating the Stranger unlocks him for good.
4. **The counter's seed is the account's ledger id with its roll** (corrected after the review of #1276, m2). It first used the public
   account id, which anyone can see on a profile, and the draw is in the app's code, so anyone could have worked out anyone's future
   counters. The ledger id is random, already stored and shown to nobody, so no new seed or migration is needed. The switch re-dealt every
   counter once, before launch. The counter still can't be steered: the roll only moves when you clear a floor.
5. **Guests:** where signing in is set up, only a signed-in account earns tickets, as XP and boss tokens (a guest can't open the tower
   there anyway). Locally and in tests a guest earns, and its tickets and carried items join the account it signs in to; the account keeps
   its own counter.
6. **A party member earns their own**, for the floors of a climb of theirs: each party copy's holder, and a host's climb's host. Someone
   helping in a host's climb holds no climb of it and earns none, as they get no crate and no best from it. **The director's call** (the
   review of #1276, m6, since this narrows the brief's "a party member earns their own"): keep it, so nobody can farm tickets by playing
   other people's climbs, the same rule crates and bests already follow.
7. **PAUSE_REWARDS doesn't stop tickets** (it's XP, quests and levels); **PAUSE_SHOP stops buying** at the seal (his card still shows). A buy
   that already went through, sent again while the shop rests, is answered as bought (the review of #1276, m4). Step 2, which switches the
   first item on, greys every Buy while the shop rests: the GET carries `paused` and each button says `pausedLine("shop")`. Until then every
   item is greyed "Coming soon" anyway.
8. **Extra Life's "one a climb"** is in settings (`perClimb`) and is enforced with its effect in step 3, where a climb's use is known.
9. Where the count shows: the seal's card and the result screen. The lobby and the match's top bar wait for Eric, as the brief says.
10. **A solo floor's tickets are uncapped** (the review of #1276, m5). They rest on the device's word, like the other solo pay in
    SOLO_PAY (settings.ts), whose coins and tokens are capped, so a modified app could claim a win every `soloWinMinSeconds`. That's fine
    because tickets only buy tower help, which someone faking wins doesn't need. Revisit this if tickets ever buy anything outside the tower.
11. **A refused buy says why** from the card as it is then (the review of #1276, m3): "The shop has new items" only when the counter moved,
    else the item's own note ("You're carrying an item", "Not enough tickets").
12. **The stack shares the result's line instead of having a row of its own** (the review of #1276, m1). Re-taken at every key size after
    a real signed-in win with XP and coins: on a 360 x 640 phone the first build's 52 px row kept "Back to the Battle Tower" on screen
    only with no quest rows (it ended at 626), and most games move a daily or weekly quest (with two quest rows it ended at 714). With the
    count beside the "Next: floor N" line the button ends at 588 with no quest rows and 630 with one. With two quest rows it ends at 676, 36 px below. Before tickets it was already
    12 px below there: the shared rewards block (XP, coins, two quest rows) leaves 61 px on that screen, room for the button but not for
    the tower's line too. Fixing that means a shorter result screen on small phones in every mode, which is the director's call.

**Notes for step 2 (the review of #1276, nits 2 and 3):**
- A guest's carried items join the account's on sign-in (ledger.ts mergeMoves), which can go past carry 1. It can't happen where sign-in is
  set up, since guests can't open the tower there, but "use the carried item" should read `n > 0`, never `n == 1`.
- The party result shows `+floorTickets(floor)` before the room has paid, and still shows it if the pay is later dropped after
  `strictMinutes` (logged), as crates are shown. Step 2 shouldn't build anything on that shown number.
