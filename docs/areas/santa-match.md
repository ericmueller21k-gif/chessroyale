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
  maze's host (`App.tsx`) asks the route (`dungeon/holiday/santa-match-net.ts` `askSantaMatch`) as he sees you, at his "!" (the
  dungeon's `onMeet`), keeps the answer for `SANTA_ASK_KEEP_MS` (45 s, inside the lobby's 60 s wait for you; his arrival takes
  about 15), and his fight (`onFight`) joins the lobby it answered as a party battle of one (`santaFight`, `joinLobby` with
  `santaMatchSettings()`), under the bosses' wipe. An answer that's missing or older is asked for again there.
  No answer (the server away, Santa or boss battles resting): the fight is a boss battle on the device, as a minion's, which
  wins no crate. A win ends the run and a loss costs what a minion's does. There is no guest case: guests never reach the
  dungeon (Eric, Dec 14; `docs/decisions/2026-12-14-no-guest-carryover.md`).
- **Nothing is lost when his match isn't played** (`state.ts` `callOff`: you're back where your move started, your token and
  life kept). That covers:
  - a limit's refusal (the answer's own `limit`, "on" or "day"; never the status alone, since the play rate limit answers
    429 too): no fight is made, and the maze's line says why (`SANTA_REFUSED_LINES`). It's said once his "!" has had its
    beat, before his lines (the director's second browser check, Dec 19: asked for as his fight started, it came after his
    whole arrival, about 17 s); an answer that comes after his fight's wipe is up calls it off under the wipe, as before;
  - a join that's refused or a lobby gone before the battle: `santaFight` stops waiting at once and you're back in the maze
    under the same wipe, never on a "Can't join" screen (`FightResult.unmet`);
  - backing out of its lobby or loading screen, or its lobby going while you wait there (`App.tsx` `unmet`, `leave`, the gone
    lobby's effect);
  - a match the server ends with no result.
  A resign or a leave once the battle is up is a loss. The confirm says so, by any one-seat match's boss (`match-exit.ts` `exitNote`; the maze
  is named only while `NetMatch.fromMaze`), and the end page is a boss battle lost alone ("Santa wins", no place).
- **The end card says where the crate is** in one line (`santaPrizeLine`, `prizeLineFor`, `SANTA_PRIZE_LINES`), from the
  server's answer and how he was fought (`App.tsx` `santaFought`: the server's vouched match or the device, and whether the
  account had the crate before the fight, asked beside the POST). "You won the Claus Crate" shows only on the run that won it.
  A refereed win whose save hasn't finished says it's still being saved. The device's line shows only after a device fight.
  The card keeps room for the longest line from its first frame (`TokenMazeProps.prizeLines`, `.dt-prize`), so the answer's
  arrival moves nothing.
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
  (`lobby.ts` `askHis`, `searchHis`, `hisSearched`): every legal move searched, then one drawn (`looseDraw`) by
  `SANTA_MATCH.serverDraw`, with `hatSteer`. The device is sent no `bossRequest` and no `bossBrain`. The engine server runs Stockfish,
  so the draw is set for about as many wins against him as against Maia at 1600; no Stockfish level allows that (Dec 23,
  `reports/santa-server-draw.md`).
  The Abominable Snowman keeps his level and the guard. Real Maia on the server would be a new container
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
- **The crate needs a run that got to him** (Dec 21; `santa-run.ts`, `dungeon.ts` `reachedSanta`). The account's saved run has beaten every
  minion on his way (core `SANTA_MATCH.way`; a unit test holds it to the maze).
  - The POST reads the saved run and keeps what it says in the lobby (`PartyLobby.santaRun`), so a run changed on another device
    meanwhile doesn't matter. Each loss spends the life the match was played on (`dungeon_runs.santa_lives`, `spendRun`), so a run gives
    one match a life, whatever the device saves after. A win, no result, or nobody coming spends nothing. A new run starts the count again.
  - **A loss the device missed** (the app closed during the match for longer than it waits, or on its result): the POST carries the
    run's own number (`Run.id`, drawn as it starts) and its lives. When the server counts fewer for that very run, it answers `{ left }`
    and claims no place and makes no lobby (`missedLoss`). The maze shows the loss by its usual line, and below zero the run starts over.
    An older run still saved never costs a new one a life, and a failed or late answer changes nothing.
  - Accepted: a win spends no life, so a player whose win waits can close the app and play again on the same last life. It still
    takes a clean refereed win within the day's 20 matches.
  - **He's never refused for it.** The server can't tell a skipped maze from saves that haven't landed. A clean win with no run
    waits (`claus_crate_holds`, status "waiting", no case raised; GET answers "waiting"), and `grantWaiting` gives the crate when a
    save proves a run, or when the maze next asks. A finished run counts only if it was saved after the match was asked for.
  - A person can give or close a waiting crate on the case page. A case opened since the win turns the wait into a hold.
  - **What a cheater can still fake:** the run is the device's word, since the minions are fought there. One hand-made save naming
    the six minions passes, and another starts the lives again. A run gives a match its life only if it was saved before the
    match was asked for: one saved during or after it proves the win too, without the server's count of the losses before. That costs an account and knowing the request. It wins nothing alone:
    he still has to beat Santa in the refereed match, under fair play, within the day's 20 matches, for a crate given once.
