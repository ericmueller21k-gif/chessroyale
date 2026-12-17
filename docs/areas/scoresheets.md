# Scoresheets: etchings, the Forge and counting

Lane: the director (part 1 of 4: core and stored data, Dec 17; screens, the in-game pop and the quest come in parts 2 to 4). The design:
branch `claude/director-notes`, `notes/briefs/item-trackers.md` ("THE DESIGN NOW" and after). Decision:
[2026-12-17-scoresheets-core.md](../decisions/2026-12-17-scoresheets-core.md).

## How it works today

- **Behind `TRACKERS.enabled`** (false): only admins buy and use forges, and only admins' crate openings roll an etching. Counting runs
  for everyone, but only an etched copy counts, so while it's off only admins' copies do. Nothing a player sees yet (no screens).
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
- **A crate opening's etching** (locker.ts `openCrate`, boss-tokens.ts `openBossCrate`): `TRACKERS.crateChance` (25%) for a forgeable
  item, tier by the same odds, stored in slot 0 with the item in the open's op; every answer to the open names it (`etching`). Where
  `TEST_SWITCHES` is on, only when asked (`etch: true`). Core `crateEtchingOddsLine()` is the odds panels' line.
- **Counting** (server `scoresheets-count.ts`, `scoresheets-store.ts` `countStatements`), from the server's own record only, on the
  copies the player wears and owns when the result is written, in the result's own batch, keyed by game (written twice, counted once):
  - Ranked 1 v 1 and Weekly Cup games: each side's moves (chess `etchMoves`) and a win, with the game's row (ranked.ts).
  - 50 v 50, online raids, Classic: each person's picks the crowd played, kept on the lobby's record as rounds are played (`etch`, stored
    under its own key only when a round adds to it, as `fair`),
    then a win and (a raid won) a boss beaten (lobby-do.ts `lobbyEtch`). Only a matchmade lobby, no party, no test, not resting on one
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
- **The locker** answers `scoresheets: {etchings, forges}` where they're open to the account. Deleting a copy deletes its etchings;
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

## Settings

`TRACKERS` in settings.ts: `enabled`, `forgePrice`, `tierOdds`, `crateChance`, `slots`, `forgedTradeDays`, `voidDays`.

## Stored

`etchings` (copy, etching, slot, tier, folded counts), `etching_games` (each counted game's counts, by etching, game and player),
`forges` (tier, source, got, used on which copy), `items.no_trade`, `items.forged_at`. In the account's download ("scoresheets").

## Tests

Unit: `packages/core/test/scoresheets.test.ts` (the catalogue, one test per exclusion, rolls, slots, counting, which games count,
trades' holds), `packages/chess/test/etch-moves.test.ts` (real PGNs: the Opera Game, Teed vs Delmar, the Saavedra study; en passant,
promotions, king captures, discovered and double checks, castling), `packages/server/test/scoresheets.test.ts` (buy, use, crate
etching, trades, counts, the ban, the fold, deleting), `scoresheets-count.test.ts` (each mode's counting and its rules). No e2e yet.
