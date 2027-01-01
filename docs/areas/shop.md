# The shop, crates, the inventory and the icon builder

Lane: `item-builder` (crate items and shop cosmetics; its checklist for adding a crate item is in
`.claude/agents/item-builder.md`). The icon builder sits in the profile (`hub`).

## How it works today

- **The Inventory was the locker until Dec 30** ([decision](../decisions/2026-12-30-inventory.md)): players read Inventory everywhere; the code, its keys, `/api/locker/*` and stored data keep the old name. A computer's side menu opens it directly.
- **No shop for guests where sign-in is set up** (Dec 2; since Dec 14, [2026-12-14-guests-bosses-only.md](../decisions/2026-12-14-guests-bosses-only.md)): the shop icon, the side menu's Shop & crates, the profile's Open inventory and its coin line, and Settings → Purchases show greyed and open the sign-up prompt (so does your pawn, in color); the guest gate refuses a guest every route under `/api/shop`, `/api/locker` and `/api/buy` (reads too), with the sign-up line.

- **Nothing here changes how a match is played or scored.** Everything is cosmetic.
- **Its kill switch** (`PAUSE_SHOP`, [ops.md](ops.md) "Kill switches"): while it's set, the Shop and Crates tabs say
  "The shop is resting for a bit. Back soon." and the server refuses getting items and opening crates; the inventory
  (wearing what you have) stays. Buying coins has its own switch, `PAUSE_PAYMENTS` ([payments.md](payments.md)): `PAUSE_SHOP`
  doesn't stop it.
- **The shop** (`core/shop.ts`): God King effects (the color of his bolts, beam and halo; one is always on, Holy
  Light the free starter) and chat packs (not equipped: you use every pack you own). Prices in coins (God King effects `SHOP.godKing`, 300-400; chat packs `QUICK_CHAT.packPrices`, 100-150; both since Nov 18); `SHOP_FREE` is
  on (its items are free: "Get · Free"; the "free while we test" note is gone since Nov 9). The pawn hats it used to sell are Beta crate items now (Oct 11, 2026); the shop
  is kept for God King packs and, later, things like boss and attack animations.
