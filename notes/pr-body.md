## The seal's shop: every item drawn, his lines, Extra Time 5 minutes, sounds and ticket piles

Eric, Dec 7: "He says he's stocking the shelves. Come back soon. But there's clearly stuff on the shelves. Also, I see nothing drawn for
some of these ... an extra 5 minutes." Lane: targeted (art, copy, a number, animation and sound; the tower shop and tower result specs).

**DRAFT: the shop's new layout (item 6) is waiting for the director's answer on the mockup
(`notes/assets/tower-shop-icons/mockup.png`); its prototype is kept as `notes/tower-shop-layout.patch`.**

### What changed
- **Every item drawn.** `components/TowerItemIcon.tsx`: one `Record<TowerItemId, …>` of icons (all 20 items, the 3 not built too), so an
  item without one doesn't compile. 13 new: Extra Time (a stopwatch and the plus), Spyglass, Hush (the bosses' bolt crossed out), Extra
  Strike (the God King's bolt and the plus), Roadblock (the striped barrier), Freeze (a snowflake), Lullaby (two notes), Sleepy Bosses
  (a boss asleep in a nightcap), Pawn Pair (two pawns), Second Stand (a shield with a 2), Crystal Ball, Reserve Rook, Queen's Return. The
  shop, the match's top bar chip (items that aren't pieces, the Dice Block too: before, a letter or a gold square), the God King's menu
  rows and the dice line all draw these.
- **The seal's lines** are a stocked shop's: "Fresh stock on the shelves today. Take your time and look around.", "Everything here has
  been up the tower at least once. Most of it came back.", "The clerk sends you up, and I make sure you're ready for it. What can I get
  you?" The counter is never empty, so no line says to come back.
- **The stray line on the seal:** his cap's gold chin strap, running from beside his eye down his cheek to the bow tie. The white dashes
  by his mouth were his whiskers, floating a pixel off his muzzle. Both removed at the art (`characters/tower-shopkeeper.ts`).
- **Extra Time: 5 minutes** (`extraTimeSeconds` 30 → 300; its line "You get 5 more minutes on your clock."; the menu's "Adds 5 minutes
  to your clock."). A floor's bank already starts at 10:00, so the clock keeps its width.
- **A purchase sound** (`ticketBuy`): a papery swipe and a two-note register chime, synthesized and made ahead like the claw machine's,
  at the coins' clink's loudness, through the game's volume and mute.
- **Ticket piles:** every ticket earned flies (30 is 30), 10 to a pile, the piles side by side in a room kept for 40 (the most a floor
  pays), 35 ms apart, 700 ms flights: 30 land in about 1.7 s. One papery riffle a pile (`ticketRiffle`), on timers; one CSS animation a
  ticket. They fly once the end screen's rewards sequence has ended (before, they flew as soon as the server paid, alongside the XP bar).

### What a player sees
- Icons on every shop item; the seal's new lines; no gold line or white dashes on his face.
- Extra Time adds 5 minutes.
- A chime on a buy; on a won floor, after the XP bar, 30 tickets land in three neat piles with a riffle each.

### Checks changed (old → new)
- `e2e/battle-tower.spec.ts` "an admin's Win this match": `.tk-fly` count `Math.min(6, floorTickets(1))` → `floorTickets(1)`, plus the
  piles' count and that the rewards sequence was `done` as the first ticket was drawn.
- `e2e/battle-tower.spec.ts` (the God King's menu rows): "Adds 30 seconds to your clock." → "Adds 5 minutes to your clock."
- `packages/app/test/boss-clock.test.ts`: Extra Time's `+ 30_000` → `TOWER_SHOP.extraTimeSeconds * 1000`, and the dock's clock reads a
  bank over 10 minutes.
- Added: `e2e/battle-tower.spec.ts` "the seal's shop": every shelf item draws a non-empty icon; `packages/app/test/tickets-sounds.test.ts`.
- None of these guards one of Eric's standing rules.

### Stills (branch `claude/tower-shop-icons`, `notes/assets/tower-shop-icons/`)
- `mockup.png`: the layout mockup. `icons.png`: all 20 icons at the shelf's sizes (84, 108), at 2x, and small as in a line.
- `ticket-piles-frames.png`: the piles, frame by frame. `ticket-buy.wav`, `ticket-riffle-30.wav`, `coin-clink-for-comparison.wav`.
- The shop at a phone and a computer, and every key size: after the layout.
