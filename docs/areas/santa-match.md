# Santa's match on the server, and the Claus Crate

Lane: the director, full lane (stored data, items, fair play). Santa himself, his art, lines and rules:
[dungeon-santa.md](dungeon-santa.md). The crate and its grant: [shop.md](shop.md), "The Claus Crate". Why it's built this way:
[2026-12-18-santa-server-match.md](../decisions/2026-12-18-santa-server-match.md).

## How it works today

- **The server referees the whole match** (Eric, Dec 18, through the director's review of #1497: "make sure that those matches should
  probably get run on our server ... just so we can verify no cheating"). No device's word is in its result: the server holds the
  seed, plays Santa's moves, scores the player's turns and runs fair play on its own numbers.
- **Nothing starts it for players yet.** This is the server's half. No screen calls its route; the maze will, at its exit, once
  Santa's kit is on main (its own change).
- **`POST /api/dungeon/santa`** starts one: a party lobby of one seat that only the asking account can take
  (`santa-match.ts` `startSantaMatch`, `santaParty`; `PartyLobby.referee`), with `santaMatchSettings()` (core `settings.ts`: a boss
  battle of one against `SANTA_MATCH.boss` at `SANTA_MATCH.maia`). It answers `{ lobby, pass, seat }`, which the party socket takes
  as any party's. It needs an account (401 `SIGN_IN_FOR_SANTA` with none) and runs behind the same gates as any match: the guest
  gate, `mayPlay`, and the pauses `raid` and `boss:santa`. It adds no Durable Object, binding or container image: the lobby is the
  `Lobby` object every match uses. Its two tables, the hold's and the limits', are made by the schema's own step (`ensureSchema`).
- **An account has two limits at the POST** (`SANTA_MATCH.atOnce` 1, `perDay` 20; `claimSantaMatch`, table `santa_matches`),
  because every turn costs the engine server two full searches. One statement counts the account's rows and writes the new one,
  so POSTs side by side can't both pass.
  - A match still on: 409 with `SANTA_MATCH_ON`. A row counts as on until the server sees its lobby over. The POST asks the
    lobby itself (`Lobby.refereeing`), so a match that ended or closed frees its place at the next POST. **A lobby nobody
    joins closes at its start time** (`lobbyClosing`: a refereed lobby with no one in it, at `party.startBy`, 60 s after the
    POST), so a lost answer, an app closed before the join or a join that failed holds the account for a minute, not for the
    idle rule's hour (the delta review, Dec 19). A connect that's refused doesn't count as activity for any lobby, so nobody
    with a code can push its closing back. When both limits are in the way, or a POST beside this one took the place a stale
    row left, the answer is "on": the open matches are counted again after the claim fails.
  - The schedule prunes the table (`pruneSantaMatches`): a row goes a day after it began once it's over, and one never seen
    over after two days, so an account's download holds the last day's.
  - 20 started in any 24 hours: 429 with `SANTA_DAY_FULL`. A start that made no lobby gives its place back.
- **Resting Santa stops new matches and leaves a made one alone.** The POST checks `boss:santa`. A refereed lobby doesn't read
  the resting bosses again (`lobby.ts`, the constructor), so a match made before the switch still plays Santa, never another
  boss in his place.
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
  - A turn only a device can score: unvouched, no crate.
  - A step of his that is the player's own move, which only a device can answer: unvouched, no crate. He has none today.
- **His Ultimate Sleigh Ride** (`lobby.ts` `requestStep`, `rideAsk`; `bosses/santa-ride.ts`): the engine server picks it, so
  the ride asks no device and is never an unsearched one (the director, Dec 19: Eric's rule is a small edge, never a crushing
  one, and the cost is accepted; [2026-12-19-santa-ride-server.md](../decisions/2026-12-19-santa-ride-server.md)).
  - The same candidates a device searches (the step's ask) and the same pick (`pickRide`), in the same two looks: a glance at
    the position before and every candidate (`santa.rideScreenNodes`; the container searches at least 10,000 nodes a group), then
    a proper look at the position before and the `rideConfirm` nearest the target (`rideNodes`).
  - The engine server scores every legal move of a position, so his score in one is the best of his moves' there. It never
    says mate, so a position at `EXPECTED_DECIDED`'s bounds counts as one: never picked, and no ride from a decided position.
    In practice that is about a piece up either way, so in his prize match the sleigh crosses empty whenever either side is
    about a piece up. That is by design, not a bug.
  - About 54 positions a ride, each counted once on the day's referee row. The engine server is one queue for every match, so
    only `rideServerAtOnce` (4) are out at once, and another match's search waits behind a few of his.
  - `rideServerMs` (30 s) is the whole search's deadline. Nobody's clock runs meanwhile, and the screen says he is thinking.
    Past it the pick is from what is in, the proper look if it is whole, else the glance, with the proper look's numbers in
    place of the glance's wherever they are in, so a ride the look already found too big never lands. Each request carries
    the time left before the deadline, so nothing searches on for a ride that has ended. With no score for the position
    before, nobody rides. A pick he couldn't play on from is passed over for the next best. The hop rides only if the search
    picks it: it is the list's last candidate.
  - Any other step that asks an engine would land by its own fallback and stay refereed; none is in his match.
  - Before Dec 19 the ride's step asked the host's device and took the match off the server's word, so no win that saw a ride
    could reach the crate; that showed when the Sleigh Ride and this match met on main. Its first fix was the hop.
- **The prize** (`lobby-do.ts` `writeResult`, `santaWin`; `santa-match.ts` `settleSantaWin`): a refereed, vouched win against Santa
  that wasn't abandoned settles the Claus Crate as the result is saved. Clean: `grantClausCrate`, once per account ever, the match
  as its source (`santaMatchId`: the lobby's code and start time), so a retried save grants nothing twice.
  - `santaWin` reads the boss the match played (the result's `bossId`) as well as the one the lobby asked for, and refuses a
    match an admin's test trigger touched (`overrides.tested`).
  - The step is strict even when the save has turned lenient. A failed step throws, and the save runs it again.
- **A flagged win holds the crate for a person** (`claus_crate_holds`, one row per account). It is held when:
  - the fair-play check of that match couldn't run, found a level above none, acted, or scored at or above the watch level;
  - fewer than `FAIRPLAY.score.minCounted` (8) of the player's own moves counted (`TOO_FEW_JUDGED`), since nothing then clears
    the win, and the hat rule lets a player skip their own judged turns;
  - more of the player's turns were left out for his powers than counted (`TOO_MANY_UNCOUNTED`; the result writer counts the
    match's "bossPower" skips). A piece aimed at his nice pawn makes a turn such a skip, so a player could choose which turns
    go unjudged. Counting those turns among the moves the hat rule allows is fair play's own job, queued by the director;
  - the account's case is in review, in the pool or banned, or on a watch that anything but an earlier held crate opened.
- **A hold raises a watch case** by the source `santa` with the reason, once per held match. That watch alone doesn't hold a
  later win (`santasOwnWatch`: the case's newest status line is Santa's, and no other automatic source has written since).
- **A person decides a hold** on the player's fair-play case page (`admin.ts` `clausCard`, "Santa's prize"): "Grant the Claus
  Crate" (`claus:grant`) or "Close without the crate" (`claus:void`), each with a reason, each logged on the case. A later clean
  win also grants the crate and closes an open hold, with a line on the case's log. A closed hold doesn't bar a later win.
- **`GET /api/dungeon/santa`** answers `{ prize: "granted" | "held" | "open" }` for the account, for the screen to come.
- **The grant also unlocks the board keeper's three winter boards** (Dec 19; [shop.md](shop.md), "The winter boards"): `clausCrateWon` (one read of
  the grant's ledger op) answers the profile's `beatSanta` and `buyItem`'s check. A held win unlocks them once a person releases it; an admin's
  test win never does, as it never grants the crate.
- **Everything else is a boss battle's**: the result row, XP and the welcome crate. It pays no boss token (`soloPayRoom`: a party
  lobby), since its prize is the crate.
- **The account's data**: a hold and the last day's started matches are in the download (`account-data.ts`, the store
  `santaPrize`) and go with the account. A win saved after the account is gone settles nothing.

## Files

| What | Where |
| --- | --- |
| The route's work, the prize, the hold and its two decisions | `packages/server/src/santa-match.ts` |
| The hold's and the limits' tables (their own file, to keep the schema clear of an import cycle) | `packages/server/src/santa-schema.ts` |
| The refereeing in the lobby | `packages/server/src/lobby.ts` ("A refereed match", `askHis` and its family) |
| The result's hook, the engine pool it asks, and whether a lobby's match is still on | `packages/server/src/lobby-do.ts` (`writeResult`, `santaWin`, `servePhase2`, `refereeing`) |
| The engine row and its count | `packages/server/src/engine.ts`, `packages/server/src/ops-admin.ts` |
| The routes | `packages/server/src/index.ts` (`/api/dungeon/santa`) |
| The case page's card and actions | `packages/server/src/admin.ts` |
| The match's settings | `packages/core/src/settings.ts` (`SANTA_MATCH`, `santaMatchSettings`) |

## What a frame costs

Nothing: this is the server's code and draws nothing. In a refereed match the device does less than in any other boss battle,
since it runs no engine search and loads no Maia network for his moves or the scores.

## Tests

- `packages/server/test/santa-match.test.ts`: the refereed lobby (one seat, the searches it asks, the device asked nothing, the fair
  record from the server's numbers, a try again, no result, no engine server, Santa played though rested since), the prize (grant
  once, each reason to hold, too few judged moves, whose watch holds a later win, release, void, a later clean win), the account's
  data, the result writer (the boss played, an admin's test, the strict step), the routes with both limits, and the case page's
  card and both decisions.
- `packages/server/test/engine-server.test.ts`: the referee's row is never refused and is its own.
- `packages/server/test/account-data.test.ts`: the new table's columns are pinned, and every table with a `user_id` is in a store.
- No browser check yet: no screen starts the match. On the browser checks' server there is no engine server, so a match started
  there would be the unvouched kind.

## Open

- **The maze can be skipped** (the review of #1542, S2): any signed-in account can POST and fight Santa without walking the maze,
  whose run lives on the device. Accepted before launch; the two limits bound it. Before launch it needs a run token the server
  checks ([2026-12-19-santa-match-limits.md](../decisions/2026-12-19-santa-match-limits.md)).
- The one-at-a-time limit asks a lobby by its code (`Lobby.refereeing`, tested on a fake runtime in `santa-match.test.ts`). A match made and never joined holds its account as "still on" for the join wait (60 s), until its lobby closes at its start time.
- The screen: starting it from the maze's exit, his no-result words there (the Hidden Boss's show until then), and telling the
  player their crate is held.
- The ride's search has not run against the production engine server. Against the same engine locally (the review of #1567,
  Dec 19) a ride took 10 to 17 s on an idle queue: 270 to 400 requests, nearly all of it the glance. Each ride logs its time
  and how far it got, to tune `rideServerMs` and `rideServerAtOnce` from. Two rides at once roughly double each other's time.
- The engine server clears its hash (`ucinewgame`) on every request: about 20 of a glance request's 29 ms. A glance request
  that skips it would make the glance about three times faster, but needs a new engine image (the engine lane's, and Eric's).
- A deploy in the middle of a ride's search loses the searches that were out, and nothing asks them again: the ride waits
  for its deadline and picks from what was in.
- The ride's gain isn't carried into the board's running score online (a device's pick doesn't carry it either).
- The God King's turns aren't in the fair record, as in every boss battle.
- A deep re-check that flags a win later doesn't take a granted crate back.
- A resident's flagged win is held with no case raised (fair play never opens one for a resident).