- **An item newer than the open page** (an update while it's open, [2026-12-24-updates-under-open-pages.md](../decisions/2026-12-24-updates-under-open-pages.md)): a
  crate, the Forge Crate and the Welcome Chest say "Reload to see your new item.", with Reload in Done's place; each one's reveal shows by itself after it. A champion's window has Reload in Buy's place, the capsule's in Open's.
- **The Welcome Chest** (Dec 23, behind `TUTORIAL.live`; [2026-12-23-welcome-chest.md](../decisions/2026-12-23-welcome-chest.md)): for finishing all five tutorials, once an account ever:
  a random item a slot, never a ride, never tradeable or forged. No table: its one op, `welcome-chest:<ledger id>`, is its state. `/?chest=earned` opens it on a test server.
  Since Dec 26 ([2026-12-26-welcome-chest-prizes.md](../decisions/2026-12-26-welcome-chest-prizes.md)) one item is always Legendary or Mythic (core `chestSure`, rolled first over every slot's items; the other slots roll
  as usual; `chestChance` is each item's exact chance, on the page), and a random champion comes in the same op, `no_trade`, by the capsule's roll, list and odds window (`champion-tab/OddsPop.tsx`), shown last with
  the capsule's opening. All owned: the items alone. `WELCOME_CHEST.sureItem` and `.champion` turn each off.
- **The tutorials' free crates** (Dec 27; [2026-12-27-tutorial-crates.md](../decisions/2026-12-27-tutorial-crates.md), [tutorial.md](tutorial.md)): any crate a bonus can be, each equally likely (core `tutorial-crate.ts`), no key, no bonus.
  The copy's `crate` is `tutorial:<crate id>`, which the trade and forge rules refuse (`isTutorialCopyCrate`): anything new that reads a copy's crate asks it too.
- **The inventory's All / Tradeable / Not tradeable row** (Dec 23): over the items, on every tab that lists items (Boards and Champions have their own choices there); not remembered.
- **Friend trades** (Dec 16, built with `TRADES.enabled` off: only admins trade, both sides; [2026-12-16-friend-trades.md](../decisions/2026-12-16-friend-trades.md);
  core `trades.ts`, server `trades.ts` and `trades-api.ts`; the screens: Eric's pick, option A of the mockups on branch `stills/friend-trades`, built Dec 16,
  [2026-12-16-friend-trades-screens.md](../decisions/2026-12-16-friend-trades-screens.md)):
  two friends move inventory copies, a trade both ways or a gift one way (one side empty; the other still has to accept it). Selling items for
  money isn't allowed ([Dec 25](../decisions/2026-12-25-no-selling-items.md)). Kept on the server (`trades`, `trade_items`), so it works whether the friend is online or not: up to `maxItems` (6)
  a side; every change makes a new version and clears both Ready and both confirmations; both Ready, each confirms that version, and the
  second confirmation moves every copy in one batch (ledger.ts `moveCopiesStatements`, op `trade:<id>:<version>`: a leg out of the giver,
  a leg into the receiver, guarded on each copy still its giver's, the trade's version, both Ready, the other's confirmation, still friends,
  neither closed nor banned; worn copies taken off; `items.got_at` set). A copy that moved meanwhile moves nothing and is taken out of any
  other open trade. Holds (core `traderHold`, `copyHold`; an admin skips the device, way-in and new-account waits while the switch is off): a confirmed email on the account (`users.email`; one typed and not confirmed doesn't count), a device signed in `sessionHours` (72), no email or
  Google added in `wayInDays` (7, `users.way_in_at`), an account made `newAccountDays` (7) ago (these waits run at once: the one that ends last counts), coins not below zero (the hold's line; to the
  friend it's only never Ready, `isReady`; the move's batch checks both wallets: [Dec 25](../decisions/2026-12-25-trades-before-opening.md)), a copy that came after a coin purchase waits `boughtDays` (30) from it, a traded copy
  waits `receivedDays` (7), an account on a payments hold can't trade (Dec 23: `TRADE_LINES.accountHeld`; the other player isn't told why). Never: admin copies, anything core welcome.ts `tradeable` refuses (the Welcome Crate's ride, HunChess rides, the
  Weekly Cup chest's item), a crate in `lockedCrates` (the Claus Crate's, Dec 17, but an item in `lockedCratesExcept`: its Santa's Board, Dec 19), what came to an account, or what it used a forge on, from its beta tester's coins on (the grant's ledger row: `coinsGivenAt`), residents; coin-shop items, coins, crates, keys and tokens aren't copies. An account
in fair play's review or pool trades like anyone until a ban (the pool is quiet: no gate or line only it meets; the delta review of #1438).
Once the switch is on, an admin trades only with admins (an admin's inventory can make free copies: the review of #1438, M1). **Before an
account comes off ADMIN_EMAILS, delete it or clear its inventory**: the copies it made as an admin would become tradeable. Unfriending or blocking cancels the pair's open trade (and none opens as it happens, nor with an account being deleted), and a trade shows the other's
inventory only while they're friends. Both sides' open trades count toward `openPerAccount`. Open trades
  end after `openHours` (72) unchanged; records go after `keepDays` (400) (`pruneTrades`, the 15-minute schedule). Routes: `GET/POST
  /api/trades`, `GET/PUT /api/trades/ID`, `GET /api/trades/ID/pulse` (an open window's one-row check: read the trade again only when its
  version or last change moves), `POST /api/trades/ID/ready|confirm|cancel`; changes have their own burst limit
  (`CAPACITY.rateLimits.trades`). **Belgium** (`TRADES.noCrateBuying`): coins don't buy crates or crate keys there (`/api/shop/crate`,
  `/api/shop/key` answer `TRADE_LINES.noCrateBuying`; the Handbook's Crates and the terms say so).
  **The emailed check** (Dec 25, [2026-12-25-trade-check.md](../decisions/2026-12-25-trade-check.md); core `checkNeeded`, server `trade-check.ts`): after `checkEvery` (18) copies received in `checkDays` (7),
  counted from the ledger since the last check passed (a reversed one doesn't count), an account enters a code emailed to it before a trade brings it more. Asked at its offer, Ready, confirmation and in the move's
  batch; giving never waits, and the friend sees only Not ready. A move that uses the count up clears the receiver's Ready, and both confirmations, on their other trades it now holds (`clearHeld`); `check.sent` says a code already out still works (the card opens on it). `POST /api/trades/ID/code|check` (`code-mail.ts`, sign-in's sender and limits, its own `email_codes` row); the card is `components/TradeCheck.tsx`
  (scenes `trade-check`, `-sent`, `-wrong`, `-done`); `trade_checks` keeps each one, and the Payments tab lists accounts with `checkListed` (2) in `checkListDays` (30).
  **The screens** (`components/Trade.tsx`, `trade.css`, a chunk of their own since Dec 24; app `trades.ts`): the friend's profile has **Trade** under Challenge and the friend
  button (greyed until you're friends; shown only where trading is open to you), with the count of their trades waiting for you (core
  `tradeWaiting`); the same count joins the Friends badge (`friendsBadge`) and their row in Friends. Trade opens the trade page as a page
  layer over the profile, in the shop's frame and the Inventory's gold: on a computer the middle column (the side menu and the right column
  stay), on a phone the whole screen. YOU GIVE and <NAME> GIVES side by side, each with its Ready, in fixed slots; your inventory under them,
  where a tap puts a copy in or takes it out (each side adds only its own); a copy that can't go in stays in place, greyed, with "Tradeable
  <day>" or "Can't be traded" over its picture's foot, never its name (admin copies too), and a tap says why (`whys`, `heldWhy`). The line under the sides says when
  the friend has no confirmed email or hasn't pressed Ready (`pageLine`), never another reason. Both Ready: "Check your trade" lists what each gets, "Trades are final.", Back (un-Ready)
  or Confirm; a gift reads "Gift to <name>" / "Ready to send" / "Send gift", and the receiver's "A gift from <name>" / "Accept gift". The page
  asks `GET /api/trades/ID/pulse` every `TRADES.pollMs` and reads the trade again only when it moved; each change tells the other's app at
  once (the live line's inbox). The Handbook's **Trades** section and the terms' lines show once `TRADES.enabled` is on (only what's live).
  Scenes `trade`, `trade-final`, `trade-gift`, `trade-why` (scenes.ts) for the sizes page and `key-sizes.mjs`.
  **Reversing a trade** (Dec 17; the Handbook and the terms promise we can put items back and ban the taker;
  [2026-12-17-trade-reversal.md](../decisions/2026-12-17-trade-reversal.md); server `trade-reversal.ts`): an admin tool on the Payments tab
  ([payments.md](payments.md)). Each account's page there lists its trades (the newest 50), each with its page,
  `/admin/payments/trade/<id>`: both sides (each with their Fair play case, where Ban is: reversing bans nobody), each copy with its
  etchings, who gave it, who got it, who has it now and what Reverse does. A copy goes back to its giver when the account that got it still
  holds it; the rest stay, with why (deleted since; with its giver already; with someone else now, with a link to the later trade to reverse
  first; its giver's account deleted). Reverse needs a reason, asks first, and moves every copy that goes back in one ledger op
  (`trade-reversal:<trade>:<request id>`, `moveCopiesStatements`, guarded on each copy's holder: the same form twice moves once, a second
  press moves nothing more, and a copy that moved after the page was read stops the whole reversal), takes worn copies off and out of
  open trades, and logs the admin and what moved on both accounts (`payments_log`, action `reverse trade`). Greyed with why when nothing
  can go back or the trade never went through. Returned copies wait `TRADES.receivedDays` to trade again. Trades carry no coins, so none
  move back. Since the outside review (Dec 17): **why is the admins' alone** (the log's `reason` column, shown on the admin pages, never
  in either account's "Download my data", gone from a deleted account's kept row); **each side's count** ("Ann gets back 0 of 1; 1 can't
  come back now. Bo gets back 1 of 1.") is on the page and in the confirm, with **a warning when the reversal is one-sided** (`sideTallies`,
  `oneSided`: one side can't get a copy back while the other still gets its own); a copy moved on more than once names its newest later
  trade to reverse first, with the rest; "Reversals" lists a reversal once even after a side deletes its account (grouped by admin, detail
  and day, not `DISTINCT` over the time).
- **Given by us** (Dec 31, `control-acts.ts`): an item the Control Room gives has `crate` "gift" and, unless ticked, `no_trade` (the trade window says "We gave you this, so it can't be traded.", and a given crate's reveal "Not tradeable"). A given crate is stored as `gift:<id>` beside the ordinary ones: it opens after them and before bonus ones, and what comes out has `no_trade`.
- **Scoresheets' screens** (Dec 17, part 2): the Inventory's tile carries a mark on a copy with etchings, which never stacks; its preview
  shows the Scoresheet plate; a crate's reveal shows its etching; each crate's odds panel has an "Etchings" row. [scoresheets.md](scoresheets.md)
- **Scoresheets** (Dec 17, part 1 of 4, behind `TRACKERS.enabled`: admins only; [scoresheets.md](scoresheets.md)): etchings on a copy
  that count what its owner does in games. The Forge (`POST /api/shop/forge`, 500 coins, earned first, a random tier) and its use
  (`POST /api/locker/forge`); a crate or boss crate opening's forgeable item (Legendary, Mythic, rides, top-spin wins; never Welcome or
  HunChess rides, the Cup's chest item, admin or residents' copies) has a 25% chance of its own etching, stored with it (`etching` in the
  open's answer). Etchings go with the copy in a trade and on deleting it; a forged copy waits 30 days to trade, and an `items.no_trade`
  copy never trades (`copyTradeableAt`). No screens yet.
- **Item returns** (payments PR 9, Dec 2; [payments.md](payments.md)): an account may return 2 coin shop items in all, for life, each for
  the coins it cost (Purchases → Item returns). A returned item can be bought again: the buy's ledger op is `shop:<ledger id>:<item>`,
  then `…:r<n>` after its n-th return (purchases.ts `shopOpId`; accounts.ts `buyItem`).
- **Earning coins: play coins** (Nov 25; [2026-11-25-play-coins.md](../decisions/2026-11-25-play-coins.md); the payments design's
  section 6, PR 2 of its build): every counted game pays coins with its XP, the same rules and the same batch (`PLAY_COINS` in
  settings.ts, core's `play-coins.ts`, server `play-coins.ts` via `xp.ts grantXp`; the storage and guards: [accounts.md](accounts.md),
  "Play coins"). 1.8 a counted minute (at most 54 a game) until 300 an XP day; a bonus past that for a win 15, a ranked draw 5, a
  50 v 50 team's top 3 +10, Squads 1st 40, 2nd 25, 3rd-4th 15, 5th-8th 5, paid by the day's steps (full, half, a quarter, none past
  550 earned): 600 a day at most. Solo: none from Dec 3 (`SOLO_PAY`, Eric's option 2: a game on your device, a Boss Battle party, a
  boss raid on your own; [2026-12-03-solo-pays-little.md](../decisions/2026-12-03-solo-pays-little.md)), and since Dec 5 up to 30 a day,
  all these games together, by their minutes with no bonus or boost; the strip says so with an (i) ([2026-12-05-solo-coins-small.md](../decisions/2026-12-05-solo-coins-small.md)); an online
  game that rested on one device's word otherwise: the minutes XP paid under its solo cap, no bonus. Ranked's and Squads' own coins are gone (Squads'
  crates stay). **The coin strip** (Nov 25, PR 3; [2026-11-25-coin-strip.md](../decisions/2026-11-25-coin-strip.md);
  `components/CoinStrip.tsx`, timings `END_SCREEN.coins`, the view core's `coinStripView`): every end screen with an XP box shows the
  game's coins in one place, right under the XP bar, its width and height from the first paint. After the XP fill, coins drop into a
  pile (one a 5, at most 10), "+52" rolls like a gas pump, the parts show as the count reaches them ("Play +27 · Win +15"), "PLAY TODAY
  186/300" (or "300/300 · FULL"); `clawCoin` per landing, `sell` at the end; a tap or reduced motion: the end at once. No coins: greyed,
  with why (`COIN_NONE_LINES`). Ranked's and Squads' coin lines are gone. The 1 v 1's computer column has the compact strip (44 design
  px, two rows, at the column's scale); a computer's boss result scales its whole column with a short window so Play again and Home stay
  whole ([2026-11-25-coin-strip-fit.md](../decisions/2026-11-25-coin-strip-fit.md)). Tests: `e2e/xp.spec.ts` ("the coin strip under the XP box",
  the test game's, 320 px), `e2e/perf.spec.ts` (the end screen on a slow phone), core `play-coins.test.ts`. The day's table by player and hours: `reports/coin-report.md`
  (`npx tsx packages/sim/scripts/coin-report.ts`, from the settings). The FAQ's "Coins" (in "XP and levels") follows the settings.
- **The coin boost and the Crate Bonus** (Nov 26, PR 4; [2026-11-26-coin-boost.md](../decisions/2026-11-26-coin-boost.md); `COIN_BOOST`, `LEVEL_CRATE_BONUS`; core and server `coin-boost.ts`; storage and guards: [accounts.md](accounts.md), "Quests" and "Play coins"): a daily quest finished drops a Coin Boost Crate 4% or a Crate Bonus 4%; never sold. The crate opens free in the Crates tab (`POST /api/locker/boost`; `components/BoostCrate.tsx`, placeholder art `BoostArt.tsx`): 2.5x coins over 120 minutes of games that pay play coins (base coins toward the day's caps; another crate adds 120, never stacks; each game uses the minutes that earned its play coins, so the game reaching the day's 300 uses only part of its own, and at least `COIN_BOOST.minGameMinutes`, 5). The Crate Bonus doubles the crates of the next 5 paying levels. Shown: the Crates tab's two lines ("Coin boost: x2.5 coins · 95 min of play left", "Crate bonus: 4 level-ups left", greyed while off) and the crate's row and dialog, the reward card ("Coin Boost Crate!", "+2 Winter Crates (Crate bonus)"), the strip's "x2.5 BOOST · N MIN LEFT" badge and "Boost" part. Tests: core and server `coin-boost.test.ts`, `e2e/shop.spec.ts` ("the coin boost in the Crates tab").
- **The board keeper's boards** (Dec 12, the town shop's room: [town-square.md](town-square.md); core `boards.ts`): 7 rank boards, 5 basics and
  (Dec 19) 3 winter boards, shop items in the "board" slot (`board-<id>`). Bought through `buyItem` at `SHOP.boards` (basic 150, rank 400), always for
  coins; a rank board once your profile's peak reached it (`peakTier`); short of coins a 402 with its line. The ones on your boards (Dec 30) are the `equipped` rows in slots "board", White's, and "board_b",
  Black's: a board, `random`, or `none` (Black's only: a free one); no "board_b" row means the same as White's, which is how every board from before Dec 30 is on for both. `ShopState.boards`, `POST /api/shop/board {place, item}`
  (`accounts.ts setBoard`); an app from before reads `ShopState.board` (White's, null for Random) and its `/api/shop/equip` and `/api/shop/board-off` set both. They win over the device's free picks (`prefs.ts setAccountBoards`). The inventory's
  Boards tab lists your boards after Classic, Green and Classic Gold (Settings did until Dec 19). Tests: server `board-buy.test.ts`, app `town-shop.test.ts`, e2e `board-colors.spec.ts`.
  - **The winter boards** (Eric, Dec 19; [2026-12-19-boards-in-the-locker.md](../decisions/2026-12-19-boards-in-the-locker.md); core `WINTER_BOARDS`,
    last in his list): Peppermint, Snow and Cranberry, Santa's Board's three other color pairs in the same lights (twinkling), at a basic board's
    price, never tradable. `unlock: "santa"`: sold once the account has beaten Santa, which is its Claus Crate granted (server `locker.ts`
    `clausCrateWon`, one read of the grant's ledger op; a held win counts once a person releases it, an admin's test win never). Until then
    their rows are greyed with "Complete the Holiday Dungeon to unlock" (state `dungeon`, set tighter so the row keeps every row's height) and
    `buyItem` refuses them with that line. The app reads the profile's `beatSanta` (GET /api/me). Browser checks stand an unlocked account with
    `beatSanta(page)` (e2e helpers: the grant's ledger row through the local database's test route).
- **The inventory's Boards tab and crate boards** (Dec 19, [2026-12-19-boards-in-the-locker.md](../decisions/2026-12-19-boards-in-the-locker.md)): the
  board picker moved from Settings to the inventory (`BoardsTab` in `Crates.tsx`): the two places, White and Black, with Both between them (`BoardPlaces.tsx`, on the keeper's card too; Dec 30), then Random, the free three (this device's pick, never sent), the
  board keeper's boards you own, then your crate boards, one each. The free three and the keeper's say "Not tradeable" (core `boardNeverTrades`);
  a crate board trades as its copy does. The tabs are three rows of three on a phone and a tablet across (one row of nine places wider; Champions, Dec 21); the secret Outfit tab takes
  the ninth place. A **crate board** is a crate item in slot "board" (core `ItemSlot`; never a `WornSlot`, so never in `ITEM_SLOTS`, a look or
  `equipped_items`): its colors and frame in core `boards.ts` `CRATE_BOARDS`, its tile art in `Items.tsx`. Putting one on writes the same shop
  `equipped` row as a keeper's board, naming the copy (server `equipItem`; `shopState` reads the copy's item in the same read, so a copy traded or
  deleted is off). A trade, a reversal or an inventory delete takes its rows with the copy (Black's becomes `none`), in the same batch, scoped to the giver (ledger.ts
  `moveCopiesStatements`, `deleteItems`; Dec 21), so a copy traded back comes back off; rows left before then go at the schema run
  (`STALE_BOARD_ROWS` in `AFTER_COLUMNS`, until a later PR drops it). Putting a copy on (a board or a worn slot) checks it's yours in the
  statement that writes the row (inventory.ts `wearCopy`), so a trade landing mid-equip leaves none; a coin item's row checks `inventory` the same way (`equipItem`), so an item return mid-equip leaves none (Dec 21). While your account loads, the inventory opens at once with its frame, tabs and the
  Boards tab's free three (`LockerLoading`, Dec 21); the other tabs show the loading view until it comes. A free board picked then is kept and saved once it loads, so the load never puts the account's board back (`boardWanted` in `account.ts`: every board save goes one at a time, the latest pick last, and shows until its own answer; Dec 21). Its inventory tile says "On", its reveal's button "Put on", its preview shows the board. Never forged (`ForgeBlock`
  "board"), never hidden by an outfit. The one so far: **Santa's Board** (the Christmas Board until Eric named it, Dec 19; item id still
  `christmas-board`; Mythic, `only: "claus-1"`, one color "Red & Green"): Christmas
  red light squares (#e0483f) over holly green (#1f5f36), 1.9:1 apart for color-blind players, warm white dots and coordinates, in a frame of
  still bulbs, red, green, yellow, blue and warm white, on a thin wire (an SVG cut 20 from each side, `--sq-edge-slice`, its sides repeated
  `round`, fifteen bulbs a side; its sides 1.4 times the usual width on a small board, `--sq-edge-scale`, never past 10 px; its top and bottom
  the usual room, as a line of text sits just above the board). Its colors are core `CHRISTMAS_PALETTES.santa` (the pair Eric saw as A; B, C and D
  are the winter boards above). Its lights **twinkle** (`CHRISTMAS_BOARD.twinkle`): two layers over the
  frame with its exact cut (styles.css `.hb-container::after`, `.hb::after`, the latter sized to `--board-width`), each holding a few bulbs
  drawn off, fade in and out on uneven cycles (11.3 s and 7.9 s, two dips each): opacity only, on the compositor; off under reduced motion.
  Measured on the slowed phone's long boss battle (`@perf`): no change in frames, style work or layouts.
  Tests: core `crates.test.ts` ("Santa's Board", "the board keeper's winter boards"), server `board-buy.test.ts` ("a crate board", "a winter
  board"), app `town-shop.test.ts`, e2e `board-colors.spec.ts` (the keeper's list, "the keeper's winter boards", "Santa's Board").
  Each bought board has a frame just outside the squares, under everything (core `boardFrame` as `--sq-edge`, styles.css `.hb-board::after`
  at z-index -2 in the board row's layer, under the timer and eval bars; the board keeps its size; the list's `.bk-swatch` too). The free three have none. The Gold and Paragon Boards take main's
  gold and green mark colors (arrows, highlights, the boss glow).
- **Buying with coins is one transaction** (`buyItem`, one D1 batch: all of it or none): the item goes in only if the
  coins are there (an item owned by then fails the batch), and the coins come off with it, so two taps or two devices
  at once never charge twice or take the coins below zero (`docs/decisions/2026-10-16-atomic-shop-purchase.md`). **Earned coins go first** (Nov 26, payments PR 5; [payments.md](payments.md)): the spend goes through
  `applySpend` (purchases.ts), which takes earned coins and then the oldest bought coins in the same batch, guarded on what it read and
  planned again once if something changed meanwhile ("That didn't go through. Try again." if it changes twice). Coins bought with money
  (through Stripe since PR 8, Dec 13: admins' test payments only until `PAYMENTS.live`) are a balance of their own in the ledger, beside the wallet's coins.
- **The tabs' backgrounds** (Dec 13, [2026-12-13-shop-locker-backgrounds.md](../decisions/2026-12-13-shop-locker-backgrounds.md)): the Crates tab's soft fade and checks in each tab's own colors: Shop mint to peach (`.crates-bg-mint`), Inventory sunrise gold (`.crates-bg-gold`), Crates its own; each darker in dark mode. Shop.tsx's empty `.area-backdrop` paints them. **Off** (`SHOP_COLORS` in settings.ts; the tabs since Dec 22, every crate page and the trade window since Dec 25, [2026-12-25-plain-backgrounds.md](../decisions/2026-12-25-plain-backgrounds.md)): they show the page's own color (`.crates-bg-plain`).
  On a computer the backgrounds fill the frame's whole middle, from the side menu to the right column, and no further (Dec 13, [2026-12-13-shop-bg-sides.md](../decisions/2026-12-13-shop-bg-sides.md); Dec 14, [2026-12-14-shop-bg-full-middle.md](../decisions/2026-12-14-shop-bg-full-middle.md)): the side menu and the chat keep their color. Their fixed layer's left and right are `--fd-menu` and `--fd-rail`; the e2e check is the last test in `e2e/town-desktop.spec.ts`.
- **The price you saw is the price you pay** (Dec 22; [2026-12-22-price-shown.md](../decisions/2026-12-22-price-shown.md)): every coin buy (since Dec 23 the Forge's, the boards' and the effects' too) sends the
  price shown (account.ts `priceNow`). Another than the server's own: a 409 with the price now (accounts.ts `otherPrice`), nothing charged, and the page shows that one from then on. The refusal carries every
  price (core `shopPrices`, Dec 24), so a crate with its key and the coin packs' crates are right after a sale starts or ends too, and the ribbons and the "50% off" line show only over a
  price struck through (account.ts `discounted`). No price sent (a page from before): 409, `PAGE_TOO_OLD`. A new
  coin buy goes through `buyInShop` and `otherPrice`. Tests: `champion-shop.test.ts`, app `key-buy.test.ts`, `e2e/champion-shop.spec.ts`.
  Known, for when a sale is planned: a buy whose answer was lost, asked about again after the price changed, shows the new price in its "bought" window, not the one it was charged.
  Known, too: Buy stays grayed for a player short of the page's old price when a sale starts, until a reload (no buy is sent, so none is refused).
- **The Crate Key for coins** (Dec 3, the economy review's first change; [2026-12-03-keys-for-coins.md](../decisions/2026-12-03-keys-for-coins.md)):
  the first card that sold. Its price opens `BuyPop` (Shop.tsx; `KeyPop` until Dec 13): "Buy a Crate Key for 100 coins?" Buy / Cancel (short: "You need N more
  coins.", Buy grayed); bought, the coins drop and it says "Added to your keys." and how many you have, with Go to Crates / Done. Server: `buyKey`
  (accounts.ts, `POST /api/shop/key`): core's `keyPrice()` (never `SHOP_FREE`), `applySpend`, op `key:<ledger id>:<request>`; short is a 402.
  `buyCrateKey` keeps one request id until the server answers (`asked` in account.ts, not the pop-up): after a lost answer it says "We
  couldn't reach the server. Tap Buy to try again.", reads the coins again, and the next buy, from this pop-up or a reopened one, is the same
  buy (`test/key-buy.test.ts`, shop.spec "the Shop tab's page"; #1218's reviews, M1 and D1). A refusal (4xx) makes the next buy a new id.
- **Crates and the bundle for coins** (Dec 13; [2026-12-13-crates-for-coins.md](../decisions/2026-12-13-crates-for-coins.md)): the same pop-up (`BuyPop`) on the Boss,
  Winter and Beta cards and the bundle, its odds under the question (core's `offerLine`); `POST /api/shop/crate {offer, request}`, `buyShopCrates`: core's `offerPrice`,
  op `crate:`/`bundle:<ledger id>:<request>`, the roll (`rollShopBoss`, `rollBundle`) stored as its legs, so a retry answers it. Each offer keeps its own request id
  (account.ts `buyInShop`). What each card sells: `SHOP.cardCrates` (none for HunChess yet: "This crate isn't out yet."). Tests: server `crate-buy.test.ts`, shop.spec "crates and the bundle".
- **The blue buy pop-up** (Dec 13; [2026-12-13-blue-buy-pop.md](../decisions/2026-12-13-blue-buy-pop.md)): `BuyPop` and `ShopPop` are the crate screens' blue
  window (`ff-window locker-dialog`, as `RewardBox` and `TokenBox`). A buy shows the item's name, its card's art, a line in a four-line box, the rows (your coins,
  price, after; bought: your coins before, price, your coins now; short: after is a dash), what it gives (`offerLine`; none for the key) and ▶ Buy / ▶ Cancel
  (bought: ▶ Go to Crates / ▶ Done). Bought says "Added to your crates." (the bundle: "…crates and keys."; the key: "Added to your keys.") and what you got (not for a crate its title names). No
  animation but the bundle's drop; one size through every step (shop.spec measures the crate's, the key's and the bundle's). CSS: `.shop-pop*` in styles.css.
- **A buy's odds** (Dec 23; [2026-12-23-buy-odds.md](../decisions/2026-12-23-buy-odds.md)): under the coin rows, every random buy shows its odds by rarity (a champion's:
  its colors), the rarest item's chance, a crate's bonus item, a crate with its key in coins, and dollars only while coins are sold (`PAYMENTS.live`; tests: `?coinsales`). The facts are
  `components/buy-odds.ts`, from core's `offerOdds`, `keyOdds`, `crateAndKey`, `centsForCoins` (the cheapest packs that cover the price); `BuyOdds.tsx` draws them, and the blacksmith's window uses its rows. Chances show one place from 1% up and two under it (the Handbook's are exact). Tests: app
  `buy-odds.test.ts` (against the Handbook's table and the real rolls), shop.spec "crates and the bundle".
- **The bundle's drop** (Dec 21; [2026-12-21-bundle-drop.md](../decisions/2026-12-21-bundle-drop.md)): bought, the bundle's art box (196 × 124 at every step) shows
  `BundleDrop` (components/BundleDrop.tsx; timings `BUNDLE_DROP`): the crates it gave, in their own art, fall onto a stack (a Mythic Crate on top) with the crate
  opening's landing sound, then the 3 keys fan in and the words fade in, about 2.1 s. Web Animations on transforms and opacity, started two frames after its sounds
  are made (warmed as the pop-up opens); reduced motion: at rest. Scene `bundle-bought` (`&crates=`, `&crates=ask`); tests: shop.spec, perf.spec "the bundle's drop".
- **The day's coins** (Dec 3, the money review's section 3; [2026-12-03-coins-day.md](../decisions/2026-12-03-coins-day.md); ledger.ts
  `coinsDay`): with the daily ledger check, one line in the Workers logs, `"ops":"coins"`: the XP day just ended, its coins made by reason
  (`minted`, `mintedTotal`) and taken away by reason (`spent`, `spentTotal`: the coin shop, crate keys, refunds' and chargebacks' take-backs, erases).
  A guest's merge (until Dec 14) shows on both sides. A farm shows there within a day.
- **The daily ledger check** (`ledgerCheck`, the 15-minute cron at 09:00 UTC, [ops.md](ops.md)): each account whose balances and ledger
  disagree, in full in the Workers logs (`"ops":"ledger"`: user, ledger id, each asset's difference), one error on /admin/ops and, since Nov 28,
  a line under ops:report's "Needs attention" ([2026-11-28-ledger-check-unseen.md](../decisions/2026-11-28-ledger-check-unseen.md)). Without the
  logs: its own difference queries (`differences`, ledger.ts) as SELECTs through `wrangler d1 execute hunchess --remote`. Until the backfill
  runs (shelved Nov 7), it finds the 4 accounts holding rows from before the ledger (Oct 4 to Nov 6 07:04 UTC).
- **The inventory layer** (Nov 22; [2026-11-22-inventory-layer.md](../decisions/2026-11-22-inventory-layer.md); `InventoryLayer` in `components/PageLayer.tsx`, the page layer Chess Town's side menu pages use on a computer too, [town-square.md](town-square.md)):
  the same `ShopScreen` (opened on Crates) in the shop page's own frame (it looks the same as from the main menu; on a computer the
  same middle column, without the side menu and chat rail, whose links would leave), opaque, over whatever screen you're on, from the end screen's reward card ("Go to inventory"), so
  you stay in a Battle Tower run or a party. Opening crates and equipping work in it as on the page. Back, Escape or the phone's back
  gesture close it (one history step of its own: App.tsx's popstate asks `layerTakesPop` first); no key reaches the screen under
  it (a capture-phase guard), and the pop-ups inside it (the delete dialog, the gambling warning, the shop's note) take their own Escape
  in the capture phase too. Its opener owns it: when that screen goes, so does the layer.
  A window over the shop covers the side columns too (`styles.css`, `.fd-center:has(…)`): a new kind of window adds its class there.
- **The coin count at the shop's top is a button** (coin, count and "+"; payments PR 7, Dec 2): it opens the coin screen (Play to earn,
  the coin packs, the notes). How it works: [payments.md](payments.md), "The coin screen". Back from Stripe's page (`/shop?paid=…`, PR 8) the shop opens with it showing how the payment went.
- **The Champions tab** (Dec 21; [2026-12-21-champion-tab.md](../decisions/2026-12-21-champion-tab.md); `champion-tab/`, a chunk of its own): one random champion in a random color
  (`SHOP.champions.price`, the buy: "Champions for coins", below), "Show odds" (core `championOdds` with your own champions), and every champion but the God King standing idle, one at a time doing a
  move. A new champion shows up from his rows alone. A tap opens his preview: his six moves (`moves.ts`, from his battle animations and sounds; a strike's and a played move's effects are the battle's own, `effects.tsx`, on a board square beside him), his colors (any can be tapped to look at; one you don't have is dimmer and says "Unowned" where Use is, Dec 28), "Swap colors" and Use. Two a row on a phone and at 1024 to 1239 px; his window is one column at 1024 to 1299 px, or the friends panel covers it. It shows at
  once, every champion standing, and makes the pictures of their moves a few a frame after that (Dec 22; his longer moves as his preview opens); one loop (`figures.ts`) moves only the figures on screen and rests under a window or on a hidden page. Test: `e2e/champion-tab.spec.ts`.
- **The champion that's a prize** (Dec 27; core `SNOWMAN_PRIZE.champion`, `championShown`): the Abominable Snowman is never in `READY_CHAMPIONS`, and the tab stands him up only for an account that has him, or an admin (`champion-tab/odds.ts` `onShow`). [snowman-quest.md](snowman-quest.md).
- **Champions for coins** (Dec 21; [2026-12-21-champion-shop.md](../decisions/2026-12-21-champion-shop.md)): on sale since Dec 22 ([2026-12-22-champions-on-sale.md](../decisions/2026-12-22-champions-on-sale.md)). Core `champions.ts` rolls, each champion with a color left as likely as the next, then a color of his you don't have by its weight (Dec 28; [2026-12-28-champion-odds-equal.md](../decisions/2026-12-28-champion-odds-equal.md)); the opening shows the odds window's chance from just before (`chanceOfColor`) (`SHOP.champions`: the price, and `roll`, the ones on sale; empty, nothing is; settings.ts `READY_CHAMPIONS` is that list and the capsule's: a new champion joins both there), server `champions.ts`
  buys (`POST /api/shop/champion`: one ledger op per request id, `leg.champion`; two buys that roll the same: one lands, the other rolls again, uncharged; the buy sends the `champions` its odds are for, wear.ts `championRoll`, and others than those on sale, or none: 409, `PAGE_TOO_OLD`, nothing charged, and Reload in Buy's place, Dec 27) and wears (`/api/shop/champion-on`, on the account; it
  works while the shop rests). Tables `champions` (`no_trade` 1: never tradeable) and `champion_on`. The app: `champion-shop/` (the inventory's Champions tab, the colors and "Swap colors", the buy's window `ChampionBuy.tsx`, which waits for the opening's files before it pays, then `ChampionGot.tsx`: `ChampionOpen` with Use, or a plain window if that fails; `wear.ts`), then `champion-on.ts` gives the battle
  the one worn. Tests: `champion-shop.test.ts`, core `champions.test.ts`, app `champion-worn.test.ts`, `e2e/champion-shop.spec.ts`. A test server takes the buy's own `roll` (`?championRoll=ninja`).
- **The Welcome Champion Capsule** (Dec 21; [2026-12-21-champion-capsule.md](../decisions/2026-12-21-champion-capsule.md)): one free random champion per account, given beside the first Welcome Crate, opened from
  `WELCOME_GIFT.openLevel` on the Champions tab's card (`champion-tab/WelcomeCapsule.tsx`) with the shop's roll, odds window and opening. It draws from its own list, `WELCOME_GIFT.championCapsule` (empty: off), whatever is on sale (the same `READY_CHAMPIONS` for now). Server `champion-capsule.ts` (table `champion_capsules`,
  ledger `champion_capsule`): `POST /api/shop/capsule` opens it once (again: the same champion), `/shown` once it's watched, and the card goes. The champion is `no_trade`: whatever comes to trade champions asks core
  `championTradeable`. Tests: server `champion-capsule.test.ts`, `e2e/champion-capsule.spec.ts`.
- **The Shop tab's page** (Eric's mockup, Nov 9; [2026-11-09-shop-page.md](../decisions/2026-11-09-shop-page.md); `ShopPage` in
  `screens/Shop.tsx`). Every price but the HunChess Crate's sells (above); its shows the pop-up "This crate isn't out yet." (who may buy coins is decided on
  the server since Nov 26, `GET /api/buy`: [payments.md](payments.md)). Under the tabs (a sale's line first, while one is on): the **special
  offer** banner (dark with gold, same in both themes): "SPECIAL OFFER", **Crate + Key Bundle**, "3 Keys + 3 Random Crates", "Includes a
  chance at a [Mythic Crate icon] Mythic Crate.", its price pill; its art `BundleArt` (three mystery crates and three keys on a gold glow).
  Then the **cards** (2 a row on a phone, the page scrolls; on a computer 6 a row where their room is 540 px or more, a step smaller, 4 from 470, 3 from 370, else 2; each card's picture, name and price in its middle: Dec 2 and 22, [2026-12-02-layout-fixes.md](../decisions/2026-12-02-layout-fixes.md)): Boss Crate (`BossCrateArt`, "?" seal), HunChess Crate,
  Winter Crate (`WinterCrateArt`; "Gift Crate" until Dec 13), Beta Crate, Crate Key, each with art, name, one line and a price pill. **The discount**
  (`SHOP.discount`, 0 since Dec 3: no struck price never charged; `shopPrice` and `discountLabel` in `core/shop.ts`, whole coins, half up): a red "50% OFF" ribbon on every card
  and the bundle, the full price struck through beside the discounted one; at 0 no ribbons and no strike. **Limited items**
  (`SHOP.limited`, none since Dec 3: nothing rotates yet): a gold clock in the card's top-left corner; its tap opens "Limited: a rotating shop item. It leaves the
  shop when its time is up." (OK, Escape or a tap outside close either pop-up; nothing moves). Prices: `SHOP.prices` (full, in coins; Nov 18, the payments design's table 8: key 100, HunChess 50, Gift and Beta 75, boss crate 200, bundle 400; [2026-11-18-coin-prices.md](../decisions/2026-11-18-coin-prices.md)). The coin is
  `Coin` (components/Coin.tsx: a king's head on a boss-token-style gold coin, Nov 17), in the top bar, price pills and Buy buttons. **The Mythic Crate** (`MythicCrateArt`: purple and black, gold crown, the HunChess crate's glint tinted lilac;
  each of the bundle's crates `SHOP.bundleMythicChance` likely, with purchases) rolls since Nov 27: see "The Mythic Crate" below.
  `BossCrateArt({ boss })` lays a boss's token over the seal (for the inventory, not wired there yet).
- **Crates** (`core/crates.ts`): three series, **Beta Crate · Series 001** (listed first; it ships in batches, the plan
  is in the history: complete since Oct 14, 28 items: the Classics, the secret agent, the pirate, the ninja and a
  one-off Smiley Face) and
  **Winter Crate · Series 1**, and **Spring Crate · #1** (Dec 17, [the note](../decisions/2026-12-17-spring-crate.md)): Winter's odds, its tiers in
  Easter eggs, 17 items (3, 2, 2, 4, 3, 3). It is `only`: its items are in no other crate, so not in the Mythic or Forge Crate. Its Carrot
  Sword rolls its own colors (`CARROT_COLORS`, odds in `SPRING_CRATE.carrot`; `ownColors`), which `rollCrate`, `cleanLook`, admin copies and
  the drawing all keep. The Shop sells it (`spring`, the sixth card), so the bundle and the bonus crate can give it.
  Each lists its items once; an item's tier says where it is.
  Every drop rolls three things independently:
  1. **its tier**, which decides the item: the opening strip lands on a tier's box (Common to Epic, color-coded:
     Winter's presents, Beta's supply boxes), which opens to one of that tier's items evenly, or on **Transcendent** (called
     Fischer Random until Nov 24; still `FISCHER` / `fischer` in the code; its tile a prismatic crate, `TranscendentArt`)
     (Legendary and Mythic items only, by tier: Legendary 80, Mythic 20, shared evenly). Both crates: 40/26/18/14/2. (A boss crate's strip has a rider tile too since Dec 5: "Crate riders" below.)
     A tier with no items is left off the strip, and a test keeps every live crate's tiers filled;
  2. **its color** (red and yellow common, Pearl the rarest; some items roll a second color, and the Gift-Wrap Tube's
     second stripe color comes from its seed instead, `secondColor`, so it's never stored);
  3. **its purity**: 100% minus a "blemish" of 0–100%. What a purity draws is core's `purityLook` (Dec 5,
     [2026-12-05-purity-looks.md](../decisions/2026-12-05-purity-looks.md)): 90%+ shines; 80–89.9% sparkles (two still glints over
     the item, item-paint.tsx's `Sparkle`, twinkling only in `.ia-live`; "Sparkle" in a worn item's details); 25–79.9% is clean;
     0.1–24.9% has blotches over `20 × (25 − purity) / 25`% of the item; exactly 0% is one darker shade (blotched all over).
     `PURITY_LOOK.blemishes` (settings.ts) off: under 25% draws clean and exactly 0% draws polka dots (`dotsPath`). The roll, its
     odds and the crate page's purity chips don't change with it. The town's pictures draw neither the shine nor the sparkle.
  Crates are opened on the server, so nobody can make themselves a Pearl crown.
- **Crates need keys** (Nov 9, XP phase 2; [2026-11-09-xp-phase2-crates.md](../decisions/2026-11-09-xp-phase2-crates.md)): a series crate
  opens, for everyone (admins too), only with one of that crate held (`series_crates`, by series; ledger kind `series_crate`) and one crate
  key, in one ledger op ("You need a Winter Crate and a crate key to open it."). Crates come from the daily reward, every other level (1 and a key, `XP.levelCrates`: 2 until Nov 18; every level until Nov 20),
  some quests (a win quest's crate; the weekly's crate and key: [accounts.md](accounts.md), "Quests") and Squads' placements, all of the newest series (`XP.rewardCrate`); a crate held before (the wallet's old `crates`) became a Winter
  Crate as the inventory was read. A new account's first daily crate comes with a key (Dec 3, `XP.firstDailyKeys`, op `dailykey:<ledger id>`). The Crates tab shows each series crate's count and a padlock while it can't open; its Open is greyed
  without both. `?fischer=1` / `?shiny=1` only where `TEST_SWITCHES` is "1". Every 20th level's boss crate (every 10th until Nov 20) is picked in the Crates tab's
  "Boss crate choice" (`POST /api/locker/pick`; [2026-11-09-xp-phase2-boss-pick.md](../decisions/2026-11-09-xp-phase2-boss-pick.md)). It opens at its top, as
  every crate's page does (Dec 24).
- **The bonus crate opens itself** (Eric, Dec 23: "it automatically opens it right there. So there's never an opportunity for you to actually
  sell it"; [2026-12-23-bonus-crate-opens.md](../decisions/2026-12-23-bonus-crate-opens.md), over
  [2026-11-24-bonus-crate.md](../decisions/2026-11-24-bonus-crate.md); `CRATE_BONUS`, core's `bonus-crate.ts`): every series or boss crate
  opened has `CRATE_BONUS.chance` (25%) of a bonus item from any crate in `CRATES` or `BOSS_CRATES`, each equally likely (`bonusPool`: not the
  Welcome Crate or the champion capsule, which roll none either; not an admins-first boss's crate, except for admins). The server rolls the
  crate, its item and that item's etching in the open's one ledger op (`bonusOpening`: two item legs), so both items are in the inventory at once, a retry answers the same
  two (`openedItem`), and no crate or key is ever held. A bonus never rolls another. **Shown:** `BONUS.afterCardMs` after the first item's
  card, "BONUS!" with the crate over it (`BonusStage`, no button; nothing of it shows until its picture, the fonts, the light's masks and its sound are
  ready, then card and beam start in the same frame: [Dec 27](../decisions/2026-12-27-tutorial-crate-start.md)), then `CrateOpening` plays again with that crate; the end card has a tile
  for each item. Before "BONUS!", Wear wears the item, and Done and Open another bring the bonus at once. An opening left part way
  comes back to the end card with both.
  **Shown once, taken once (Dec 24):** a reveal that came back after a reload is cleared as it closes, so the next Open opens the next
  crate. An open, a claw play, a boss crate bought with tokens, a level's pick and a Coin Boost Crate keep their request id while the
  answer is lost (`postKept`, `packages/app/src/account.ts`): the next tap gets the first one's answer. Guard: `packages/app/test/kept-open.test.ts`.
  The words are `bonusOddsLine()`'s, its numbers from `bonusPool()`; while every one you hold of a crate is a bonus one from before, its page says so instead (`crates.bonusHeld`). Where `TEST_SWITCHES` is on, only when asked (`?bonus=1`, `?bonus=<crate>`, the
  "Bonus crate" box; `?bonus=0` or empty: none). **Bonus crates held from before Dec 23** stay: under their crate's id with a `bonus:` prefix, listed in
  `bonusCrates`, "You have 2 (1 bonus)", opened after the ordinary ones, and rolling no bonus.
- **Items** have a slot (head, face, skin, weapon, ride, outfit: `ITEM_SLOTS`, the server's check too), are drawn on the pawn's 100 × 100 square, and fit by anchors
  (head, face, eyes, neck, mouth: each piece's own lines; a mustache sits at the mouth, under a snowman's carrot).
  Every face item is tagged above or below a hat (`faceLayer` in crates.ts; Eric, Oct 30): goggles and shades are drawn
  over a hat, every other face item under it (a smiley under a pirate hat's brim). A new face item must say which.
  A tall head item (`TALL` in Items.tsx) is drawn smaller on the snowman and the gingerbread man, so the 9-point cap never cuts it; of the bunny hood, only its ears (`hoodEars`, Dec 24).
  Weapons don't move with the piece: they're drawn where every piece's side (or shoulder) is. Your
  pawn wears your equipped items on the vote board, the cut screen and your profile; other players' looks come with
  them into a lobby; bots wear simple seeded outfits (`BOT_LOOKS`). What others see you wear is always read from your inventory on the
  server, never taken from your device (Dec 6, audit job D; [2026-12-06-audit-d.md](../decisions/2026-12-06-audit-d.md)): the lobby,
  Squads lobby and party hellos and a party's `look` message read it with `wornLook` (`locker.ts`, one `looksOf` read); ranked 1 v 1's
  `duelEntrant`, the town and the Weekly Cup read it their own way. Guard: `packages/server/test/looks-from-locker.test.ts`.
- **Item animations and the Smiley's expressions** (Nov 25; [2026-11-25-item-polish.md](../decisions/2026-11-25-item-polish.md)): the Fire & Ice
  Crown's flames, the Candy Cane's strand, the Gift-Wrap Tube's confetti (and its barber-pole twist, Nov 27: its stripes scroll up it,
  one turn every 1.5 s, everywhere but the crate strip (`.cox-track`, too fast to
  see; the reveal card twists), `ia-twist`, `TUBE_CELL`; [2026-11-27-crate-polish.md](../decisions/2026-11-27-crate-polish.md)), the Parrot's flap and the Tommy Gun's key and puff play (CSS `ia-`
  classes in styles.css, SVG transforms and opacity, no frame loop) only under `.ia-live`: `live` on `ItemArt` / `Avatar`, set where the
  item is the focus (your pawn on screen, the inventory's preview, a crate's reveal, a profile's Wearing rows and tiles), and only inside
  `prefers-reduced-motion: no-preference`. Grids, lists and the power banner stay still. **In Chess Town** (Nov 27) the tube's twist, the
  cane's strand and (Dec 21) the crown's flames, the parrot and the Tommy Gun play from frames painted once ([town-square.md](town-square.md), "You"; a `TOWN_ITEM_FRAMES` line each). The tube's confetti rests there: its loop and the twist's don't fit in one. A Smiley Face's expression (`SMILEY_EXPRESSIONS`:
  Smile, Wink, Tongue, Cool, Surprised, Laughing) comes from its seed (`smileyExpression`, its own stream; never stored); `itemName(it)`
  names it ("Smiley Face · Wink") on the reveal card, the inventory tile and its label, the delete dialog and the profile; `stackKey` keeps
  each expression its own stack.
- **Spring Crate #1's magician and garden items** (Dec 17; [2026-12-17-spring-crate-magic.md](../decisions/2026-12-17-spring-crate-magic.md)): the Magician's Staff plays the Candy Cane's strand through the same code (`strandRound`, `strandParts`; tips in its first color, the light in its second), Rabbit in a Hat's rabbit ducks and pops up (`ia-peek`, 7 s) and Puddles' Watering Hose squirts three drops (`ia-squirt`, 8 s). All three play in Chess Town (`TOWN_ITEM_FRAMES`). Tests: core `spring-magic.test.ts`.
- **The inventory's speed** (Nov 27; [2026-11-27-locker-speed.md](../decisions/2026-11-27-locker-speed.md); `LOCKER_ART`): each item's drawing is
  kept for the session as its markup (`components/item-art-cache.ts`; ids renamed per copy) once drawn; the inventory's cells (`ItemArt kept later`)
  in view draw before the first paint, the rest a slice a frame; off-screen ones skip rendering (`.locker-art`: `content-visibility` with 16 px of
  room, so a pom-pom isn't cut). Home warms what you own in its idle time (`warmLocker`: only while home shows, no Chess Town over it; not with
  little memory or Save-Data). Guards: `item-art-cache.test.ts`, profile.spec's admin inventory (fills, no shift, own ids), perf.spec's `@perf` inventory.
- **Outfits** (Nov 10; [2026-11-10-outfit-slot.md](../decisions/2026-11-10-outfit-slot.md)): the `outfit` slot. One on, every other worn item is
  hidden (core's `shownLook`: only the outfit, and eyewear, `eyewear: true` (goggles, shades) while `OUTFIT.eyewear`), everywhere a look is
  drawn (`Avatar`, the town, the profiles' rows); the rest stay equipped underneath. **Secret** (Eric's exception to "nothing hidden"): the
  inventory's Outfit tab shows only once you own an outfit (`ownsOutfit`); with one on, other items greyed with "Hidden by your outfit"
  (`hiddenByOutfit`). Drawn with the rides' kit (`components/rides/banana-suit.tsx`, the pawn's head in its face hole), in every view, even
  where rides aren't. **Banana Suit**: Mythic, the Mythic Crate's secret prize (`MYTHIC_CRATE_ITEMS`), in no other crate.
- **The Mythic Crate** (Nov 27; [2026-11-27-banana-suit-prize.md](../decisions/2026-11-27-banana-suit-prize.md); core's `MYTHIC_CRATE`, look `mythic`):
  every opening a Transcendent spin over the series crates' Legendary (80) and Mythic (20) items, the Banana Suit `MYTHIC_CRATE_ODDS.bananaSuit`
  (2) of the Mythic share (`CrateDef.prize`, `fischerOdds`). Held in `series_crates` ("mythic") and opened with a key by `openCrate`; not in
  `CRATES`, so no reward or bonus gives it; the Shop's bundle does (Dec 13). The Crates tab lists it held, or greyed with a padlock when none is held, as the series crates (behind "Show unowned" since Dec 2, as every crate you don't hold), its page saying the Shop's bundle can give one; its page and the FAQ show its odds; admins'
  grants give it. Tests: core `crates.test.ts`, server `mythic-crate.test.ts`, `e2e/shop.spec.ts` ("the Mythic Crate").
- **The Claus Crate** (Dec 17, Santa's prize; [2026-12-17-claus-crate.md](../decisions/2026-12-17-claus-crate.md); core's `CLAUS_CRATE`, id
  `claus-1`, look `claus`, `ClausCrateArt`: red with a green lid, white fur, a gold "C" seal with holly): every opening a Transcendent spin,
  Santa's Sleigh 10, Santa's Board 5 (Dec 19: a crate board, above), a Mythic 20, a Legendary 65 (`CLAUS_CRATE_ODDS`; its two prizes are
  `CrateDef.prizes`), each tier's rest shared evenly: the Winter Crate's Legendary and Mythic items,
  the Candy Cane Sled (ordinary colors: only its boss crate gives a boss ride an exclusive one) and **Santa's Sleigh**, a Mythic ride only
  it gives (`ItemDef.only`: no HunChess colorway, never the cup chest's, the Mythic or Forge Crate's; drawn in `components/rides/santas-sleigh.tsx`
  on the Candy Cane Sled's rig, its body always Santa's red and its runners and trim the rolled color, gold for Red or Yellow (`sleighColors`;
  Eric, Dec 18), its sound a copy of the sled's). Held in `series_crates` and opened by `openCrate`
  with **no key** (`CrateDef.keyless`; its row says "No key needed", and "Open another" needs no key); it rolls the bonus crate as any opening.
  **Listed only while held** (under Ready to open, no padlock), never under "Show unowned" (Eric's rule, `docs/rules/eric.md`), on no Shop
  card, in no bundle, reward or bonus pool; its items never trade (`TRADES.lockedCrates`) but Santa's Board (`TRADES.lockedCratesExcept`,
  Eric, Dec 19): its row and page say **"Only Santa's Board can be traded"** (core `crateTradeLine`; "Not tradeable" for a locked crate
  with no exception), and every other item's reveal says "Not tradeable"
  (core `neverTrades(crate)`: NEVER_CRATES or `lockedCrates`, which the trade rules ask too; Dec 18).
  **In the inventory** (Dec 18): `lockerState` marks each copy that never trades `noTrade` (core `neverTradeable`, the trade rules' own answer, or one that came after a beta tester's coins:
  a locked crate's, one stored `no_trade` such as the Forge Crate's, a HunChess ride, the Weekly Cup chest's), and its tile keeps its color and
  purity with a "Not tradeable" ribbon on its bottom edge (`.locker-never`; a HunChess ride keeps its own tile). Such copies stack only with
  each other. e2e `shop.spec.ts` "locker: a copy that never trades…".
  **Granted only by the server**, once per account ever: server `locker.ts` `grantClausCrate(sql, user, matchId)`, its ledger op keyed by the
  account alone (`opKeys.clausCrate`), so a retry, a race or a second win grants nothing more; answers `{ granted }`, true for the win that
  granted it, also when that same match is retried after a lost answer (its ledger row's `source_id`), false for any other. **Its one caller** (Dec 18):
  a server-refereed win against Santa, after that match's fair-play check; a flagged win holds it for a person
  ([santa-match.md](santa-match.md); server `santa-match.ts` `settleSantaWin`). No screen starts that match yet.
  Admins' "+5 crates" gives it for testing (never counting as the prize). Tests: core `crates.test.ts` ("the Claus Crate"), server
  `claus-crate.test.ts` (idempotence and races), `e2e/shop.spec.ts` ("the Claus Crate").
- **Rides** (Oct 31: [2026-10-31-rides.md](../decisions/2026-10-31-rides.md); Nov 1, every boss's:
  [2026-11-01-rides-v2.md](../decisions/2026-11-01-rides-v2.md)): items in the `ride` slot, one at a time, that your pawn sits on,
  all Mythic, with a color, a purity and shine like every item: **Riding Chirp**, **Moon's Ride**, and (Nov 1) **Hollow's Smog** (id `hollow-bulb`; two
  colors: the smoke, always dark, and its glints; the bulb until Nov 28, redrawn as a small cloud of his board smoke:
  [2026-11-28-hollow-ride-smoke.md](../decisions/2026-11-28-hollow-ride-smoke.md)), **Brush Ride**, **Alfil's Howdah**, **Balloon Pup**, **Big Boy's Buggy**, **Boingo's Pogo**, **Paper
  Crane**, **Candy Cane Sled**, **Giraffe Gallop**, **Puddles' Mower**, **Sawyer's Dozer**, **Rodeo Bull**, **Cheetah Shoes** (Dash's, in his crate since Nov 3:
  twice as fast in the town), **The Log Roller** (Timber's), **Pen Pony** (Wrangler's, Nov 4, in his crate from the start: a pen
  knight saddled, the knight your pawn's color, only its blanket the item's color) and **Birdie's Train** (Nov 23, in his crate from the
  start: his little diesel, long and low, its body the item's color, Yellow his train's own; its moving sound his own train run, made in
  code: [2026-11-23-birdie-ride-crate.md](../decisions/2026-11-23-birdie-ride-crate.md)), **Santa's Sleigh** (Dec 17, only from the Claus
  Crate: above) and the **Honey Wand** (Dec 28, in Bramble's crate: ridden on its handle, which is the item's color; its own low
  hum since Dec 30) and the **Circus Unicycle** (Dec 30, Bramble's second, only from his crate: `only`). Their names and lines are the drawings' own. **In no crate yet** (the
  crate comes later): only admins have them, as admin copies (red, emerald second color, 100%: "Admins own one of every item", below).
  **Where the drawings came from:** copied as drawn from `claude/boss-art` (`scripts/boss-art/out/<ride>/<ride>.tsx`; their
  `summary.md`, `views-summary.md` and `trail-summary.md` there have the artist's notes; Nov 1; Moon's Ride redrawn as a rounded star Nov 17, from `out/star-ride/`, its id kept; the same day its pawn sunk into a hollowed-out seat, cut 70, and the edge round the seat curved so nothing beside the pawn is cut straight; then the star drawn once, behind the pawn, which a ride's `pose.hide` clips below the seat's lip: nothing of a ride's drawing over the pawn, [2026-11-17-star-seat-one-layer.md](../decisions/2026-11-17-star-seat-one-layer.md)) into
  `components/rides/` (`kit.ts`: the types; `load.ts`: each drawing its own chunk, loaded when a ride is drawn, Nov 1: town-square.md,
  "Rides"); only their import lines changed and the `!`s the app's typecheck asks for, and
  The old cat, `hollow-steed`, isn't one. Each is a `Back` and a `Front` with the pawn
  between them, raised onto its seat, maybe tilted and hidden below the seat (`pose`; what it holds is never cut there, only the `Front` hides
  any of it: Dec 29, [2026-12-29-rides-whole-item.md](../decisions/2026-12-29-rides-whole-item.md)), and two animations: `idle` and `move` (one
  square of the town's walk): its side; all also have `views` (its back, walking up the screen, and its front, walking
  down) and a `trail` mark (town-square.md, "Rides"). Drawn: the inventory's tile (`ItemArt`: the ride with a white pawn on it), the
  inventory's preview and the profiles' pawn (`Avatar`'s `ride`: the pawn and its items on its ride's side, its idle playing, fitted into
  the same box, so a box never grows), the profile's Wearing rows (last), the town square (town-square.md, "Rides"), and **home** (Nov 1:
  the big pawn on your card, your ring and the side menu's Profile item; hub.md, "Your ride on home"). Each of those boxes, and where the
  pawn sits in it, comes from the ride's measured numbers (`town/ride-cells.ts`), so while its drawing loads the pawn sits in place and
  the ride appears under it (`data-drawn` says when it has; Nov 1, [2026-11-01-rides-lazy.md](../decisions/2026-11-01-rides-lazy.md)).
  **Each ride's size** under its pawn (Nov 1): every ride 0.75 (`RIDES.defaultScale` in core's settings; Eric: "0.75 is good"), a ride
  listed in `RIDES.scale` its own, everywhere a rider is drawn but the item's own tile; an admin's `?rideScale=K` tries one size for
  every ride (town-square.md, "Rides"; [2026-11-01-ride-scale.md](../decisions/2026-11-01-ride-scale.md)).
  **Not drawn** (the pawn alone, as before): a match's screens, the Colosseum's crowd, the
  queue's and Squads' cards, the boss stage, the town's person card, and the public profile's Equipped Cosmetics row (four tiles at
  most; its View all lists the ride). Changing a ride's drawing or the paint (`item-paint.tsx`): `npx tsx scripts/measure-rides.ts`
  (the town's cells for it; a test fails until it's run). **A new ride goes in `RIDE_ITEM_DEFS` (crates.ts) and needs its moving sound in
  `RIDE_SOUND` (settings.ts) in the same change, or the typecheck fails** (Eric, Dec 17: "every riding thing has a sound"; how they're made:
  `scripts/ride-synths.ts`; [2026-12-17-ride-sounds-every.md](../decisions/2026-12-17-ride-sounds-every.md)).
- **Crate riders** (Nov 27; Eric: "5 riders... crate exclusives"): the Shopping Cart, Robo Vac, Magic Carpet, Skateboard and Rocket, rides
  with no boss, drawn like the others (`components/rides/<id>.tsx`), no HunChess colorway (`CRATE_RIDES` in crates.ts).
  [2026-11-27-crate-riders.md](../decisions/2026-11-27-crate-riders.md). **Only from boss crates** (Eric, Dec 5; drawn Nov 27 for the
  Beta Crate, they never shipped there, and the Beta Crate is unchanged; [2026-12-05-boss-crate-riders.md](../decisions/2026-12-05-boss-crate-riders.md)):
  - **The rider tile** (`RIDER` on a crate's strip, `CrateDef.riders`; `BOSS_CRATE_STRIP`, `BOSS_CRATE_RIDERS` in settings): every boss
    crate's strip is Common 38, Uncommon 26, Rare 18, Epic 14, Transcendent 2, Rider 2 (`tile`, taken from Common's 40). The rider tile
    gives one of the five evenly (0.4% each), no second spin, an ordinary color roll (`rollCrate`). Nothing stores how an item was won:
    core's `landedOn(crate, roll)` reads it back (a crate rider not through Fischer Random is the rider tile), so a retried open lands the same.
  - **The boss's own ride** (Transcendent's only item, 2%; `rides` lists them, and Bramble's crate has two since Dec 30: the Honey Wand 1.6%, the
    Circus Unicycle 0.4%, by `BOSS_CRATE_RIDERS.rideShares`; [2026-12-30-bramble-unicycle.md](../decisions/2026-12-30-bramble-unicycle.md)) always comes in Pearl, Rainbow, Gold Leaf, Aurora or Galaxy, evenly
    (`exclusiveColors`; Eric, Dec 5: all five). Rainbow, Gold Leaf, Aurora and Galaxy are `EXCLUSIVE_COLORS`, kept out of `ITEM_COLORS`, so no other roll gives them; `itemColor`
    knows them (the inventory, profiles and looks from other players read them by name; `cleanLook` keeps one only as a boss ride's first
    color, and any other item's color or any second color goes to an ordinary one); their paint is banded (`stops`) in `item-paint.tsx`,
    Galaxy's stars fixed. The inventory sorts them after every ordinary color. Hollow's Smog's glow (its second color) rolls as ever. The
    boss's ride shows only in them on the Transcendent strip's decoys and in What's inside (Rainbow).
  - **On the strip** (`CrateOpening` in Crates.tsx; `crate-open/tease.ts`): Intentional (Eric, Dec 5 and Dec 23): leave it, and don't propose changing it.
    Rider tiles show among the decoys three times as often as they land (as Transcendent's), each a ride in shadow with the pawn on it (`TileView` `kind: "rider"`, `pawn: true`: the mockup's row B, since the
    review, Dec 5; alone, the flat rides read as bars). Landing on one: no box; its shadow fills in with the ride, its name shows, then the beam (`RIDER_FILL` in
    timeline.ts; the pool rises after the fill, and the fill's flash stays in its tile). **The tease** (`rollTease`): 10% of all
    boss-crate opens (only ones landing on a box, so the chance given a box is 10% over the boxes' 96%), the device's own dice: a rider
    tile beside the winner, the strip slowing onto it, then `shoot` (on into the winner), `back` (slides back) or `miss` (creeps up and stops short of the rider, the whole line still on the winner),
    evenly (`teases`); none under reduced motion. **A rider landing plays as a tease until its last move** (Eric, Dec 5): one of the
    three ways by the same weights, the same slow-down and teeter on the rider's edge, then it stays on the rider (`teasePath(..., lands)`:
    after `shoot` it slides back into it, after `back` it lurches on into it, after `miss` it tips over the edge), the box the tease would
    have gone to beside it. One click per tile edge (`pathClicks`). A tease or rider landing sets the first strip
    up anew under "Opening…" (its key), since a strip's animations are built at mount.
  - **Shown:** the crate page's What's inside has a Rider row (its five rides, the share each); Colors and purity says the boss's ride's
    colors (`exclusiveColorsLine`); the Handbook's box table has a Boss crates column and a Rider row, and a paragraph on both.
  - Tests: core `crates.test.ts` ("the rider tile", "rolls (100,000 boss-crate opens)", "the exclusive colors"), app
    `crate-open.test.ts` ("the boss crates' tease"), `handbook.test.ts`. The preview page opens one: `crate-open-preview.html?look=boss`
    with `rider=<id>&tier=mythic&fischer=0` (add `&tease=shoot|back|miss` for the way it teases) or `tier=uncommon&fischer=0&tease=shoot|back|miss`.
- **A boss's crate, sold inside the boss's home** (Nov 2, round 1: Babur's and Puddles'; since, Alfil's, Big Boy's, Timber's, Dash's and, Nov 3, Hollow's with Hollow's Bulb (Hollow's Smog since Nov 28), shown to everyone; Nov 4, Wrangler's with Pen Pony and Grex's with Giraffe Gallop, everyone's; Nov 5, Ginger's with the Candy Cane Sled, everyone's (its id `boss-gingerbread`: his boss id is also the Gingerbread Man skin's item id, and nothing confuses the two), and Folio's with the Paper Crane, everyone's; Nov 6, Smudgy's with the Brush Ride and Boingo's with Boingo's Pogo, everyone's; Nov 23, Birdie's with Birdie's Train, admins first as he is, on his bar since the same day; town-square.md, "Inside a shop"): the
  Shopkeeper's card shows the crate, its prizes (the boss's ride first), its price (`BOSS_CRATE_PRICE` in core's settings: 3 of the boss's
  tokens, or 1 token and 1 crate key) and what you have. Since round 2 (below) buying is real.
- **Boss tokens, crate keys and buying a boss crate** (Nov 2, round 2; [2026-11-02-boss-tokens.md](../decisions/2026-11-02-boss-tokens.md);
  `BOSS_TOKENS` in core's settings, the rules in `core/boss-tokens.ts`, the server's side in `server/boss-tokens.ts`):
  - **Earning** (Eric's rules): a boss battle (a Boss raid online, a Battle Tower party floor, the Hidden Boss's room; not the Crowd's
    boss final), won or lost, **counts once it reaches 10 of your moves or 5 minutes**. **Since Dec 3 none drops in a battle whose pay
    rests on one device's word** (`SOLO_PAY.tokensPerDay` 0, Eric's option 2: a Solo raid, Boss alone, a boss in his home, a Boss Battle
    party, a Battle Tower party's floor and the Hidden Boss's room (Dec 4, until our server plays their bosses), a boss raid on your own; [2026-12-03-solo-pays-little.md](../decisions/2026-12-03-solo-pays-little.md)): the solo finish
    still counts (the town chat's line) and answers no token; the room skips `countBossBattle` for `soloPayRoom`. Per account, over a **rolling 24 hours**: the first
    counted battle with no token in the window always drops one; after that 25% a battle, up to 3 in the window. Which boss's token:
    one of the live bosses (`dropBosses`: playable for players, not the Hidden Boss, not Timber while he's admins first, not one resting),
    each as likely. Where sign-in is set up, only signed-in accounts earn them; locally and in e2e (no sign-in) guests do.
  - **Decided by the server only.** An online battle by its match room: `LobbyCore` counts each person's picks that went in (`picked`,
    at each turn's lock) and knows when the match began; `bossBattleSpan` gives their moves and time (to the end, or to when they left),
    and the Durable Object's `writeResult` counts the battle (`countBossBattle`) as it saves their result (once). A **solo** battle runs on
    the device, so the server can't see its moves: it counts by **the server's clock alone**: `POST /api/boss/solo/start` as the battle
    begins (App.tsx's `startSolo`, `noteSoloBattle`: the server notes the time in `solo_battles`, one open per account, a new start
    replacing it; each of the two asked once more a second later when it fails on the way or on the server: `askTwice`, account.ts), `POST /api/boss/solo/finish {battle, log}` from its result screen (taken off in one statement, so it's finished once): since
    Dec 3 it counts only when the server's replay takes the game (`log`, chess's `checkSoloLog`:
    [2026-12-03-solo-check.md](../decisions/2026-12-03-solo-check.md)) and 5 minutes passed between the two by the server's clock; its
    moves never count, being the device's word ([2026-12-03-solo-token-clock.md](../decisions/2026-12-03-solo-token-clock.md)); since Dec 3 it drops nothing (above). The drop itself is one
    transaction: the drop row goes in only while the window (counted in the same statement) has room, and the token with it.
  - **The result screen** (`components/TokenBox.tsx`, on `ResultsScreen` for any boss battle): when the server says the battle dropped
    you a token, a square box in the gambling warning's look (the inventory's dialog), the token turning in it, **"You got a Babur token!"**
    (`tokenGotLine`: "an Alfil token", "a Boingo token"), then **"Spend it at Babur's shop in Chess Town."** where that boss's shop sells
    a crate (`tokenSpendLine`; both the app's `boss-tokens.ts`, in every language, Dec 30), and **OK** (Escape or a tap outside close it too). Solo: the finish's answer.
    Online: `GET /api/boss/token?battle=CODE`, asked at 0.7, 2.2, 5.2, 11 and 21 s after the results while the room writes them.
  - **The inventory** (the Crates tab, `TokenStock`): under Ready to open, **"Boss tokens"** (even rows, none left alone: `tokenColumns`, Dec 24): every live boss's token with its count in a
    badge (Dec 6; "× N" before), greyed at none (shown, not hidden), an admin's admins-first boss's too. **Keys are counted now** (`wallets.crate_keys`; the Crates tab's "Keys × ∞" became the real count), and a boss crate
    bought with one takes one; since Nov 9 every series crate takes one to open too.
  - **The token pictures** are the drawings from `claude/boss-art` (`scripts/boss-art/out/token-<name>/`), copied into
    `components/tokens/` (only their import lines changed, and the `!`s the app's typecheck asks for), one chunk loaded the first time a
    token shows (`TokenArt.tsx`: 40 × 40 crisp; `animate` plays its idle, the result box's; a plain gold coin for a boss with none). Every
    live boss, Timber, Dash, Birdie (Nov 23, from `claude/boss-art` at 0746234e) and Bramble (Dec 28) have one (Dash's is the art's `TOKEN_BLITZ`).
  - **The crates** (`BOSS_CRATES` in core's crates.ts, beside `CRATES` but never in it, so the Crates tab can't open one free; Timber's and
    Dash's, Nov 3, and Birdie's, Nov 23, listed to admins and whoever holds one while they're in the game for admins first, and not in the FAQ; Dash's ride
    is Cheetah Shoes; Bramble's since Dec 28, for admins first too): Babur's
    and Puddles', each the boss's ride (the only Mythic, the only item behind Fischer Random: 2%) and the Beta Crate's 24 Common to
    Epic items in its boxes, at the existing crates' odds; rolled on the server as every crate.
  - **Buying** (`POST /api/shop/boss-crate {crate, way}`, `buyBossCrate`): one D1 batch, as the coin shop's: the crate goes into your
    inventory (a `boss_crates` row, unopened) only if the tokens (and the key) are there, then they come off only if that row went in; the
    counts can't go below zero (a CHECK on `boss_tokens.n`, and the guards). A double tap or two devices are two buys, each paid in full or
    refused. The shop's kill switch refuses it. Answers `{crate, locker}`. The shop card's answer: **"Babur's Boss Crate is in your
    inventory."** (Eric, Nov 2; until then a buy opened it at once into the Inventory), or "You need 3 Babur tokens." / "You need 1 Babur
    token and 1 crate key.". Since Nov 12 a buy also pops up **"You got Babur's Boss Crate!"** with **Open now** (the Crates tab's own
    opening, `CrateOpening`, over the room) and **Later** ([town-square.md](town-square.md), "The crate's card";
    [2026-11-12-boss-crate-bought.md](../decisions/2026-11-12-boss-crate-bought.md)).
  - **Boss crates you hold** (Eric, Nov 2: "Buying a boss crate from shopkeepers adds the crate to your inventory … they open and shuffle
    the same way normal crate animations work"; [2026-11-02-nov2-fixes-b.md](../decisions/2026-11-02-nov2-fixes-b.md)): the Crates tab
    lists the boss crates under **"Boss crates"**, below the others, each drawn as its boss's own crate (see "Each boss's own crate"
    below), its blurb and **"You have 2"**. Beside the title, **"Show unowned"** (Eric, Nov 24, his exception to "nothing hidden"; [decision](../decisions/2026-11-24-quests-gap.md),
    `boss-crate-rows.ts`): unchecked by default, only the ones you hold (since Dec 2 the box covers every crate you don't hold, see the
    Crates tab's order); checked, every one, greyed with **"You have none"** at none (a tap still shows what's inside); remembered on this device. Its page says **"You have 2."** or
    **"You have none. Babur's shop in the town sells it."**; **"▶ Open"** (greyed at none; no test switches for these) opens it with the
    Crates tab's own strip, unwrap, Fischer Random and reveal, from the crate's own pool (`BOSS_CRATES`); "▶ Open another" greys when none
    is left. The inventory's `bossCrates` (crate id → how many). **Opening** (`POST /api/locker/open {crate}` with a boss crate's id:
    `openBossCrate`): one D1 batch: the item goes in only if you hold one of those crates, then the oldest of them comes off only if that
    item went in; so each opens once, never twice, a double tap or two devices open two only if you hold two, and nobody opens one they
    haven't got ("You have no Babur's Boss Crate to open."). The roll is the server's, never a test switch's. The shop's kill switch
    refuses it too.
  - **Admins' test grants** (the Crates tab's "Admin: test grants", admins only: "+1 crate key", "+100 crate keys" (Nov 9); a boss,
    "+1 token", "+3 tokens"; and a crate, any series or boss crate, "+5 crates" (Nov 25: [2026-11-25-admin-crate-grant.md](../decisions/2026-11-25-admin-crate-grant.md)); "+1 Coin Boost Crate", "+1 Crate Bonus" (Nov 26); "+100,000 coins" (Dec 22); `POST /api/locker/grant`, "Not found" for anyone else; at most `keysGrantMax` (100) keys and `grantMax` (10)
    tokens at once, `cratesGrantMax` (10) crates, `coinsGrantMax` (100,000) coins). Never a drop: the window doesn't count them. Every admin-only ability: [2026-11-09-admin-abilities.md](../decisions/2026-11-09-admin-abilities.md).
  - **Stored** (each an account's: `account-data.ts`, "bossTokens"; the privacy page's "Boss tokens"): `boss_tokens` (counts),
    `boss_token_drops` (each drop: when, which battle; kept 30 days, the Worker's schedule clears older), `solo_battles` (the open one),
    `boss_crates` (Nov 2: each crate bought and not opened yet, its crate id and when; a new table, so older data reads as none), and
    `wallets.crate_keys`. Nothing of a guest's moves to an account it signs in to (Dec 14).
- **The Abominable Snowman's wall** (Dec 21; [snowman-quest.md](snowman-quest.md)): breaking it spends 5 of your boss tokens, picked at random, once
  per account, in one ledger op (`opKeys.snowmanWall`). Beating him in his refereed match grants a boss crate of every live boss, unopened,
  once (`opKeys.goldenPresent`).
- **Boingo's claw machine** (Nov 6; [2026-11-06-claw-machine.md](../decisions/2026-11-06-claw-machine.md); `CLAW`): its coin slot in his Funhouse opens `openClawMachine()`. One boss
  token in (the ones you hold first in the row, in the order set as it opens, Dec 24), 25% of the time that boss's Boss Crate, unopened: `POST /api/shop/claw {boss, request}` rolls it through the ledger (`clawOp`, keyed by `request`).
  Its odds are in the Handbook's Crates and items (Dec 3, the money review: the terms promise every crate's odds there; `clawWinChance`).
- **A crate's page, the crate room** (Eric, Dec 2; [2026-12-02-crate-page-v2.md](../decisions/2026-12-02-crate-page-v2.md); before it
  Nov 27's [2026-11-27-crate-page-open.md](../decisions/2026-11-27-crate-page-open.md)): every crate's page (series, Mythic, boss, the
  Welcome Crate's) is a dark stage in the crate's own color (`ROOM_TINT`, `BOSS_ROOM_TINT` in Crates.tsx; the same in light mode): the
  crate's art, larger, with a spotlight, rays, a glow and three twinkling sparkles (`RoomStage`, CSS only), "‹ Crates" in its corner; the
  name; a gold "▶ Open · 1 key" ("▶ Open" for a boss crate), greyed with its reason under the label when it can't open (no "You have N":
  the Crates tab's rows say it); **What's inside** (`CrateInside`): a row per tier (its boxes, then the Transcendent spin), each with its
  gem, chance and item count, a tap opening its items beneath as tiles by tier then name (a spin's tiles each say their chance, as they
  aren't even), a tile's tap the preview; then two closed rows, "Bonus item · 25%" (opening to the bonus odds line, the
  Handbook's words) and "Colors and purity". Every section starts closed and nothing is
  stored, so leaving the page closes them all. A tap on an openable crate's art still asks "Open this crate?" first, in the room's own
  look since Dec 6 (MatchMenu's `Confirm`, restyled under `.crate-confirm-overlay` only: the card's size and place, a dark glow in the
  crate's color, the pixel heading, the room's text colors, a Cancel like the stage's back button and the page's gold Open; the same in
  light and dark mode; [2026-12-06-boss-crate-looks.md](../decisions/2026-12-06-boss-crate-looks.md)). Closed, it fits a
  390 × 844 phone and, with a smaller stage under 760 px of height, a 360 × 740 one. The Welcome Crate's page keeps its rides list under
  the stage. Test: `e2e/shop.spec.ts` ("a crate page (Dec 2)").
- **Each boss's own crate** (Eric, Dec 6: "why is it showing beta crate where it should be showing boss crates";
  [2026-12-06-boss-crate-looks.md](../decisions/2026-12-06-boss-crate-looks.md)): wherever one boss's crate shows, it's the crate his
  shop room draws on its counter, its first idle frame: the Crates tab's row, the level's boss crate choice (its row and page), the
  crate's page stage, the bonus crate's card in an opening, and the shop's card (from the room's own frames, `CardCrate`). No token on
  it: the crate is his and his name is beside it. `BossCrateArt` in Crates.tsx draws it from a baked picture
  (`packages/app/src/town/shops/boss-crates/<boss>.png`, a few hundred bytes each, made by `npx tsx scripts/bake-boss-crates.ts` from
  each room's `SHOP_<BOSS>_PIECES.crate`), so the Crates tab never loads a room's art chunk (5 to 16 KB gzipped each). A boss whose room
  has no crate drawn keeps the Beta look with his token on the corner. Re-bake after changing a room's crate or adding a boss crate:
  `packages/app/test/shop-room.test.ts` ("each boss's own crate, baked") checks every picture against its room, pixel for pixel. The shop
  page's "Boss Crate" card (a random boss's: the crimson chest with the "?" seal, `BossCrateArt` in Items.tsx) is another item and keeps
  its picture.
- **The Crates tab's order** (Eric, Nov 25: "refactor this page a bit ... put the admin stuff all the way at the bottom";
  [2026-11-25-crates-page-tidy.md](../decisions/2026-11-25-crates-page-tidy.md)), top to bottom: the scoreboard; **Ready to
  open** (a ready Welcome Crate, "Choose your boss crate" when one waits, the series and boss crates you hold; none: "Nothing to open right
  now." in a dashed box), with "Show unowned" at its title row's right (since Dec 6); **Boss tokens**; then, with no heading since Dec 6, **More crates** (Welcome Crates still to earn, with their meters; with the box
  checked, every crate you don't hold: the series crates and the Mythic Crate greyed with a padlock, the Coin Boost Crate and "Boss crate
  choice" greyed at none, the boss crates; unchecked, those are hidden. Eric, Dec 2: [decision](../decisions/2026-12-02-crates-show-unowned-all.md)); and, admins only, **Admin: test grants** last. Each crate is in one place: Ready to open while you hold it, those you can open now first (Dec 23). **A used
  Welcome Crate's row is gone** (Eric's own exception to "nothing hidden": `welcomeRowsShown` in `welcome-rows.ts`): once opened and its
  reveal seen; its page and its ride stay.
- **The Crates tab's look** (Eric, Dec 6, the treasure shelf mockup with the arcade card's purple and scoreboard;
  [2026-12-06-crates-tab-build.md](../decisions/2026-12-06-crates-tab-build.md)): the page sits on a fixed background layer
  (`.crates-tab::before`, also `.crates-backdrop::before` behind a crate's page, the welcome page and the boss pick since Dec 6), **purple** (a sky-to-lilac pixel check, night colors in dark mode) or **blue** (the crate room's blue, the same in
  both modes, the page over it in dark mode's colors). `CRATES_TAB.background` in settings.ts picks it (purple) once `SHOP_COLORS` is on (plain until then), and `?cratesbg=blue|purple`
  overrides it for a side-by-side look. Nothing white sits behind the sections or the rows; the crate rows are as before. At the top, the
  **scoreboard** (`CratesScore`, centered, at most 440 px wide): an orange-to-purple card with three cells, each a picture, a number and a label:
  **Keys**, **Coin boost** (its minutes, or "Off" greyed while off and always there) and **Bonus level-ups** (greyed at 0); the long lines
  ("Coin boost: off", "Crate bonus: 4 level-ups left") are the cells' titles. "Ready to open" and "Boss tokens" are centered. The tokens
  each have their count in a red badge on the coin's corner (grey at none, the coin greyed). Eric's Dec 6 follow-up took away the wooden
  plank under them and the More crates heading: "Show unowned" sits at the right of Ready to open's row, its right edge on the crate rows'
  ("Ready to open" moves left of center only where it wouldn't clear the box), and under the tokens is the page's one gap, then the
  crates you don't hold when it's ticked. Two fonts: the pixel headings and Archivo. Gone (Dec 6): "Crates × N", the tokens' line,
  the "Check Show unowned" line and the paragraph about keys. The gambling ring sits in the coins pill (below).
- **The HunChess Welcome Crate** (Eric, Nov 6; [2026-11-06-welcome-crate.md](../decisions/2026-11-06-welcome-crate.md); core's
  `welcome.ts`, the server's `welcome.ts`, `WELCOME_GIFT` in settings):
  - **Two**, each once per account, ever (`WELCOME_GIFT.milestones`, their stored keys 5 and 25): **the first given on a signed-in
    account's first visit** (Nov 27, `firstOnVisit`, `welcomeGamesNeeded`; [2026-11-27-welcome-crate-first-visit.md](../decisions/2026-11-27-welcome-crate-first-visit.md)),
    the second at 25 finished games; **both open only from level 5** (`openLevel`; the server refuses below, `WELCOME_TEXT.tooLow`; held,
    the row sits under Ready to open greyed with a padlock, "Reach level 5 to open", its meter your level, its page greyed the same and
    showing every ride; "Nothing to open right now" counts only what opens (a series crate with no key doesn't); it covers crates already held too). The 25 counts in any mode or against any boss (an online `results` row not marked `abandoned`,
    a solo one only with `XP.minMoves` (10) moves and `WELCOME_GIFT.soloMinSeconds` (60) of the server's own time (`play_ms`; Nov 10:
    empty posts had earned crates; idle open timers still count, accepted while items aren't traded), or a ranked 1 v 1 game), by the server only: one statement inserts a `welcome_crates` row per milestone reached (keyed by account and
    milestone) only while it's signed in, and does nothing for one that's there. The second's ride is never the first's. Checked on every `/api/me` (the backfill) and after every
    saved result, ranked game and Squads placement. Guests and bots never get one. A match room marks a player gone too long, idle or
    removed mid-match as `abandoned` (not counted); a resignation counts.
  - **The notice** (`components/WelcomeNotice.tsx`): the first's **"A Welcome Crate is waiting in your inventory"** with **Go to inventory**
    (the shop's own page on Crates, no layer: Dec 24) beside OK (Nov 27; it waits while home's walkthrough is open; its level words only below level 5; e2e's `asSignedIn` closes it unless asked), the second's **"You earned a Welcome Crate!"**, "Thank you for being an early tester!", "Not
    tradeable." and OK, once (`POST /api/locker/welcome/seen`), on home alone since Dec 23, never over a result.
  - **In the Crates tab**, first: its art (`HunchessCrateArt`: black and the logo's gold, an idle glint), **"HunChess Welcome Crate"**,
    "Thank you for being an early tester!", a **"Not tradeable"** tag and its line ("Given on your first visit", "Reach level 5 to open",
    "Finish 25 games to unlock", a guest's "Sign in to get it" / "Sign in to earn", "Ready", "Opened").
    Its page lists every ride it can give (each as likely), no purity; "▶ Open" (greyed unless yours is waiting) opens it with the
    usual strip, Fischer Random ("A HunChess ride") and the reveal ("Not tradeable", no purity, no "Open another").
  - **The prize:** one ride, any of the game's rides but an admins-first boss's (Nov 23, `welcomeRide`: Timber's, Dash's and Birdie's for
    now, 15 rides at 6.67%; each back by itself when its boss goes live; holders keep theirs;
    [2026-11-23-welcome-crate-admin-first.md](../decisions/2026-11-23-welcome-crate-admin-first.md); a boss's ride goes in with its boss
    crate, or the Welcome Crate can't tell it's an admins-first boss's and lists it), each as likely, in the **HunChess colorway** (`<ride>-hunchess`, its own item:
    `HUNCHESS_RIDES` in crates.ts, made from every ride but the crate riders (`CRATE_RIDES`); "HunChess Balloon Pup"), rolled and stored by the server
    (`POST /api/locker/open {crate: "welcome-hunchess"}`: one transaction, opened once; again answers the same ride). Drawn from its
    ride's drawing, cells, size and pace (`components/rides/hunchess.tsx`: an SVG filter remapping each ride layer to black, gold and
    cream, with a gold trim; `HUNCHESS_LEVELS` lifts a ride whose remap fails: the Rodeo Bull). No purity shown, no shine.
  - **Never tradeable or listable:** `tradeable()` in core says no for the crate and its rides (there's no trading or listing yet: any
    path that comes asks it on the server). The inventory's tile shows "HunChess" and "Not tradeable" in place of its color and purity.
  - **Stored:** `welcome_crates` (`user_id`, `milestone`, `granted_at`, `games`, `seen_at`, `opened_at`, `item_id`, `def`), `results.abandoned`; the ride is
    an `items` row (crate `welcome-hunchess`). Older data reads as not earned yet. In the account's download ("welcomeCrate") and erased
    with it.
- **The Weekly Cup's secret chest** (Eric, Dec 3; [events.md](events.md)): 1st place's, one per account ever (`event_chests`). Opened from
  home's prize note (`POST /api/events/chest/open`): one ride drawn then from the rides the account doesn't own (any if it owns them
  all; core's `rollCupChest`; never a crate rider, Dec 5), normal colors, an `items` row of crate `weekly-chest`, which `tradeable()` refuses. The ledger carries
  it in with the coins (`leg.eventChestIn`) and out as it opens (`leg.eventChestOut`, op `event-chest:<account>`).
- **The gambling warning** (Eric, Nov 1; `components/GamblingWarning.tsx`): a small red ring, see-through in the middle, with a bubbly
  solid-red "!" in it, always at the top right of the crate pages: the Crates tab and each crate's own page (not the opening or the
  reveal). On the Crates tab (Eric, Dec 6) it sits inside the coins pill at the top, at its right end past the "+" (a portal from
  `Shop.tsx` into `.shop-head` when the Crates tab is open (Dec 6: the Crates tab and every crate page, both inside it, show it in the coins pill, at its right end past the "+"; the pill keeps one size on all three tabs and the ring takes no room of its own). A tap opens a short message box (the inventory's dialog look, `role="dialog"`): **"Crates are chance, like
  gambling. Only spend money you're okay losing."**, with a Close button (Escape and a tap outside close it too). Eric approved the
  wording; the ring and the box are the same in light and dark. Guard: `e2e/crate-banner.spec.ts`, "the gambling warning's red ring…".
- **The inventory** keeps each item you own (its color, blemish and seed) and what's equipped in each slot. God King effects from the shop are worn there too.
  **Deleting is off** (Dec 30, [2026-12-30-inventory-filters.md](../decisions/2026-12-30-inventory-filters.md); `INVENTORY.deleting`): a hold or a right-click on an item does nothing; the dialog and `/api/locker/delete` stay.
  Its second row (`.locker-trade`) is small buttons: All, Tradeable, Not tradeable and, where the server sends your scoresheets, Etched (the tiles with the paper's mark; an etched copy never stacks).
- **A tap answers at once** (Nov 30; [2026-11-30-inventory-tap-instant.md](../decisions/2026-11-30-inventory-tap-instant.md); `equipLockerItem`
  in `account.ts`, `LOCKER_SAVE`): the pick shows the same frame (Worn, the preview), "Updating your look…" at the preview's bottom left
  (`.locker-saving`, its place always there) until saved; the saves go one at a time, so a second tap while one saves wins; a failed save puts
  back the server's last look, "Not saved: your last look is back." Guards: `packages/app/test/locker-pick.test.ts`, `e2e/shop.spec.ts`
  ("a locker tap shows its pick before the save answers…"). A test that leaves the page after a tap (a `goto`, a reload) first waits for
  `.locker-saving` to empty: Worn shows before the save is done, and a page load cut it off, so the town read the old look (Dec 5). Each
  equip save (the inventory's and a God King effect's) is sent with `keepalive`, so a reload or leaving mid-save no longer loses it (Dec 5).
- **Admins own one of every item** (`ADMIN_EMAILS`; Oct 31): every crate item and God King effect they don't really own,
  as an admin copy (`core/admin-copies.ts`: red, emerald second color, 100% purity, id `admin:<item>`), tagged "Admin" in
  the inventory. Never stored: the server adds them in `lockerState` and `shopState`, accepts them in `equipLocker` and
  `equipItem`, and shows them worn in `publicProfile`, `looksOf` and `duelEntrant` (a worn copy of an item they've since
  really got shows the purest real one). Deleting ignores them and buying goes by what's really owned. A new item in `ITEM_DEFS` or a new worn shop slot is covered with no change; a new catalog
  needs its line in `admin-copies.ts`. Chat packs are left out
  ([2026-10-31-admin-owns-all.md](../decisions/2026-10-31-admin-owns-all.md)). Nov 7: the inventory's preview is one pawn in your default color (W/B picker, bottom right, `Crates.tsx` `LockerPanel`), and the God King tab is gone (its effects stay under All). Dec 2: the six slot tabs stay on one row at 360 px (4 px side padding; check in `e2e/shop.spec.ts`, [2026-12-02-layout-sweep.md](../decisions/2026-12-02-layout-sweep.md)).
- **Rare frames and the item preview** (Nov 27; [2026-11-27-rare-frames-preview.md](../decisions/2026-11-27-rare-frames-preview.md)):
  Legendary tiles wear a gold frame, Mythic a diamond one (`ITEM_FRAMES`, `frameClass` in settings.ts), in the inventory and a crate's lists.
  An inventory tile's magnifier (`.locker-peek`; the tile's tap still wears it), an etched tile's paper (`.locker-paper`, its tap area; Dec 30) or a crate's item row opens `ItemPreview` (Crates.tsx): your
  pawn wearing or riding just that item (`Avatar`), its name, tier and finish, Close or Escape. Guard: `e2e/shop.spec.ts`, "rare frames".
- **The icon builder** (the profile): a 48 × 48 pixel drawing with a paint bucket and undo (`UNDO_STEPS`), saved as a
  small PNG data URL (at most 16 KB, checked by the server).

- **The crate opening** (Nov 24; [2026-11-24-crate-open-build.md](../decisions/2026-11-24-crate-open-build.md); `crate-open/`): every
  crate opens the same way (its page's Open, the Welcome Crate, a boss crate's "Open now" in its shop, Boingo's claw machine), on its own
  layer over the screen it came from (`OpenLayer`; over Chess Town the back gesture is its Done, `back`, or nothing yet; only a list in it with
  `overscroll-behavior: contain` scrolls): the whole phone screen (an upright tablet's too, its stage scaled up whole to the
  window as a computer's is, up to 1.8: Dec 2), or a computer's middle column, top to bottom, on a blue-black
  background; the screen under it stays as it was, and draws nothing while it's up: the town and the shop rooms stop their frames
  (`crate-open/cover.ts`, Dec 2; [2026-12-02-boss-crate-open.md](../decisions/2026-12-02-boss-crate-open.md)), so a boss crate's opening
  over its shop or the claw machine runs as smoothly as one from the Crates tab. Every Open button is the same tap (`openTap`). A crate's
  page doesn't draw its odds again under it (`CrateOdds`, memoized); the stage reads its sizes before its animations exist and its
  light masks are made in the app's first idle moment (Dec 2, [2026-12-02-crate-open-start.md](../decisions/2026-12-02-crate-open-start.md)). On a computer the stage (its phone layout, 430 × 540) is scaled up whole to the
  column's width and height, at most 1.5× (Nov 25, Eric: "on the desktop, the present is too small"); the phone's is as it was (scaled
  down only on a short window). The stage's middle line (the strip's, `STAGE_FOCUS`) stands on the layer's middle, its top under the title and the box's foot
  inside the layer; on a computer the strip's window spans the column, up to 7 tiles (`--cox-reel-w`, set once before the strip is built). Dec 2, [2026-12-02-layout-fixes.md](../decisions/2026-12-02-layout-fixes.md). The strip (46 tiles, landing on the 39th) waits unseen under "Opening…" for the answer, its sounds, the fonts, the light's masks and its rides' drawings (`stripRides`, at most `PICTURE_WAIT_MS`, 10 s), then shows and
  holds still `CRATE_OPEN.stillMs` (400 ms, the same every opening: Dec 2, Eric's "consistent feel"), then pulls back
  `CRATE_OPEN.pullPx` (16 px) over `pullMs` (280 ms; Nov 27, a rubber band; silent), then spins `CRATE_OPEN.spinMs` (4 s) with a
  cubic slowdown, a blurred copy fading as it slows, and stops just past the winning tile's near edge, runs a few pixels over and settles.
  Then the winning tier's box drops in, shakes (light leaking from its lid), and its lid bursts off with a beam in the item's tier color;
  the item rises out of the beam into the reveal card, which forms round it (Legendary and Mythic: more rays, light over the whole stage,
  a flash, a jolt). Transcendent: the shockwave as the strip locks, its banner ("TRANSCENDENT!") with its own sound (without the board banner's white
  flash, which here lit only the banner's box), then a second strip among its items (30 tiles, landing on the 25th), whose winner's beam
  comes up without a box. The second strip starts as the first does (Dec 6, Eric on the Mythic Crate: "it goes way too fast";
  [2026-12-06-mythic-open-fix.md](../decisions/2026-12-06-mythic-open-fix.md)): it waits unseen after the banner for its tiles' ride
  drawings (at most 10 s from the answer, "Opening…" meanwhile), takes the first strip's place in one frame, holds still `stillMs`,
  pulls back and spins `spinMs`. Guard: crate-banner.spec's Transcendent banner test. All of it
  is Web Animations on transform and opacity, set up while "Opening…" waits for the server and started together two frames after the
  answer; reduced motion drops the blur, shake and jolt and fades the beam. The sound (made in code: `crate-open/sounds.ts`; Eric's
  mix, Nov 24: the mockup's slot reel spinning, its "card in the spokes" ending) is made ahead in the sound worker as a crate's page opens
  and as Open is tapped, and laid on the audio clock (`timeline.ts` `cues`, sound.ts `playCrateCues`): a metal tick at each tile edge
  crossing, heavier as it slows, and a clunk as the reel locks (no swell, no charge: Eric); the box's thud and knocks, then a glassy
  chord, each tier its own (Nov 24, [2026-11-24-crate-tier-stings.md](../decisions/2026-11-24-crate-tier-stings.md): Common and
  Uncommon one shared; Rare a shimmer; Epic a rising arpeggio; Legendary bright, a choir above and a chime run; Mythic a fanfare's
  chord change and a sparkle cascade), and Transcendent's own as its banner comes up (`T.bannerAt`). **The shockwave** (Dec 6, Eric's pick of three mockups:
  [2026-12-06-epic-landing.md](../decisions/2026-12-06-epic-landing.md); `crate-open/shockwave.tsx`): a strip landing on a rider tile or on
  Transcendent hits as it locks (the stage jolts, the strip squashes, a flash, three rings across the screen, sparks out of the tile, a thud
  under the lock: sounds.ts `impact`); a rider's shadow filling in (from stop + 280, `RIDER_FILL.afterMs`) sets off a second, smaller one;
  Transcendent's rings are prism colors, its sparks confetti, and its banner waits for it (`bannerAt` = stop + 700). Mounted only for those
  two landings; reduced motion: the dark round the tile and a soft glow. Every ending plays a few dB
  under the ticks (Eric: they "hurt my ears"): `ENDING_DB` in sounds.ts, measured with EBU R128; `scripts/render-crate-stings.ts`
  renders each tier's opening as audio to listen to and re-measure. The roll, the odds and what's won are the server's, unchanged.

## Where the code is

| What | Where |
| --- | --- |
| Item list, tiers, colors, crate odds, rolls | `packages/core/src/crates.ts` |
| The bonus crate: its pool, roll and odds line; its opening and stored answer; the ones held from before; its banner, second opening and end card | `packages/core/src/bonus-crate.ts`; `server/src/locker.ts` (`openCrate`, `bonusOpening`, `openedItem`, `BonusMode`), `boss-tokens.ts` (`openBossCrate`); `ledger.ts` (`foldBonus`); `crate-open/CrateOpenStage.tsx` (`BonusStage`), `screens/Crates.tsx` (`CrateOpening`, `BonusCard`) |
| The Welcome Crate: the crate, its roll, `tradeable`, its text; the grant, opening and notice | `packages/core/src/welcome.ts`; `packages/server/src/welcome.ts`; `components/WelcomeNotice.tsx`; the colorway `components/rides/hunchess.tsx` |
| The Welcome Chest: its slots, roll and odds; the grant and opening; its page, cards and art; the inventory walk | `packages/core/src/welcome-chest.ts`; `packages/server/src/welcome-chest.ts`; `packages/app/src/welcome-chest/`; `tutorial/chest/` |
| Shop cosmetics | `packages/core/src/shop.ts`; drawn by `packages/app/src/components/Cosmetics.tsx` |
| Item drawings, fit, cards (`ItemArt`, `Avatar`); crate and box art (`WinterCrateArt`, `PresentArt`, `BetaCrateArt`, `SupplyBoxArt`; the shop page's `BossCrateArt`, `MythicCrateArt`, `BundleArt`) | `packages/app/src/components/Items.tsx` |
| The paint every item uses (color, shine, sparkle, `Region`, `LINE`) and its blotches and dots (by `purityLook`) | `packages/app/src/components/item-paint.tsx` and `blotches.ts` (moved out of Items.tsx, Oct 31) |
| Rides' drawings (`RIDES`) | `packages/app/src/components/rides/` (`draw.tsx`: one layer as SVG); their town cells: `scripts/measure-rides.ts` |
| The crate opening's picture, layer, timeline and sounds | `packages/app/src/crate-open/` (`CrateOpenStage.tsx`, `timeline.ts`, `sounds.ts`, `crate-open.css`); its preview `/crate-open-preview.html` (`dev/crate-open-preview.tsx`); `scripts/crate-open-frames.ts` (stills, frames, an MP4 with sound), `scripts/crate-open-perf.mjs` (frame times at 4x) |
| Crate page, the opening's flow (`CrateOpening`), reveal, inventory UI (`CRATE_LOOKS`: each crate's art and box) | `packages/app/src/screens/Crates.tsx`; the shop `screens/Shop.tsx`; the gambling warning `components/GamblingWarning.tsx` |
| Server rolls and storage (D1 `items`, `equipped_items`) | `packages/server/src/locker.ts`; the shop's API in `api.ts` / `accounts.ts` |
| Boss tokens, crate keys, the boss crate purchase, solo battles, admins' grants | `packages/server/src/boss-tokens.ts`; rules `packages/core/src/boss-tokens.ts`; the crates `BOSS_CRATES` in `crates.ts` |
| Play coins: the rules (`gameCoins`, the steps); the grant beside XP's; the report | `packages/core/src/play-coins.ts`; `packages/server/src/play-coins.ts`, `xp.ts`; `packages/sim/scripts/coin-report.ts` → `reports/coin-report.md` |
| The ledger: the only writer of coins, crates, keys, tokens, shop items, items, boss crates and Welcome Crates, each change an op with its legs, append-only (Nov 6; a buy, an open or a grant keyed by the app's request id, so its retry applies once; an open's every attempt answers the item as stored, never its own roll) | `packages/server/src/ledger.ts`; `docs/decisions/2026-11-06-ledger.md`, `2026-11-06-ledger-2.md` |
| The token pictures, the inventory's tokens, the result box | `packages/app/src/components/tokens/`, `TokenArt.tsx`, `TokenBox.tsx`; `boss-tokens.ts` (the app's asking); `screens/Crates.tsx` (`TokenStock`, `AdminGrants`) |
| Boingo's claw machine (the play, its log `claw_plays`; the app's machine, flow and sounds) | `packages/server/src/claw.ts`; `packages/app/src/claw/` (`index.ts`: `openClawMachine`; `flow.ts`; `ClawMachine.tsx`; `sounds.ts`) |
| Scoresheets: etchings, the Forge, a crate's etching, counting | `packages/core/src/scoresheets.ts`; `packages/server/src/scoresheets.ts`, `scoresheets-store.ts`, `scoresheets-count.ts`: [scoresheets.md](scoresheets.md) |
| Friend trades: the rules and lines (`copyTradeableAt`, `traderHold`, `readOffer`, `TRADE_LINES`, `crateBuyingHere`); the storage, guards and moves (`openTrade`, `setOffer`, `setReady`, `confirmTrade`, `moveStatements`, `pruneTrades`, `tradeErase`); the copies' move (`moveCopiesStatements`); the routes | `packages/core/src/trades.ts`; `packages/server/src/trades.ts`, `trade-check.ts`; `ledger.ts`; `trades-api.ts` |
| Reversing a trade (admins): the preview and the rule (`reversalPlan`), each side's count and the one-sided warning (`sideTallies`, `oneSided`), Reverse (`reverseTrade`), its lines (`REVERSAL_LINES`); the trade page and the account page's Trades (`tradePage`, `tradeRows`); the log's `reason` (`adminLogRow`, purchases.ts) | `packages/server/src/trade-reversal.ts`; `payments-admin.ts`; `trades.ts` (`takeOutOfOpenTrades`) |
| Admins' copies of every item (never stored) | `packages/core/src/admin-copies.ts`; added in `locker.ts` and `accounts.ts` (`shopState`) |
| Bots' outfits | `packages/core/src/bot-looks.ts`, `packages/app/src/looks.ts` |
| The icon builder | `packages/app/src/components/PixelIcon.tsx`, `icon-pixels.ts`; server check `isPixelIcon` in `accounts.ts` |

## Settings

`crates.ts` (`ITEM_DEFS`, `CRATES`, `BOSS_CRATES`, `ITEM_COLORS`, `PURITY_BANDS`), `XP` (the crates and keys a level and the daily
reward give, `rewardCrate`), `BOSS_TOKENS` and
`BOSS_CRATE_PRICE` and `SHOP` (the Shop page's discount, prices, limited items, the bundle's Mythic chance) and `PLAY_COINS` (what play pays: Nov 25) in settings.ts, `shop.ts` (`SHOP_ITEMS`,
`SHOP_FREE`), `BOT_LOOKS` and `QUICK_CHAT.packPrices` in settings.ts. `CRATE_BONUS.chance` (settings.ts): an opening's chance of a
bonus crate (0.25, Nov 24). `TRADES` (settings.ts, Dec 16): friend trades' switch, holds, limits and Belgium. `TRACKERS` (Dec 17): scoresheets' switch, the Forge's
price and tier odds, a crate's etching chance, slots, a forged copy's trade wait, how long games stay listed. `CRATE_OPEN.spinMs` (settings.ts): how long the crate opening's strip
spins (4 s, Nov 24); its other beats are in `crate-open/timeline.ts`.

## Tests and tools

- The Welcome Chest (Dec 23): unit core and server `welcome-chest.test.ts`; e2e `welcome-chest.spec.ts` (opened, then the real inventory, the filter, its page at every key size). The tutorials' crates and the walk: unit `tutorial-crate.test.ts` (core, server), `tutorial-crates.test.ts` (app); e2e `tutorial-crates.spec.ts`.
- Friend trades (Dec 16; the emailed check: `trades.test.ts`, "the emailed check", and `e2e/trades.spec.ts`): `packages/server/test/trade-stories.test.ts` (random stories beside a model, and requests at once: Dec 24); unit `packages/server/test/trades.test.ts` (both ways and a gift through the ledger, worn copies, the ledger agreeing;
  a changed offer after Ready, an old version refused, Back clearing confirmations; a retry with the same op id, both confirming at once; two
  trades racing on one copy, a copy gifted or deleted mid-trade; not friends, the switch off for a non-admin, no email, a new sign-in, a new
  way in, closed accounts; holds on copies after a purchase and after a trade, the starter and admin copies; expiry, pruning, one open trade a
  pair, cancel, deleting an account and its download; Belgium's refusals; "a crate board on your boards"), e2e `e2e/trades.spec.ts` (two
  signed-in admin friends trade through the API, each copy in the other's inventory; a non-admin refused while it's off; a worn crate board traded
  away and back stays off).
- Reversing a trade (Dec 17): unit `trades.test.ts`, "reversing a trade (Dec 17)" (both ways in one op, worn copies, the ledger and the
  daily check clean, the log on both accounts; the same form twice, a new press, two presses at once; partial: deleted, moved on, then the
  later trade reversed first; a forged copy with its etchings, out of an open trade, a banned taker; refusals and a deleted giver; and
  since the outside review: why in `reason` and in neither download; a side deleted afterwards, listed once; the one-sided count and
  warning; a copy moved on three times, reversed newest first; a copy that moves between the preview and the batch stops it all; a
  deleted taker, a closed giver); `payments-admin.test.ts`, "a trade's page (Dec 17)" (admins only, the preview, each side's count,
  `no-store`, Reverse from the page once, greyed after, the account pages with why, no download with it, "reversed" past the Log's 200
  rows, the one-sided warning on the page and in the confirm); e2e `trades.spec.ts`'s first test ends with an admin reversing the trade
  from the Payments tab.
- The bonus crate (Nov 24, Dec 23): unit core, server and app `bonus-crate.test.ts` (the pool; one op's two items, for series and boss crates;
  2,000 seeded openings at about 25% and even; retries and opens at once; the ones held from before; the API's switches; the words); e2e
  `crate-banner.spec.ts`, "crates: a bonus crate opens itself…", "Done on the first card goes to the bonus…", "Wear on the first card…",
  "a Transcendent ride as the bonus…" (its drawing never downloading, reduced motion, 360 x 640) and "a bonus crate held from before…".
  Scene `bonus-opening`: the whole opening with the longest words.
- The crate opening (Nov 24): unit `packages/app/test/crate-open.test.ts` (the clicks' times, the cues, every sound piece made and
  level, every ending's loudness K-weighted under the ticks', the stings climbing); e2e `e2e/crate-banner.spec.ts`, "the opening covers the whole phone screen or the computer's middle column…" (the layer's box,
  phone and computer, on top at its corners, the side columns uncovered; Done leaves the page under it where it was; `CRATE_SHOTS=<dir>`
  saves its stills); the crate specs wait for `.crate-opening .cox-reel` and `.reveal-card` on the layer. The shockwave (Dec 6): unit
  `crate-open.test.ts` ("the shockwave's thuds"); e2e `shop.spec.ts`, "boss tokens: …" (the page's answer rewritten: a rider landing plays
  it, a Common one doesn't) and `crate-banner.spec.ts`, "the Transcendent banner fits its words" (it plays before the banner). Frames:
  `scripts/crate-open-frames.ts video=1` and frame times `scripts/crate-open-perf.mjs` both take `q=` (a rider:
  `look=boss tier=mythic "q=rider=shopping-cart&fischer=0&tease=back"`), the frames script `reduced=1`. A tease in the frame check (Dec 6:
  main's flake, shop.spec's Boingo opening): `expectOpeningStart` checks one way only to the tease's plain spin's end (the stage's
  `data-tease-at`, on the strip's clock), then that the strip stays on the tease's two tiles (`data-tease-x`; tease.ts `StripPath.plainMs`,
  `span`); the Boingo test opens with the `?tease=shoot` test switch so it meets one every run.

- Unit: `packages/core/test/crates.test.ts` (rides: their slot, no crate, a look keeping its ride), `bot-looks.test.ts`, `packages/server/test/accounts.test.ts` (a ride in the ride slot only),
  `shop-buy.test.ts` (buying with coins, `SHOP_FREE` off), `claw.test.ts` (the claw machine: one token a play, refused with none, about 25%, the crate on a win, a retry, plays at once, guests, the seed only with TEST_SWITCHES, the admins' grant), `boss-tokens.test.ts` (the drop rule and its window, a race for the
  window's first place, which boss, guests where sign-in is set up, 10 moves / 5 minutes, solo timed by the server and counted once,
  the match room's count of picks, buying both ways, not enough, twice at once, admins' grants admin-only), `admin-copies.test.ts` (admins own one of every item, a ride too), `packages/app/test/blotches.test.ts`, `gift-tube.test.ts`,
  `icon-pixels.test.ts`.
- Play coins (Nov 25): unit `packages/core/test/play-coins.test.ts`, `packages/server/test/play-coins.test.ts`,
  `packages/app/test/squads-reward-line.test.ts`; the FAQ's words `packages/app/test/internal-handbook.test.ts`; e2e `e2e/xp.spec.ts` (a counted solo
  game's coins). The full list: [accounts.md](accounts.md), "Tests".
- Unit (Nov 6): `packages/server/test/ledger.test.ts` (an op replayed or raced applies once; each path's key; a 500-op reconciliation with deletes (a guest's sign-in moves nothing since Dec 14); append-only; each request id replayed; an open raced at each step, held by the test's SQL wrapper, answers one stored item byte for byte; the backfill twice is once; the static guard: no balance write outside `ledger.ts`, the claw's TODO); `ledger-do.test.ts` (a match room stopped between D1 and its storage drops once; Squads retried).
- Unit (Nov 9): `packages/server/test/rewards.test.ts` (a crate's open takes the crate and a key, refused without, two at once with one
  key; old crates to Winter; the boss crate pick); e2e `e2e/xp-rewards.spec.ts` (the Crates tab after a level-up, in the inventory layer over the end screen since Nov 22, an open, the padlock,
  the pick, +100 keys). The test helper `stockCrates` (server) and `giveCrates` (e2e) give crates and keys.
- Unit (Nov 6): `packages/server/test/welcome.test.ts` (the Welcome Crate: 5 not 4, abandoned games, races, the backfill, opening once, never tradeable, no purity, old inventories), `packages/app/test/hunchess-rides.test.ts` (every ride's colorway draws).
- The Shop page (Nov 9): unit `packages/core/test/shop.test.ts` (the discount, the key's price); `shop-buy.test.ts` (the key's buy); e2e `e2e/shop.spec.ts`, "the Shop
  tab's page" (the banner, the cards at full price with no ribbon or clock, "This crate isn't out yet.", the key bought or refused short, nothing moves; 2 a
  row on a phone, 4 on a computer; `SHOP_PAGE_SHOTS=<dir>` its stills) and "the shop page's width" (its Shop case is back).
- e2e: `e2e/welcome-crate.spec.ts` (the Welcome Crate end to end, Nov 6); `e2e/shop.spec.ts` (round 2: an admin's grants and both buys, the counts following; a counted Boss alone battle's token box,
  its start pushed back in the local database by `backdateSoloBattle`), `e2e/icon-editor.spec.ts`, `crate-banner.spec.ts`, `profile.spec.ts` (an admin's inventory too; rides: the inventory's Ride tab, the preview
  riding in boxes that don't move, the profile's pawn riding and Wearing; `giveItems` in `e2e/helpers.ts` gives items no crate holds,
  straight in the local database; Nov 15, "a shiny ride's shine stays inside its own shapes": a shiny pogo and crown worn, every
  shine's clip is its own Region's and no two clips on the page share an id with different shapes).
- The Transcendent banner (`.fischer-stage` in styles.css): its band slants but the words stay level, so its padding
  must clear the words' ends (about 0.06 of their width); `crate-banner.spec.ts` measures that every frame.
- Item polish (Nov 25): unit `crates.test.ts`, "a Smiley Face's expression comes from its seed…"; e2e `public-profile.spec.ts`, "four worn
  items all fit" (the smiley's tile reads "Smiley Face · Laughing"); `@perf` `perf.spec.ts`, "worn items playing on a slow phone" (local only).
  The fitting sheet's `live=1` plays the animations, `seeds=1,8,…` sets each card's seed (a smiley's expression), `width=` the page's.
- The fitting sheet: `npm run preview:items -- <scratch>/sheet.png items=<id>[,<id>]` (read the PNG; keep it out of
  the repo). `sheet=1` gives a short sheet to show a batch (cards, both pawns, `colors=`, `outfits=a+b;c`). `scale=1` or `scale=2`
  renders at that display scale, to look for stray pixels. A ride shows ridden on every skin (`with=pirate-hat` for a hat on the rider).

## Rules for this area (from `.claude/LESSONS.md`)

- Wherever an item is named, show the item (`ItemArt`, `Avatar`), never a swatch, emoji or icon in its place.
- A Region's clip id is `regionClip(p, name)` (`<paint id>-clip-<name>`, item-paint.tsx), its own namespace: any other id a drawing
  makes from `p.id` (a gradient, a mask, a clip of its own) never starts `-clip-`. Refer to a Region's clip only through `regionClip`
  (Nov 15: the pogo's "seat" region shared the rider cut's `-seat` id, and its shine slid across the preview as a rectangle).
- When a number describes a drawing (a purity), measure the drawing against the number over many cases, then test it.
- Every drawing asks core's `purityLook` what a purity draws; never test a blemish or purity number in the app (Dec 5). Look at a
  change with `npm run preview:items -- out.png looks=1 items=<ids>` (each purity look, and 0% with the switch off).
- A packed pixel value compared with a typed array's is made unsigned (`>>> 0`) first; a flood fill has a bound it
  can't pass; test a tool many times in a row on its own result.
- A crate opening is watched frame by frame from every place it opens (its page, a shop's "Open now", the claw machine), and nothing
  under it draws while it's up (`crate-open/cover.ts`; `watchOpening` and `expectOpeningStart` in e2e/helpers.ts). Dec 2.
- Where an animation starts is read from the animation (set to its first moment and back in one task), not from the first frame a test
  happens to get: on a busy runner that frame came about 120 px into the item's rise (Dec 5).
- Read an element's size before animating it: a paused animation with a delay already holds its first keyframe (the box read 340 px up).
  An element's CSS is its animation's first frame, or it flashes as the animation is made. Dec 2.

**Chat packs off (Nov 8, `CHAT_PACKS_SHOP` in settings.ts = false).** The shop has no Chat packs tab and nothing is for sale
(its Shop tab reads "Nothing is for sale right now."). The quick-chat picker offers only the free default lines. Owned packs
still send; no data is deleted. Guards: `packages/core/test/chat.test.ts`, "packs the shop stops offering"; `e2e/shop.spec.ts`,
"the shop has no … title"; `e2e/chat.spec.ts`, "quick chat picks in the profile".

**Retired chat packs (Dec 3, [2026-12-03-guest-chat-view.md](../decisions/2026-12-03-guest-chat-view.md)).** The four Unicode emoji
packs are `retired` in `packages/core/src/chat.ts`: Emoji Basics for good, and the paid Chess, Winter and Royal until they are redrawn in
our pixel art. A retired pack is off sale (the server refuses the buy with "That pack is off sale while it's redrawn." before the price
is checked, and its card is greyed), owners keep it in their stored inventory, and its lines resolve nowhere: the server sends none
of them and the app draws none. Saved picks of retired lines fall back to the defaults. The paid three keep their prices in
`QUICK_CHAT.packPrices` for when they come back.
