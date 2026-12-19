# Santa's match on the server, and the Claus Crate

Lane: the director, full lane (stored data, items, fair play). Santa himself, his art, lines and rules:
[dungeon-santa.md](dungeon-santa.md). The crate and its grant: [shop.md](shop.md), "The Claus Crate". Why it's built this way:
[2026-12-18-santa-server-match.md](../decisions/2026-12-18-santa-server-match.md), and for starting it from the maze,
[2026-12-19-dungeon-santa-fight.md](../decisions/2026-12-19-dungeon-santa-fight.md).

## How it works today

- **The server referees the whole match** (Eric, Dec 18, through the director's review of #1497: "make sure that those matches should
  probably get run on our server ... just so we can verify no cheating"). No device's word is in its result: the server holds the
  seed, plays Santa's moves, scores the player's turns and runs fair play on its own numbers.
- **The token maze starts it** (Dec 19; [dungeon-tokens.md](dungeon-tokens.md), "Santa's arrival"). After his third line the
  maze's host (`App.tsx`, the dungeon's `onFight`) asks the route (`dungeon/holiday/santa-match-net.ts` `askSantaMatch`) and joins
  the lobby it answers as a party battle of one (`santaFight`, `joinLobby` with `santaMatchSettings()`), under the bosses' wipe.
  No answer for any reason (the server away, Santa or boss battles resting): the fight is a boss battle
  on the device, as a minion's, which wins no crate. A win ends the run, a loss costs what a minion's does, and a match the server
  ends with no result calls the meeting off (`state.ts` `callOff`): you're back where your move started with nothing spent. The
  dungeon's end card asks where the crate is (`GET`, `santaPrizeLine`) and says so in one line (`SANTA_PRIZE_LINES`). There is
  no guest case: guests never reach the dungeon (Eric, Dec 14; `docs/decisions/2026-12-14-no-guest-carryover.md`).
- **`POST /api/dungeon/santa`** starts one: a party lobby of one seat that only the asking account can take
  (`santa-match.ts` `startSantaMatch`, `santaParty`; `PartyLobby.referee`), with `santaMatchSettings()` (core `settings.ts`: a boss
  battle of one against `SANTA_MATCH.boss` at `SANTA_MATCH.maia`). It answers `{ lobby, pass, seat }`, which the party socket takes
  as any party's. It needs an account (401 `SIGN_IN_FOR_SANTA` with none) and runs behind the same gates as any match: the guest
  gate, `mayPlay`, and the pauses `raid` and `boss:santa`. It adds no Durable Object, binding or container image: the lobby is the
  `Lobby` object every match uses. Its one new table is the hold's, made by the schema's own step (`ensureSchema`).
- **Santa's moves** come from the engine server alone, on the path the Hidden Boss's phase 1 fallback uses, made general
  (`lobby.ts` `askHis`, `searchHis`, `hisSearched`): every legal move searched, then one picked at his strength,
  `levelForMaia(SANTA_MATCH.maia)`, with `hatSteer`. The device is sent no `bossRequest` and no `bossBrain`. The engine server runs
  Stockfish, so his strength there is the stand-in level for his Maia rating. Real Maia on the server would be a new container
  image, which is Eric's to approve.
- **The player's turns** are scored from the engine server's search of the turn's position (`lobby.ts`, "A refereed match":
  `refereeAsk` at the turn's start, `refereeLock` at the lock, `refereeBoard`, then `applyScores` as two agreeing judges would
  give it). The device is sent no `scoreRequest` and no `prefetch`, and scores it sends are ignored.
- **Its searches have their own row** (`engine.ts`, the pool `"referee"`, `<day>:referee`): never refused and never the day's
  budget, as the Hidden Boss's. The health view shows the row's count. A cap is one line there when Eric wants one.
