## Boards in the locker, Santa's Board, and the board keeper's three winter boards

Eric, Dec 19: "make it so chessboards are tradable ... put it in your locker ... this Santa one would be an example of a tradable one." Then, after seeing the four color pairs: "Let's put the other 3 boards that you make. I like all of them. Cranberry, Snow, and let's call the softer version ... come up with a similar kind of name. And then the main one, you can just call it Santa's board. So we'll keep Santa's board in the crate. The other 3 come from the board shop ... after you beat Santa, those 3 boards become available. They show up in the shop, but it says ... complete winter dungeon to unlock." Decision: `docs/decisions/2026-12-19-boards-in-the-locker.md`.

**What changed (the earlier round, unchanged here but renamed)**
- The locker has a **Boards** tab (`BoardsTab`, `Crates.tsx`): the free three always, then your board keeper's boards, then your crate boards. Settings' board list is gone. "Not tradeable" under the free three and the keeper's boards.
- **Crate boards**: an item slot "board", never a worn slot; putting one on writes the shop's `equipped` "board" row with the copy's id.
- **Santa's Board** (the Christmas Board until Eric named it; item id still `christmas-board`): Mythic, Claus Crate only (Santa's Sleigh 10, Santa's Board 5, a Mythic 20, a Legendary 65), tradable although the crate's other items aren't. Christmas red over holly green (the pair Eric saw as A) in a frame of bulbs that twinkle. The Claus Crate's row and page say "Only Santa's Board can be traded".

**What changed (this round)**
- **The winter boards** (core `WINTER_BOARDS`): **Peppermint** (pair B; the director's name for the softer one), **Snow** (C) and **Cranberry** (D), each in its colors and the same string of lights, twinkling, as Eric saw them. The board keeper sells them last in his list, at a basic board's price (`SHOP.boards.basic`, 150). They never trade, like every keeper's board.
- **The unlock**: until the account has beaten Santa, their rows are greyed with "Complete the Holiday Dungeon to unlock" and the price button is disabled; the server refuses a buy with the same line (`buyItem`). Beaten Santa = the account's Claus Crate was granted (`clausCrateWon`; no new table): a held win counts once a person releases it, and an admin's test win never counts, as it never grants the crate. `clausCrateWon` is now one read (the grant's ledger op joined to the account's ledger id), never making a ledger id. The app sees it as the profile's new boolean `beatSanta` (GET /api/me; read beside the profile's other reads, no extra round trip).
- The locked rows' two-line hint is set a little tighter, so every row keeps its 58 px, locked or not (measured at every key size; e2e checks it).
- `canBuyBoard(board, { peak, santa })` replaces `canBuyBoard(board, peak)`; `reachLine` gives the winter boards' line. `CHRISTMAS_BOARD.palette` is gone: `CHRISTMAS_PALETTES` is keyed `santa`, `peppermint`, `snow`, `cranberry`.
- The town shop's art had palette keys for 12 boards; it has 15 now (`BOARD_KEYS`).
- Browser checks stand an unlocked account with `beatSanta(page)` (e2e helpers: the grant's ledger row through the local database's test route).
- Docs: the decision note, `docs/areas/shop.md` ("The winter boards"), `board.md`, `santa-match.md` (the grant also unlocks them); the internal handbook regenerated.

**Player-visible**: "Santa's Board" wherever the Christmas Board was named (item, crate odds, the Claus Crate's trade line, the Boards tab); three new rows in the board keeper's list, greyed with "Complete the Holiday Dungeon to unlock" until you've beaten Santa, then "A winter board" for 150 coins; bought, they're on your boards in their lights and in the locker's Boards tab ("Not tradeable").

**Checks changed (old → new)**
- `e2e/shop.spec.ts` "the Claus Crate (Dec 17)" (**a guard test**, for the Claus Crate never listed unowned; that check is unchanged; these edits follow Eric's rename): its row's and page's line "Only the Christmas Board can be traded" → "Only Santa's Board can be traded"; the reveal's name check "Christmas Board" → "Santa's Board".
- `e2e/board-colors.spec.ts`: the keeper test's walk-in moved into `atKeeper` (same steps); its list 12 → 15 rows; new checks that the three winter rows are greyed with the line, disabled, and as tall as Walnut's row. New test "the keeper's winter boards (Dec 19)" (an account that has beaten Santa buys Snow, puts it on, its preview in its lights, "Not tradeable" in the Boards tab). "the Christmas Board" test → "Santa's Board" (its name in the Boards tab and the All tab).
- core `crates.test.ts`: "the Christmas Board" block → "Santa's Board" (its name; the palette pick `CHRISTMAS_BOARD.palette` "A" → its colors fixed to that pair; the trade line); new block "the board keeper's winter boards" (their ids, colors, lights, price, never trade; sold only once Santa is beaten, whatever the rank; the line).
- app `town-shop.test.ts`: "his twelve boards" → fifteen (names, prices); the guest line checked on the non-winter boards (a winter board tells a guest how to unlock it); new test "the winter boards"; the stylesheet test checks a board with its own frame against its lights.
- server `board-buy.test.ts`: new "a winter board" (refused until beaten, whatever the rank; another account's win and a held win don't unlock; released, then bought at the basic price; the profile's `beatSanta`) and "a win straight to the crate unlocks them; no ledger id made".

**Stills** (`boards-santa-three/` on `claude/boards-locker-stills`): key-size sheets `sheet-keeper-locked.png`, `sheet-keeper-unlocked.png` (Snow bought and on), `sheet-locker-boards.png` (the free three, Peppermint, Snow on, Santa's Board); full screens `keeper-locked-phone/laptop.png`, `keeper-unlocked-phone/laptop.png`, `locker-boards-phone/laptop.png`; a 50 v 50 board in each winter board, `match-<board>-phone/laptop.png`. Script: `stills.spec.ts`.

**Lane**: full (the shop, an account's unlock). Locally: typecheck; every unit test in core, app and server (7,705); `board-colors.spec.ts`'s keeper, winter and Santa's Board tests (phone and desktop) and the Claus Crate shop test.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