- **A flagged win holds the crate for a person** (`claus_crate_holds`, one row per account). It is held when:
  - the fair-play check of that match couldn't run, found a level above none, acted, or scored at or above the watch level (a watch by the room
    record alone, [fairplay.md](fairplay.md), never holds a prize);
  - fewer than `FAIRPLAY.score.minCounted` (8) of the player's own moves counted (`TOO_FEW_JUDGED`), since nothing then clears
    the win, and the hat rule lets a player skip their own judged turns;
  - more of the player's turns were left out for his powers than counted (`TOO_MANY_UNCOUNTED`; the result writer counts the
    match's "bossPower" skips). A piece aimed at his nice pawn makes a turn such a skip, so a player could choose which turns
    go unjudged. Counting those turns among the moves the hat rule allows is fair play's own job, queued by the director;
  - the account's case is in review, in the pool or banned, or on a watch that anything but an earlier held crate or the room record alone opened.
- **A hold raises a watch case** by the source `santa` with the reason, once per held match. That watch alone doesn't hold a
  later win (`santasOwnWatch`: the case's newest status line is Santa's, and no other automatic source has written since).
- **A person decides a hold** on the player's fair-play case page (`admin.ts` `clausCard`, "Santa's prize"): "Grant the Claus
  Crate" (`claus:grant`) or "Close without the crate" (`claus:void`), each with a reason, each logged on the case. A later clean
  win also grants the crate and closes an open hold, with a line on the case's log. A closed hold doesn't bar a later win.
- **`GET /api/dungeon/santa`** answers `{ prize: "granted" | "held" | "waiting" | "open" }` for the account.
- **The grant also unlocks the board keeper's three winter boards** (Dec 19; [shop.md](shop.md), "The winter boards"): `clausCrateWon` (one read of
  the grant's ledger op) answers the profile's `beatSanta` and `buyItem`'s check. A held win unlocks them once a person releases it; an admin's
  test win never does, as it never grants the crate.
- **Everything else is a boss battle's**: the result row, XP and the welcome crate. It pays no boss token, since its prize is the crate,
  and its coins come from the day's 30 (`soloPayRoom` "room": "This boss fight earns up to 30 coins a day.", with no (i), as our server plays
  the boss: `PlayCoins.refereed`; the Snowman's match too).
- **The account's data**: a hold and the last day's started matches are in the download (`account-data.ts`, the store
  `santaPrize`) and go with the account. A win saved after the account is gone settles nothing.

## Santa in Boss Battle (Dec 21)

- **The win that grants the crate unlocks him** (`CLAUS.unlocks`, `settleWin`, `releaseHold`): one `boss_unlocks` row (tower.ts
  `unlockBoss`), read by `towerUnlocks` for his card and every online pick. Clean, had, or released; never held, voided or an admin's test.
  Crates won before Dec 21: `SANTA_UNLOCK_BACKFILL` (santa-schema.ts) with the schema's step. Admins: Settings, Testing, "Santa unlocked"
  (`/api/admin/santa-unlock`, santa-unlock.ts; never the crate). Tests: `santa-unlock.test.ts`, `e2e/boss-select.spec.ts`.
- **He's told of once:** 1.5 s (`DUNGEON_TOKENS.unlockNoticeMs`) after the end card says "You won the Claus Crate", "Santa is now available in Boss
  Battle" shows over it (`UnlockNotice`, the Stranger's window; `santaJustUnlocked`). Only the run that won it: a held win released later, or a
  crate that can't be told from an earlier one, shows none. Test: `e2e/dungeon-santa-arrival.spec.ts`.
- **The admins' "off" lasts only until something writes his row again** (the review's N2): for an admin who has the crate, the next
  schema change's backfill or their next Santa win unlocks him again.
