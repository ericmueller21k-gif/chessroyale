# Etchings: the blacksmith, the Forge Crate and counting

Lane: the director (part 1 of 4: core and stored data, Dec 17; part 2: the screens, Dec 17; part 3: in game, Dec 17; part 4: the Item
Forger quest and the Forge Crate, Dec 17). The design: branch `claude/director-notes`, `notes/briefs/item-trackers.md` ("THE DESIGN NOW"
and after). Decisions: [2026-12-17-scoresheets-core.md](../decisions/2026-12-17-scoresheets-core.md),
[2026-12-17-scoresheets-screens.md](../decisions/2026-12-17-scoresheets-screens.md),
[2026-12-17-scoresheets-ingame.md](../decisions/2026-12-17-scoresheets-ingame.md),
[2026-12-17-item-forger-quest.md](../decisions/2026-12-17-item-forger-quest.md),
[2026-12-30-blacksmith.md](../decisions/2026-12-30-blacksmith.md).

**Words (Dec 30):** players read one word, "etching", for what he sells and what's on an item, and "the blacksmith" for the walrus. The code
and the tables keep `scoresheets` and `forge` (a forge: an etching bought or won and not used yet).

## How it works today

- **On for everyone since Jan 1, 2027** (`TRACKERS.enabled`). Off, only admins buy and use forges, and only admins' crate openings roll an etching. Counting runs
  for everyone, but only an etched copy counts, so while it's off only admins' copies do. Players see the walrus and his window, its
  button greyed ("The blacksmith isn't open yet."); every other screen shows etchings only where they exist (admins' copies).
- **The screens** (part 2, Dec 17; the approved mockups):
  - **The walrus** (`characters/walrus.ts`, the town shop's second keeper, `shops.ts` `TOWN_SHOP.aside`) at his forge in the seasonal stall's
    corner (`pawnshop-art.ts`, the `forge` piece). His card (`town/board-cards.tsx` `aside`) is **his window**
    (`scoresheets/Forge.tsx` `ForgeWindow`): him at work with one sentence of what an etching does, an example row, the three terms before you
    pay (how many of your items can be etched, or the kinds while he isn't open to you; it counts online games while worn; no trade for 30 days), your unused etchings by tier (Use), the
    tiers' odds and the rarest etching's chance (`forgeRows`; [shop.md](shop.md), "A buy's odds"), and the button with its price at the
    bottom, greyed in place with the reason under it. The server's refusals (Belgium, the shop resting) show on that line. Walking up to him
    stops you on row 4, clear of him; row 3 talks to him too.
  - **The flow** (`ForgeFlow`), all on the crate opening's layer: the picker (each stored copy its own tile, greyed with why: the inventory's
    `scoresheets.blocks`; with nothing to etch, why, and a button that opens the Forge Crate there), the replace step on a full item (core
    `planForge`), his hammering (`walrus.ts` `etch`: three strikes on your item, `ETCH_ITEM` its place, a line of his), and at the last
    strike the reveal: the tier big, the etching's row and what it counts, the item, Wear it and Done. A just-bought one's tier isn't said
    before that, but on the replace step. Later, Escape or the back gesture before the hammering keeps it in his window; while an etch is
    under way nothing closes it or changes the item, and what shows and is worn is always the item the server answers (a lost answer's too). Back closes his window too, after the
    flow over it (`OnTop`); the end page's window and the 1 v 1's card are `OnTop` of their game; the Forge Crate's opening has a `BackStep`.
  - **His sounds** (`characters/walrus-sounds.ts`): each quieter than a piece's move; at his forge his idle taps fade with your distance.
  - **The item card's plate** (`scoresheets/etchings.tsx` `EtchPlate`: "ETCHINGS 3/3"): the Inventory's preview,
    each worn row on a profile (`PublicProfile.etchings`, by slot), and Check your trade (`oneTrade`'s `etchings`). An etching's name is
    whole (Dec 24): smaller down to 11 px, then on two rows (`useFitLines`), the row 22 px. **Tiles:** the mark
    (`SheetMark`) in the Inventory, at the picture's left so it covers no word or number (Dec 30), on a public profile's worn tiles (a tap there shows that item's etchings, Dec 30), and in trades, top right; a copy with etchings never stacks in the Inventory.
  - **The end page** (`scoresheets/EndScoresheets.tsx`): one line at the quest box's foot, as wide as the box in every language, when a worn copy counted this game, always one row: its best count
    (core `bestCount`: "Captures with a rook 1,235 +2 ›") or the round number it reached; its popup lists each with its +N. From `GET /api/scoresheets?game=CODE` once the XP has come (a game that gave none too): what the server recorded for that game (`etchingsAdded`), never a kept count.
  - **Crate openings:** the reveal card shows an opening's etching; the odds panels have an "Etchings" row (`crateEtchingOddsLine()`).
  - **The Handbook** has "Etchings" once the switch is on; the internal handbook has the whole catalogue.
- **In a 1 v 1** (part 3, Dec 17; `scoresheets/DuelEtchings.tsx`): queue games and the Weekly Cup's only. Every other mode has no pop and
  no tap view (their counts still go up).
  - **What's sent:** each player's `DuelPlayerView.etchings` (core `WornEtching`): the crate etching (slot 0) on each copy they wear, and
    `forged` (Dec 30): the forged ones, apart because an older app reads `etchings` as one an item. Counts as the game began. Under 3 KB
    with every slot full, sent when the phase changes, never with a move. Ranked's `duelEntrant` takes them from the inventory's read where scoresheets are open to the player (an
    admin's while the switch is off); the Cup's pairing reads them with `wornEtchingsOf`, only once `TRACKERS.enabled` is on. The test
    ladder's game is seated without them (it never counts).
  - **The pop:** each device reads the moves as they come (chess `etchMove`, core `etchPops`) and pops a worn etching, forged too,
    the first time in the game a move adds to it (Eric, Dec 30: once a game; `popsPerGame`), and again, in gold, as its count passes a round
    number (`roundPassed`: 100, 500, every 1,000), in that player's strip just before the clock (a computer: before the line before it), on both screens: its mark, name and count now
    ("PIECES TAKEN 42"). It fades in, holds and fades out in `TRACKERS.popMs` (3.2 s); pops that come together show one after another (at
    most `popsWaiting`, a round number first; one left out isn't shown later). Your own play `etchPop`, a soft sound. It never covers a word, a clock or the
    board: short of room it takes the rank's place, whose words, then emblem, fade out meanwhile (`data-pop`); shorter still it shows only the mark and the count; with no room even then it lies over the pieces taken, by the clock. Taps go through it, and nothing moves. A Transcendent pops for its piece's
    captures and checks, never a plain move. Moves already played when the screen opens (a reconnect) don't pop; a win counts at the end.
  - **The tap view:** a player who wears an etching has their pawn as a button: a card with each such item, all its etchings and their
    counts now (smaller rows past 6, so every slot full fits a 360 x 640 phone unscrolled). As it opens the piece picked up is let go; any tap closes it and still counts where it lands (one on the card only closes it, and then the board takes no press where it was for `TRACKERS.cardRestMs`: a double tap never plays a move); so do a move by either side and your turn starting.
  - **Focus mode** ([ranked.md](ranked.md), "Focus mode"): its game has no pawns, so no pops and no tap view.
- **Etchings** (core `scoresheets.ts`, `ETCHINGS`, 52): 18 singles (Silver 6, Gold 7, Platinum 5), 30 "X taken with Y" (Silver 13, Gold
  11, Platinum 6: a big piece taken by a small one is rarer), and 4 Transcendent (Queen's Guard, Rook's Rampart, Knight Errant, Bishop's
  Mitre), each counting its piece's captures, moves and the checks it gives. Ids are stored on copies: never rename one.
- **Which copies** (core `forgeable(def, copy)`, its own list apart from trading's): never an admin copy, a resident's, the Welcome
  Crate's items or any HunChess ride, or the Weekly Cup chest's item; then Legendary or Mythic items, rides and top-spin wins. The same
  check gates a crate opening's etching. Each refusal has its line (`FORGE_LINES.block`).
- **The Forge** (`POST /api/shop/forge {request}`, server `scoresheets.ts` `buyForge`): `TRACKERS.forgePrice` (500) coins through
  `applySpend` (earned first), one ledger op `forge:<ledger id>:<request>`. The tier (`TRACKERS.tierOdds`: 60/28/10/2) is rolled before
  the spend and stored as the forge's row, so a retry answers the same forge. Refused without a forgeable copy (409), short of coins
  (402), in Belgium (`crateBuyingHere`), while the shop rests (`PAUSE_SHOP`). Forges are a balance (`forges`, ledger kind `forge`),
  never tradeable.
- **Using one** (`POST /api/locker/forge {forge, item, replace}`, `useForge`): core `placeForge` decides where it goes. Slot 0 is the
  crate's (never replaced); singles take 1 and 2; a Transcendent takes all three (slot 1) and replaces every forged one; a single over a
  forged Transcendent replaces it; on two singles the player names one. `replace` must name exactly what goes (the screen's confirm). The
  etching is rolled now, evenly from its tier, never one the copy has. One op `forge-use:<forge id>` (a forge is used once), guarded on
  the copy's etchings as read ("This item changed"). A replaced etching goes with its counts. The copy's `forged_at` is set.
- **A crate opening's etching** (inventory.ts `openCrate`, boss-tokens.ts `openBossCrate`): `TRACKERS.crateChance` (25%) for a forgeable
  item, tier by the same odds, stored in slot 0 with the item in the open's op; every answer to the open names it (`etching`). Where
  `TEST_SWITCHES` is on, only when asked (`etch: true`). Core `crateEtchingOddsLine()` is the odds panels' line.
- **Counting** (server `scoresheets-count.ts`, `scoresheets-store.ts` `countStatements`), from the server's own record only, on the
  copies the player wears and owns when the result is written, in the result's own batch, keyed by game (written twice, counted once):
  - Ranked 1 v 1 and Weekly Cup games: each side's moves (chess `etchMoves`) and a win, with the game's row (ranked.ts).
  - 50 v 50, online raids, Classic: each person's picks the crowd played, kept on the lobby's record as rounds are played (`etch`, stored
    under its own key only when a round adds to it, as `fair`),
    then a win and (a raid won) a boss beaten (lobby-do.ts `lobbyEtch`; a drawn 50 v 50 or raid is neither, for its first place too). Only a matchmade lobby, no party, no test, not resting on one
    device's word, with another account in it.
  - Squads: each person's own moves (a relay's, a pair's pick that played, a vote's voters for the move played; never a seat a bot played
    that half, `squadsEtchPeople`) and a win (1st), with their reward's row (squads-do.ts `squadsEtch`), on the same rules.
  - Never: solo, bots, the Battle Tower, Boss Battle parties, private lobbies, the test ladder, a banned account. Fair play's pool and lock
    count as anyone's (the director, Dec 17: the lock is silent; a ban takes the counts back).
- **Any ban** (fairplay.ts `setCase`: a person's, evasion's, any later one) takes back what the banned player's listed games added,
  wherever those copies are now (`voidEtchings`, in the ban's own write; again, nothing more). Games are listed `TRACKERS.voidDays` (90);
  the 15-minute schedule then folds them into the etching's totals (`foldEtchings`). An account deleted before a ban keeps what its games
  added to copies others hold (they name nobody by then).
- **Trades** carry etchings (they're the copy's). A copy a forge was used on waits `TRACKERS.forgedTradeDays` (30) from then (core
  `copyTradeableAt`, also checked in the move itself); a copy marked `items.no_trade` never trades.
- **The Item Forger quest** (part 4; `QUESTS.forger` in settings.ts: Play 5 games, 250 XP, a Forge, the Forge Crate; no coins): a quest
  row of its own (`quests.period` 'once', its id a hash of the account's: server quests.ts `dealForger`), dealt on GET /api/quests where
  scoresheets are open to the account, once ever (its row stays when done; accounts that existed get it on their next read). First among
  the dailies on the quests card, its reroll greyed ("can't be swapped"), its picture the dull sword; shown until the XP day it was done
  on ends. Any finished game counts ("any"). The finishing game's one quest op pays the XP, a Forge (`leg.forgeIn`, source "quest", its
  tier rolled then and stored) and the Forge Crate (`leg.forgeCrateIn`), guarded on the account having none; the result's card says
  "Quest done: Item Forger · +1 Etching · +1 Forge Crate". Its row shows only where scoresheets are open (switched off, it's hidden; its
  count goes on). Its reward's crate is captioned "Crate", as every quest crate (its art says FORGE). The test switch
  `?quests=item-forger:4,…` sets it, refused once the account has its Forge Crate (no row held at 5 of 5 unpaid); a list without it
  holds it as done.
- **"Quest complete!"** (`scoresheets/ItemForger.tsx`, on home): due while `forge_crates.seen_at` is empty (the inventory's
  `scoresheets.crate.notice`); after the quests card closes in that visit, or by itself as the visit's one pop-up. It says the two steps in order.
  With the crate shut its button is Open the crate, opened right there on home, whose card has "To the blacksmith"; with it opened, Go there.
  Both open Chess Town and, once it's drawn, walk you in at the town shop's door and up to him, his window opening by itself
  (`town/spot.ts` `goToRoom(home, keeper)`, Town.tsx). Later, Go there, Escape, a tap outside or 3 seconds on the screen (hub.md, "Notices show once") makes it seen for good (POST
  /api/locker/forge-crate/seen); the crate's opening does too, from home, the Shop or his picker, once the item is on screen, so a lost answer (OK, or Try again: the same item) brings it back.
- **The Forge Crate** (`forge_crates`, one per account; core `FORGE_CRATE_ID`, `forgeCrateItems`, `rollForgeCrate`): under Ready to open
  while held (`Crates.tsx` `ForgeCrateRow`, its own art `ForgeCrateArt`). Opening it (POST /api/locker/open `{crate: "forge-crate"}`,
  server scoresheets.ts `openForgeCrate`, one op `forge-crate-open:<ledger id>`) gives one item evenly from every forgeable Legendary and
  Mythic item that isn't a ride or the Mythic Crate's secret prize, with a crate's etching roll, as a copy marked `items.no_trade`
  (forgeable, never traded). No spin: the reveal card at once, "Not tradeable", "From your Forge Crate. The blacksmith in
  the town shop can etch it."
- **The inventory** answers `scoresheets: {etchings, forges, crate?}` where they're open to the account. Deleting a copy deletes its etchings;
  deleting an account deletes its copies' etchings and forges, and its games on others' copies stay there naming nobody.

## Where the code is

| What | Where |
| --- | --- |
| The catalogue, `forgeable`, rolls, slots, counting, `gameCounts`, lines | `packages/core/src/scoresheets.ts` |
| Reading a game's moves as etchings see them | `packages/chess/src/etch-moves.ts` (`etchMove`, `etchMoves`, `etchPlies`) |
| Tables, reads, the count, void and fold statements, the download and erase | `packages/server/src/scoresheets-store.ts` |
| The Forge's buy and use | `packages/server/src/scoresheets.ts`; routes in `api.ts` |
| Counting per mode | `packages/server/src/scoresheets-count.ts`; `ranked.ts`, `lobby.ts`/`lobby-do.ts`, `squads-lobby.ts`/`squads-do.ts`; `accounts.ts` `recordResult` |
| The forge's ledger legs | `packages/server/src/ledger.ts` (`leg.forgeIn`, `leg.forgeOut`) |
| The screens: his window and the flow, the sword's picture, the plate and rows, the end page's line, the scenes | `packages/app/src/scoresheets/` (`Forge.tsx`, `forge-swords.ts`, `etchings.tsx`, `EndScoresheets.tsx`, `scenes.tsx`, `forge.css`, `scoresheets.css`) |
| The walrus and his forge | `packages/app/src/characters/walrus.ts`, `walrus-sounds.ts`; `town/shops/pawnshop-art.ts` (`forge`), `shops.ts` (`TOWN_SHOP.aside`) |
| In a 1 v 1: the pop, the tap view, their scenes | `packages/app/src/scoresheets/DuelEtchings.tsx`; `screens/Duel.tsx` (`DuelStrip`'s `etch`); core `etchPops`, `etchingNow`, `WornEtching`; server `scoresheets-store.ts` (`wornInGame`, `wornEtchingsOf`), `ranked.ts` (`duelEntrant`), `event-do.ts`, `test-ladder.ts` |
| The screens' reads | server `locker.ts` (`scoresheets.blocks`), `accounts.ts` (`publicProfile` `etchings`), `trades.ts` (`oneTrade` `etchings`), `api.ts` (`GET /api/scoresheets`) |
| The Item Forger quest (part 4) | settings `QUESTS.forger`; server `quests.ts` (`dealForger`, its completion legs); app `components/QuestsOverlay.tsx`, `scoresheets/ItemForger.tsx`, `scoresheets/sword-art.tsx`, `screens/Home.tsx` |
| The Forge Crate (part 4) | core `scoresheets.ts` (`forgeCrateItems`, `rollForgeCrate`); server `scoresheets.ts` (`openForgeCrate`, `seenForgeCrate`), `scoresheets-store.ts` (`forge_crates`), `ledger.ts` (`leg.forgeCrateIn`, `forgeCrateOut`); app `screens/Crates.tsx` (`ForgeCrateRow`, `ForgeCrateOpening`), `components/Items.tsx` (`ForgeCrateArt`) |

## Settings

`TRACKERS` in settings.ts: `enabled`, `forgePrice`, `tierOdds`, `crateChance`, `slots`, `forgedTradeDays`, `voidDays`, `popMs`, `popsWaiting`, `popsPerGame`,
`roundCounts`, `roundEvery`. The
Item Forger: `QUESTS.forger` (`target` 5, `xp` 250, `forges` 1, `forgeCrates` 1); the Forge Crate: `FORGE_CRATE_ID`, `FORGE_CRATE_NAME`.

## Stored

`etchings` (copy, etching, slot, tier, folded counts), `etching_games` (each counted game's counts, by etching, game and player),
`forges` (tier, source, got, used on which copy), `forge_crates` (got, its pop-up closed, opened to which copy), `items.no_trade`,
`items.forged_at`. In the account's download ("scoresheets"); the Item Forger's row is the quests' (`quests.period` 'once').

## Tests

Unit: `packages/core/test/scoresheets.test.ts` (the catalogue, one test per exclusion, rolls, slots, counting, which games count,
trades' holds), `packages/chess/test/etch-moves.test.ts` (real PGNs: the Opera Game, Teed vs Delmar, the Saavedra study; en passant,
promotions, king captures, discovered and double checks, castling), `packages/server/test/scoresheets.test.ts` (buy, use, crate
etching, trades, counts, the ban, the fold, deleting, the screens' reads), `scoresheets-count.test.ts` (each mode's counting and its rules),
`packages/app/test/town-shop.test.ts` (the walrus's squares), `walrus.test.ts` (his sounds under a move's; his strikes). Part 4: `packages/server/test/quests.test.ts` ("the Item Forger": dealt
once, paid once, the Forge's tier stored, shown then gone, the test switch, download and delete), `scoresheets.test.ts` ("the Forge
Crate": opened once, forgeable non-rider `no_trade` copy, the etching roll, refused in trades), core `quests.test.ts` and
`scoresheets.test.ts` (its pool and roll). E2E: `e2e/scoresheets.spec.ts` (the window greyed with why; one bought, kept, an answer
lost, used, worn, a replace; the Inventory's mark and plate; the picker's 60 items scrolled, a slow etch, the back gesture; the first etching from the pop-up, its answers lost, and from his empty picker; the Item Forger's 5th
game, the crate's reveal, a trade refusing its copy; a 1 v 1's
capture popping for both players once, a round number, a game in Focus mode (none of it, and it still counts), a pawn's tap; the full tap card, the end page's line, a profile's tile); `e2e/perf.spec.ts` "the blacksmith on a slow phone" and "the 1 v 1's
scoresheet pops on a slow phone" (@perf). Scenes: `forge-*`, `scoresheet-*`, `duel-etch-*`, `forger-quest`, `forger-done`,
`forge-crate-reveal`. Unit (part 3): core's pops, `roundPassed`, `bestCount` and `etchingNow`; the server's worn etchings (queue and Cup), the test ladder's
seat without them.