- **When the server can't referee:**
  - No engine server here (local runs, the browser checks, staging): the match is unvouched from its first turn and plays on the
    device as a party battle of one. It can be won, and it wins no crate.
  - The engine server silent for `RECLUSE_ONLINE.serverWaitMs` (60 s) on a turn, his or the player's: the match ends with no
    result, as the Hidden Boss's does. Nothing counts for or against the player.
  - A turn only a device can score, or a boss step only a device can answer (none in Santa's match today): unvouched, no crate.
- **The prize** (`lobby-do.ts` `writeResult`, `santaWin`; `santa-match.ts` `settleSantaWin`): a refereed, vouched win against Santa
  that wasn't abandoned settles the Claus Crate as the result is saved. Clean: `grantClausCrate`, once per account ever, the match
  as its source (`santaMatchId`: the lobby's code and start time), so a retried save grants nothing twice.
- **A flagged win holds the crate for a person** (`claus_crate_holds`, one row per account). It is held when the fair-play check
  of that match couldn't run, found a level above none, acted, scored at or above the watch level, or the account's case is open
  (watch, review, pool or banned). A hold raises a watch case by the source `santa` with the reason, once per held match. A match
  with no judged moves of the player's own is granted.
- **A person decides a hold** on the player's fair-play case page (`admin.ts` `clausCard`, "Santa's prize"): "Grant the Claus
  Crate" (`claus:grant`) or "Close without the crate" (`claus:void`), each with a reason, each logged on the case. A later clean
  win also grants the crate and closes an open hold. A closed hold doesn't bar a later win.
- **`GET /api/dungeon/santa`** answers `{ prize: "granted" | "held" | "open" }` for the account, for the screen to come.
- **Everything else is a boss battle's**: the result row, XP and the welcome crate. It pays no boss token (`soloPayRoom`: a party
  lobby), since its prize is the crate.
- **The account's data**: a hold is in the download (`account-data.ts`, the store `santaPrize`) and goes with the account. A win
  saved after the account is gone settles nothing.

## Files

| What | Where |
| --- | --- |
| The route's work, the prize, the hold and its two decisions | `packages/server/src/santa-match.ts` |
| The hold's table (its own file, to keep the schema clear of an import cycle) | `packages/server/src/santa-schema.ts` |
| The refereeing in the lobby | `packages/server/src/lobby.ts` ("A refereed match", `askHis` and its family) |
| The result's hook and the engine pool it asks | `packages/server/src/lobby-do.ts` (`writeResult`, `santaWin`, `servePhase2`) |
| The engine row and its count | `packages/server/src/engine.ts`, `packages/server/src/ops-admin.ts` |
| The routes | `packages/server/src/index.ts` (`/api/dungeon/santa`) |
| The case page's card and actions | `packages/server/src/admin.ts` |
| The match's settings | `packages/core/src/settings.ts` (`SANTA_MATCH`, `santaMatchSettings`) |
| The app's two requests and the end card's lines | `packages/app/src/dungeon/holiday/santa-match-net.ts` |
| Starting it from the maze, and its result going back in | `packages/app/src/App.tsx` (`santaFight`, the dungeon's `onFight`, `leave`) |

## What a frame costs

Nothing: the server's code draws nothing, and the app's side is two requests a fight at the most (one as it starts, one on the
end card), never in a frame. In a refereed match the device does less than in any other boss battle, since it runs no engine
search and loads no Maia network for his moves or the scores.

## Tests

- `packages/server/test/santa-match.test.ts`: the refereed lobby (one seat, the searches it asks, the device asked nothing, the fair
  record from the server's numbers, a try again, no result, no engine server), the prize (grant once, each reason to hold, release,
  void, a later clean win), the account's data, the result writer, the routes, and the case page's card and both decisions.
- `packages/server/test/engine-server.test.ts`: the referee's row is never refused and is its own.
- `packages/server/test/account-data.test.ts`: the new table's columns are pinned, and every table with a `user_id` is in a store.
- `packages/app/test/dungeon-santa-fight.test.ts`: the app's two requests (a seat, and null for every kind of no), the end card's
  three lines, a meeting called off (back where the move started, the token back, no life spent, nobody beaten), and the wiring
  (the boss's fight asks the server first, the device's fight is the fallback, a no-result ending goes back in as one).
- `e2e/dungeon-santa-arrival.spec.ts`: after his third line the maze asks the route and lands in the lobby it answered, against
  Santa. On the browser checks' server there is no engine server, so that match is the unvouched kind: it plays on the device and
  wins no crate. A refereed match end to end has no browser check; the server's tests cover it.

## Open

- His own no-result words on the match's results screen (the Hidden Boss's show until then; the maze has its own note).
- A known gap (the director, Dec 19: acceptable for now): a page reload in the middle of his refereed match comes back to the
  match, but its result no longer goes back into the maze, which counts the meeting as left. A win that way still settles the
  crate on the server, which is what matters.
- Before he's a playable boss outside the dungeon (the director's list, Dec 19; after the dungeon): his sounds (his victory and
  defeat are silent), `SAY_AT`, his select lines and `SELECT_SOUND`, a passive event for `PASSIVE_EVENTS` with boss-smoke
  coverage, his roster row in bosses.md and `BOSS_BLOCKS` in faq-content.ts, and a town intro if he's challenged outside the
  dungeon.
- The end card's line when the crate wasn't won says to beat him again, which today means a new run of the maze.
- The Ultimate Sleigh Ride's step on the server. A power step only a device can answer unvouches the match today.
- The God King's turns aren't in the fair record, as in every boss battle.
- A deep re-check that flags a win later doesn't take a granted crate back.
- A resident's flagged win is held with no case raised (fair play never opens one for a resident).
