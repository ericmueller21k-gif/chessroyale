## Boards move to the locker, tradable crate boards, and the Christmas Board

Eric, Dec 19: "remove it from the settings and put it in your locker as one of the clickable things that says ... boards ... always in there is like your default 3 that are like non-tradable ... any that you buy that are like ranked rewards are non-tradable. But like this Santa one would be an example of a tradable one." Decision: `docs/decisions/2026-12-19-boards-in-the-locker.md`.

**What changed**
- The locker has a **Boards** tab (`BoardsTab`, `Crates.tsx`): the free three always, then your board keeper's boards, then your crate boards. Tap to use; every board changes at once. Settings' board list is gone (its Board section keeps its switches).
- "Not tradeable" under the free three and the keeper's boards (core `boardNeverTrades`); a crate board trades as its copy does.
- **Crate boards**: a new item slot, "board" (core `ItemSlot`), never a worn slot (`WornSlot`): never in `ITEM_SLOTS`, a look or `equipped_items`. Putting one on writes the shop's existing `equipped` "board" row with the copy's id (server `equipItem`; `shopState` reads the copy's item in the same query, so a traded or deleted copy is just off). Never forged (`ForgeBlock` "board"), never hidden by an outfit.
- **The Christmas Board** (Mythic, Claus Crate only, one color "Red & Green"; Eric: "The board is going to be very rare. There would be very few of them. That's the idea."): Christmas red light squares (#e0483f) over holly green (#1f5f36), 1.9:1 apart so color-blind players still see light and dark squares; black pieces 2.75:1 on the green, white 4:1 on the red; warm white dots and coordinates. Its frame is still bulbs, red, green, yellow, blue and warm white, on a thin wire (core `CRATE_BOARDS`; an SVG drawn where `boardFrame` draws, cut 20 from each side and repeated round). On a small board the frame's sides are 1.4 times the usual width (`--sq-edge-scale`), never past the usual 10 px, so the bulbs read on a phone; its top and bottom keep the room every frame has, because a line of text sits just above the board ("Your pick for White", a boss's stage, the 1 v 1's Retry). On a computer the frame is as wide as any bought board's. The board keeps its size, and the frame touches no text or control around it: measured in the 50 v 50, a boss battle and the 1 v 1's puzzle board at 360 × 640 and 390 × 844. Chess Town's only board, the board keeper's preview, always shows its own board.
- **Claus Crate odds**: Santa's Sleigh 10, Christmas Board 5, a Mythic 20, a Legendary 65 (`CLAUS_CRATE_ODDS`; `CrateDef.prize` became `prizes`, a list). Its other items still never trade; the board does (`TRADES.lockedCratesExcept`). Its row and page say "Only the Christmas Board can be traded" (core `crateTradeLine`; one line at every key size, so neither grows); any other item's reveal says "Not tradeable".
- Locker tabs: two rows of four on a phone, one row of eight places wider; the secret Outfit tab takes the eighth place, so nothing moves when it comes.

**Player-visible**: the Boards tab; Settings without the board list; the Christmas Board's tile, reveal ("▶ Put on" / "✓ On"), preview and board; the Claus Crate's odds and its row's and page's trade line.

**Checks changed (old → new)**
- `e2e/board-colors.spec.ts`: board picks in Settings → the locker's Boards tab; Settings has no board list; "Not tradeable" under the free three and Walnut; new test "the Christmas Board (Dec 19)".
- `e2e/shop.spec.ts` "the Claus Crate (Dec 17)" (**a guard test**, for the Claus Crate never listed unowned: that check is unchanged; the director takes these edits as following from Eric's ask that the board trade):
  - its row's tag "Not tradeable" → "Only the Christmas Board can be traded";
  - its page's tag "Not tradeable" → "Only the Christmas Board can be traded";
  - its reveal's "Not tradeable" → none when the roll is the Christmas Board (5% of openings), so it can't flake; "Not tradeable" for any other item.
- `e2e/board-colors.spec.ts` "the Christmas Board": its squares' colors are the new red and green; new check that the frame's top stays below the line above the board ("Your pick for White") while its sides are at least as wide.
- core `crates.test.ts`: Claus odds 10/20/70 → 10/5/20/65; `prize` → `prizes`; the Claus items' "never trade" now excludes the board; the carrot's own-colors check allows the board's one color; new "the Christmas Board" block (its frame's cut, repeat and scale; `crateTradeLine` for the Claus and Welcome Crates). `scoresheets.test.ts`: `prize` → `prizes`.
- server `board-buy.test.ts`: new "a crate board" test.

**Stills** (this folder): `board-phone.png`, `board-computer.png` (a real 50 v 50 board), `board-small-phone.png` (360 × 640), `board-phone-edge.png`, `board-computer-edge.png` (the edge at 2x); `layouts/`: the 50 v 50, a boss battle and the 1 v 1's puzzle board at 360 × 640 and 390 × 844, each with its edge crop; key-size sheets: the Boards tab (light, dark), the All tab, Settings, the Claus Crate's row and page.

**Lane**: full (odds, trades, stored data use). Locally: typecheck, core tests, the related app and server tests, and `board-colors.spec.ts` (phone and desktop), the Claus Crate and "never trades" shop tests (phone and desktop), profile's admin locker.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
