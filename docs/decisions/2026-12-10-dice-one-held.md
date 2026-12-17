# The Dice Block: one held at a time, a faster spin, and what three rolls on one turn broke (Dec 10, 2026)

**Eric (Dec 9, after the preview):** "I would like it to spin faster, like way faster, and then it can halt over like the same amount of
time ... like 1 second quick slowdown to stop"; "I did just use like 3 in a row on the same turn, and it definitely bugged the shit out of
the game"; "Only allow 1 dice block in your inventory at a time."

- **One held.** The Dice Block's `holdMax` is 1 (settings.ts), as the Crystal Ball's. The counter can still deal it, greyed "You have one";
  the server refuses a buy in its pre-read and in the buy's own statement, and the seal says "You can only carry one Dice Block at a time."
  (`TOWER_SHOP_LINES.holdOne`, now every held-limit item's refusal). Every other way an item reaches you was checked: a floor pays tickets
  only; a free leave's give-back never returns a rolled Dice Block (solo and party); the sign-in merge adds a guest's items, but a guest
  can't use the tower where signing in is set up. **In real play one roll a floor was already the most for each player:** a floor carries one
  of each item you hold and a rolled Dice Block can't roll again. A party floor can have one roll per member, on one turn too.
- **What broke.** Reproduced with `?unlimited=1` (rolls: a bishop, Moonbeam, then Tusks): the game showed "Something went wrong". The dice
  step's memo key named the board, the turn and the roll's place in the list, not the roll. A hold leaves the board as it was, so the
  third roll read the second's ask and Tusks landed as Moonbeam's hold. The screen then drew Tusks' pawns back on the held knight's square
  on the back rank, an invalid position. The key now names the roll (chess `dueDice`). **Only the switch reaches it**, since it alone rolls
  one place twice; party members each have their own place. The switch also refills once a turn of yours now ("Dice Block. Roll again next
  turn."). Found on the way, and reachable by a party: two members' rolls on one turn shared a moment key, so the second's sounds and line
  were skipped. A Dice Block's repeat on a turn now gets its count in its key (BossPowers `momentsOf`).
- **The spin.** It spins evenly, about a quarter turn a note of its sound (9 turns and 6, was 3 and 2), then slows smoothly for 1 s to rest flat
  on its face. The total time, the beats and the sound are unchanged.
- **The "+10".** The clock's increment float isn't drawn while the God King's menu is open (styles.css), as under a sheet or menu.