- **A crate granted during a rollout can unlock him late** (the review's N3): if an old version's lobby grants a crate after the new
  version ran the backfill, that account gets Santa at the next schema change or its next Santa win. It fixes itself.
- **A locked card shows no win** (the review's S1): a dungeon win that was held, voided or played on the device writes a won result
  without unlocking him, so his locked card has no ribbon and its title never says "Beaten" (`BossSelect.tsx`, `lockedIds`).

## Shared with the Abominable Snowman's match (Dec 21)

His refereed match and the golden present use this code ([snowman-quest.md](snowman-quest.md)). The limits, the start and the holds
are written once in `santa-match.ts`: a match's numbers, table and words (`RefereedMatch`: `SANTA`, his `SNOWMAN`), and a prize's table,
grant and words (`PrizeKind`: `CLAUS`, his `GOLDEN_PRESENT`). Santa's exports (`startSantaMatch`, `settleSantaWin`, `releaseClausHold` …)
are those with his, unchanged. A watch case opened only by a held prize (Santa's or the Snowman's: `PRIZE_SOURCES`) doesn't hold a later
clean win of either. The result writer's `refereedWin` is `santaWin` for any dungeon boss.

## Files

| What | Where |
| --- | --- |
| The route's work, the prize, the hold and its two decisions | `packages/server/src/santa-match.ts` |
| The run behind the match: read, proved, spent | `packages/server/src/santa-run.ts` |
| The hold's and the limits' tables (their own file, to keep the schema clear of an import cycle) | `packages/server/src/santa-schema.ts` |
| The refereeing in the lobby | `packages/server/src/lobby.ts` ("A refereed match", `askHis` and its family) |
| The result's hook, the engine pool it asks, and whether a lobby's match is still on | `packages/server/src/lobby-do.ts` (`writeResult`, `santaWin`, `servePhase2`, `refereeing`) |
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
  record from the server's numbers, a try again, no result, no engine server, Santa played though rested since), the prize (grant
  once, each reason to hold, too few judged moves, whose watch holds a later win, release, void, a later clean win), the account's
  data, the run behind the crate ("his crate needs a run that got to him": the saves, the POST, the writer and GET together), the result writer (the boss played, an admin's test, the strict step), the routes with both limits, and the case page's
  card and both decisions.
- `packages/server/test/engine-server.test.ts`: the referee's row is never refused and is its own.
- `packages/server/test/account-data.test.ts`: the new table's columns are pinned, and every table with a `user_id` is in a store.
- `packages/app/test/dungeon-santa-fight.test.ts`: the app's requests (a seat, a limit's refusal, null for every other no), the
  end card's line for each case, a meeting called off (back where the move started, the token back, no life spent, nobody
  beaten), and the wiring (the boss's fight asks the server first, the device's fight is the fallback, a fight that never
  reached its battle or ended with no result goes back in as one, the card's room for its line).
- `e2e/dungeon-santa-arrival.spec.ts`:
  - After his third line the maze asks the route and lands in the lobby it answered, against Santa. On the browser checks'
    server there is no engine server, so that match is the unvouched kind: it plays on the device and wins no crate.
  - A seat in a lobby that isn't there: back in the maze with nothing lost, and no "Can't join" screen in any frame.
  - The end card with Santa beaten is the same size and in the same place before and after the crate's line arrives.
  - A loss the device missed: closed on its result with two, one and no extra lives left, closed during the match, and told
    at his "!" on a device that walks up to him.
  A refereed match end to end has no browser check; the server's tests cover it.

## Open

- A saved run can be made by hand ("What a cheater can still fake"). Closing that means refereeing the minions' fights on the server.
- A visit to the maze that couldn't read the saved run sends nothing. If that read fails on the visit that beat him and on the next one,
  "Start over" there throws away the finished run a waiting win needs. The win then waits for the next run that gets to him.
- A match asked for in the moment before a lost one is written is played on the same life, so a run can give one match too many that
  way. Its win still needs a life left when it's written.
- The one-at-a-time limit asks a lobby by its code (`Lobby.refereeing`, tested on a fake runtime in `santa-match.test.ts`).
- His own no-result words on the match's results screen (the Hidden Boss's show until then; the maze has its own note).
- A page loaded again during his match (or the Snowman's) joins it as the maze's again, so its result or leaving goes back into the maze
  (Dec 22; `kept-result.ts` `keepMazeMatch`, kept from his battle on). Loaded again before the battle, or once the match has closed, it goes
  home, and the maze asks the server as he's next met (above).
- The end card's line when the crate wasn't won says to beat him again, which today means a new run of the maze.
- A limit's refusal stops the fight for now: a player past the day's 20 matches can't finish the maze until the oldest ages
  out. Playing him on the device there instead is one line in `App.tsx` if the director prefers it.
- A match that was made and never joined (the app closed, its join failed, or, now that it's asked for at his "!", the maze
  left or started over during his arrival) refuses the next walk up as "still on" for the join wait (60 s), until its lobby
  closes at its start time.
- Every line the maze says about his match is 62 characters or fewer (`SANTA_LINE_MAX`), two rows of the maze's line at
  320 px, measured in a browser on the PR: the longer ones took three rows and grew the line's box over the minimap.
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

Its screens have no chat and its result no line on ranking: a lobby of one seat has nobody else in it (`oneSeat`, game.ts; Eric, Dec 20).
