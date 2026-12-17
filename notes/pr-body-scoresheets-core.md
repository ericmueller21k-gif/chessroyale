## Scoresheets, part 1 of 4: core rules and stored data (no screens)

Eric, Dec 17: "All looks good very good." Everything behind `TRACKERS.enabled` (false: admins only). Full lane: please add `full-e2e`.

**What changed**
- **Settings:** `TRACKERS` (switch, forge price 500, tier odds 60/28/10/2, crate etching 25%, 3 slots, forged trade wait 30 days, games
  listed 90 days for a ban's take-back).
- **Core `scoresheets.ts`:** the 52 etchings (18 singles, 30 "X taken with Y" by the brief's spread, 4 Transcendent), `forgeable` with its
  own exclusion list, the forge's and a crate's rolls, the slot rules (`planForge`/`placeForge`), counting (`gameStats`, `gameEtchings`),
  `gameCounts`, the lines. Chess `etch-moves.ts` reads a game's moves (captures, en passant, promotions, castling, checks by piece, mates).
- **Stored data:** `etchings`, `etching_games`, `forges`; `items.no_trade`, `items.forged_at`; the ledger's `forge` kind (legs, the daily
  check's holdings, the erase). The download and deleting cover them.
- **Server:** `POST /api/shop/forge` (earned coins first, tier stored with the buy, once per request; Belgium and PAUSE_SHOP refused) and
  `POST /api/locker/forge` (once per forge, guarded on the copy as read). Crate and boss-crate opens roll a forgeable item's etching. The
  locker answers etchings and forges. Counting at a match's end in the result's own write: 1 v 1 and Weekly Cup games, 50 v 50, raids and
  Classic (each person's picks the crowd played), Squads (each person's own moves); never private, party, test, one-device, alone or
  banned (the pool and lock count, so nothing tells them). A person's ban takes the counts back; the schedule folds old games. Trades
  carry etchings, hold forged copies 30 days (also in the move itself) and never move `no_trade` copies.
- **Docs:** decision note, `docs/areas/scoresheets.md`, shop.md, payments.md, the areas index, `e2e/areas.json` (a new area).

**Player-visible:** nothing yet (no screens; the switch is off).

**Calls made** (the decision note): the etching is rolled at the use, never one the copy has; the crate's etching counts one slot, so 4/3
is the most; counted copies are those worn when the result is written; residents count as people (no tell); Boss Battle parties don't
count; the "void" is a person's ban, back 90 days; the lock counts as anyone's (the director's call, no tell).

**Tests run:** new `core/test/scoresheets.test.ts` (26), `chess/test/etch-moves.test.ts` (11, real PGNs), `server/test/scoresheets.test.ts`
(15), `server/test/scoresheets-count.test.ts` (9); every core and server unit suite and `npm run typecheck` pass locally.

**Changed test checks (old → new):**
- `server/test/ledger.test.ts`, the static guard's `BALANCE_TABLES`: nine tables → also `forges` (only ledger.ts writes it).
- `server/test/account-data.test.ts`, the pinned schema: → adds `etchings`, `etching_games`, `forges`, and `items.no_trade`, `items.forged_at`.
- None removed.

**For parts 2 to 4:** the screens read `locker.scoresheets` and the open's `etching`; `crateEtchingOddsLine()` for the odds panels;
`leg.forgeIn(…, "quest")` and `NewItem.noTrade` are ready for the quest and the Forge Crate.
