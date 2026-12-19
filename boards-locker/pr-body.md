## Boards move to the locker, tradable crate boards, and the Christmas Board

Eric, Dec 19: "remove it from the settings and put it in your locker as one of the clickable things that says ... boards ... always in there is like your default 3 that are like non-tradable ... any that you buy that are like ranked rewards are non-tradable. But like this Santa one would be an example of a tradable one." Decision: `docs/decisions/2026-12-19-boards-in-the-locker.md`.

**What changed**
- The locker has a **Boards** tab (`BoardsTab`, `Crates.tsx`): the free three always, then your board keeper's boards, then your crate boards. Tap to use; every board changes at once. Settings' board list is gone (its Board section keeps its switches).
- "Not tradeable" under the free three and the keeper's boards (core `boardNeverTrades`); a crate board trades as its copy does.
- **Crate boards**: a new item slot, "board" (core `ItemSlot`), never a worn slot (`WornSlot`): never in `ITEM_SLOTS`, a look or `equipped_items`. Putting one on writes the shop's existing `equipped` "board" row with the copy's id (server `equipItem`; `shopState` reads the copy's item in the same query, so a traded or deleted copy is just off). Never forged (`ForgeBlock` "board"), never hidden by an outfit.
- **The Christmas Board** (Mythic, Claus Crate only, one color "Red & Green"): candy red and holly green squares in a frame of tiny still lights (core `CRATE_BOARDS`; an SVG drawn where `boardFrame` draws, cut 20 from each side and repeated round). The board keeps its size.
- **Claus Crate odds**: Santa's Sleigh 10, Christmas Board 5, a Mythic 20, a Legendary 65 (`CLAUS_CRATE_ODDS`; `CrateDef.prize` became `prizes`, a list). Its other items still never trade; the board does (`TRADES.lockedCratesExcept`).
- Locker tabs: two rows of four on a phone, one row of eight places wider; the secret Outfit tab takes the eighth place, so nothing moves when it comes.

**Player-visible**: the Boards tab; Settings without the board list; the Christmas Board's tile, reveal ("▶ Put on" / "✓ On"), preview and board; the Claus Crate's odds.

**Checks changed (old → new)**
- `e2e/board-colors.spec.ts`: board picks in Settings → the locker's Boards tab; Settings has no board list; "Not tradeable" under the free three and Walnut; new test "the Christmas Board (Dec 19)".
- `e2e/shop.spec.ts` "the Claus Crate (Dec 17)" (**a guard test**, for the Claus Crate never listed unowned: that check is unchanged): its reveal's "Not tradeable" now expects none when the roll is the Christmas Board (5% of openings), so it can't flake. Needs Eric's OK as a guard-test edit.
- core `crates.test.ts`: Claus odds 10/20/70 → 10/5/20/65; `prize` → `prizes`; the Claus items' "never trade" now excludes the board; the carrot's own-colors check allows the board's one color; new "the Christmas Board" block. `scoresheets.test.ts`: `prize` → `prizes`.
- server `board-buy.test.ts`: new "a crate board" test.

**Lane**: full (odds, trades, stored data use). Locally: typecheck, core tests (689), the related app and server tests, and `board-colors.spec.ts` (phone and desktop), the Claus Crate and "never trades" shop tests, profile's admin locker.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
