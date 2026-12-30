# Matchmaking, lobbies and ranked

Lanes: `hub` (joining and filling a lobby, the queue screen), `ranked` (the matching rules and the rating math),
`ops` (the matchmaker's plumbing under load: [ops.md](ops.md)).

## How it works today

- **Guests** (Dec 14, [2026-12-14-guests-bosses-only.md](../decisions/2026-12-14-guests-bosses-only.md), replacing Dec 2's daily 50 v 50): where sign-in is set up, no queue, party or lobby takes a guest: the guest gate refuses each before its route runs (`guest-gate.ts`), and home greys them with the sign-up prompt. `mayPlay` still refuses a request with no signed-in account.

- **"Play now" is the queue.** POST `/api/play` hands the press to the matchmaker (a Durable Object), which answers
  with a lobby code, or "Servers are busy, you're in line: about N s" with a ticket to ask again with.
- **One queue per mode and type** (`queueName`): crowd-default, crowd-botsoff, raid-default, raid-botsoff; each with an engine pool's
  own (`.engine`) for accounts fair play pooled, set from the account on every ask (Squads too; a party with a pooled member queues
  there), never by the browser; its lobbies seat no newcomer from the other side ([fairplay.md](fairplay.md)). Ranked 1 v 1 keeps one
  queue (HunChess AntiCheat, Dec 2): a pooled account's ticket says so (`pool`, from the account; a resident's `resident`), and
  `poolMayMeet` pairs it only with another pooled ticket or a resident in range. **People first (Eric, Dec 29: "a 1-minute idle until a bot"):** a resident may take a person's game only once that person has waited `RESIDENTS.duel.joinAfterMs` (60 s) and up to `joinSpreadMs` (10 s) more, drawn once for each search, or someone they'd have met has come (`residentMayJoin`, `noteMet`; [decision](../decisions/2026-12-29-bots-wait-a-minute.md)); two people, or two residents, meet as ever. A search whose ticket left the line without a Cancel (a phone asleep) goes on with its wait if it asks again within `WAITED_KEEP_MS` (60 s). A new account's `crossAfterMs` is over by then, and a resident takes a pooled new account whatever else it could do (`residentTakes`, #1139's delta 2 review). Residents' ratings reach the pool's (Dec 2: about a third spread over 1,800 to 2,900, and the residents' gate lets in a rating band nobody in line holds first, `RESIDENTS.duel.queue.bands`; a resident whose label changes has its 1 v 1 rating set to it once, with a placement's deviation: server `residentLabel` on its sign-in), so a ticket at any rating finds one soon after its wait (medians 67 to 70 s, 9 in 10 within 78 to 119 s; `scripts/residents/spread-estimate.ts`; [decision](../decisions/2026-12-02-residents-spread.md));
  a ticket made before a pooling or a release is dropped on its next ask, so the app asks afresh. Its Cancel still asks the old `.engine` queue. The three
  matchmaking types, picked on the home screen under the mode and remembered per device:
  - **Default:** real players; bots fill the empty seats once the lobby has waited `MATCH_FILL_SECONDS` (60 s; 8 s in
    the e2e suite). Bots pop into the seats over `FRONT_DOOR.fillShowMs`.
  - **Bots off:** real players only. A 50 v 50 waits until it's full; a raid starts at 50, or after the minute with at
    least `MATCHMAKING.raidBotsOffMinPlayers` (10). A seat whose person has been gone `botsOffSeatHoldMs` is freed.
    "Switch to Default" moves you to Default's queue with your wait counting (bots no sooner than `switchMinWaitMs`).
  - **Solo:** you and bots, at once, played in your browser (it never touches the matchmaker or the live counts). The
    queue screen fills first (`soloFillMs`, `soloHoldMs`).
- **The queue as pure logic** (`queue.ts`): a PLAY press is a ticket held in memory, one per account (Dec 17: every queue's ticket
  carries its account, `info.uid`, so a second tab's press is the same ticket while it's in line or being seated); tickets are seated in
  batches (one seat reservation per ticket, but one per account: an account already holding one in that lobby, or seated there, is
  placed holding nothing more, and its hold goes as it takes its seat: `lobby-do.ts reserveSeats`; a Squads lobby does the same for solo
  players, from memory: `squads-do.ts reserveGroups`; a lobby that no longer takes players takes no ticket, its own players' included;
  [decision](../decisions/2026-12-17-holds-per-account.md)); admission is limited per second and by `maxPlayers` on the servers
  (`CAPACITY.queue`, `CAPACITY.overload`). `MatchRules.group` splits a batch into groups that must not share a lobby
  (where ranked's skill bands will go); the default keeps everyone together in the order they pressed.
- **A held seat whose player never connects** (Dec 24, [decision](../decisions/2026-12-24-held-seats.md)): the matchmaker keeps the lobbies it
  filled (`earlier`, in memory), and once their holds lapse (`reservationMs`, 20 s) offers the free seats to the next players first, while a
  lobby still waits. All due are asked at once; one that has started, or gives no answer in a second, is forgotten. 50 v 50 and raids, not
  parties. In too late, the app asks again behind the queue screen, twice at most (App.tsx `askingAgain`; not a party's member). Tests:
  `held-seats.test.ts`, `matchmaker.test.ts`, `busy.spec.ts`.
- **Play again** (Dec 24; [2026-12-24-layout-fixes-17.md](../decisions/2026-12-24-layout-fixes-17.md)): the result stays, its button greyed,
  until the next queue or party screen is there (App.tsx `nextFrom`; 50 v 50 and Squads). Tests: `matchmaking.spec.ts`, `squads-play.spec.ts`.
- **A seating that fails** (a lobby or game that couldn't be opened, or any call in it that threw: `create`, `reserve`,
  storage; docs/decisions/2026-10-17-seating-throw-puts-back.md): `form()` catches it in one place, logs it
  (`Matchmaker.form`, counted as `mm.seatThrew` when it threw, `mm.createFailed` when a create answered no), and stops
  the batch. Everyone in the batch still being seated goes back to the front of the line in order (`putBack` leaves
  anyone placed already in their seat: no one is seated twice), so their asks keep waiting in line; the next batch
  tries again after `CAPACITY.queue.formEveryMs` (1 s), or at the next ask. Anything else that escapes a batch waits
  the same second, so a failure that persists never spins. A ticket still marked as being seated a minute after its
  batch began is forgotten (`SEATING_KEEP_MS`, a backstop no seating reaches today).
- **Lobbies.** One Durable Object per lobby, under a 5-character code with no look-alikes (`codes.ts`; a code is never
  reused while its lobby exists). "Play with friends" makes a private lobby (invite link `/lobby/CODE`); a private raid
  stays people-only. Seats survive reloads (a seat token on the device). One seat per account (a guest's too): a second
  tab or device takes over that seat, as a reconnect does; a token from another account is refused. A
  private lobby's maker who drops has the host's place, Start with it, back when they return before the match (Dec 30). The host (a connected computer before a
  phone) or the many judges score each round (see [engine.md](engine.md)).
- **Stepping out of a lobby** (Nov 10, [2026-11-10-search-on-home.md](../decisions/2026-11-10-search-on-home.md)): 50 v 50's and Squads'
  queue lobbies have Exit and "Keep me in the queue" (checked unless unchecked on the device) where Cancel was. Checked, you browse
  with the seat held by the app's connection (home's rows, the bar elsewhere; a reload keeps it: `hunchess.awaySearch`); the lobby
  filling takes you in, with the found alert. Unchecked, Exit leaves as Cancel did. Raid, party and Solo queues keep Cancel.
- **A lobby's life** (`LOBBY_LIFE`): results stay up `lobbyResultsKeepMinutes` (15), then it closes; a lobby that
  never starts closes after `lobbyIdleMinutes`, an abandoned one after `lobbyAbandonedMinutes` (now only a safety net).
  Closing tells anyone still connected, records results on profiles, drops it from the live line and deletes its
  storage (freeing the code). An old link or a reopened tab asks `/api/lobby/CODE` before retrying the socket.
- **Leaving a match** (Oct 13; `LEAVING`; DECISIONS.md, "Resign: leaving a match in every mode"; the screens:
  [crowd.md](crowd.md)). "resign" from the app, or gone longer than `LEAVING.awayMs` (120 s; an older app is handled
  this way), takes someone out of the match: mid-match a loss in the last place still open, recorded at once; before
  move 1 nothing recorded; a bot in the seat where the lobby fills seats with bots (`botsFill`; with Bots off and in a
  private raid only a final's seat or the last of a side, `botTakes`). The device forgets the seat; coming back with
  its token is told how they left (`error` with `left`). **When nobody is left** the match ends at once and the lobby
  closes (`wrapUpIfEmpty`, results `keepMs` 0), so its code stops working; a **private lobby nobody started** closes
  when its last person presses Leave (`emptiedAt`). The match's ranked status counts everyone who played
  (`ranked()`), so leaving never makes it unranked.
- **50 v 50's party** (Nov 16, [decision](../decisions/2026-11-16-crowd-party.md)): its object (`SquadsParty`, kind "crowd") asks the
  crowd queue as PLAY's Default does, one ticket `{ size, pass, accounts }` (`seatParty`): all its seats held in one lobby under its pass, for its members' accounts (`seatIsFor`)
  (`reserveParty`, `CAPACITY.queue.reservationMs`), only while every party there, at full size, still fits whole on one team (core's
  `packParties`) and the hold ends before the fill, else a new lobby (held until its fill); a late member still joins the group, a pooled
  member's party passes the pool's door by its pass while its hold lasts; at the start each party plays on one team (`assignTeams`). Find
  match holds a seat for every member, away ones too. A member who leaves the lobby before the fill (Leave, or the party's Cancel) is out
  of its group (`leave()`): a friend left alone plays as a single (ranked), and the seat reopens for a return with the pass while the hold lasts. A party's match is ranked for everyone, its members too (Eric, Nov 16:
  "It's always ranked"; `CROWD_PARTY.ranked` true, [party-ranked](../decisions/2026-11-16-party-ranked.md)); with it off, a party of 2+ would
  play unranked and the singles beside it stay ranked (`rankedFor`; its results say `partied`). A party finding the filling lobby
  with less than its hold left makes a new lobby, which the queue's singles then join (the old one's last seconds go to bots): accepted, as
  moving the old fill would shift its countdown under everyone in it. Leader's Cancel or a deserted search (`awayStopMs`, then a line) cancels its ticket. A leader out of the match (resigned, taken out, gone `LEAVING.awayMs`, or never in it: `outOfMatchSince`) keeps the lead 60 s more ([crowd-party-lead](../decisions/2026-12-30-crowd-party-lead.md)). Test switches: `GET /api/lobby/CODE?parties` (its groups), `?partyfill=S` (its lobbies' fill). Tests: `crowd-party.test.ts`, `crowd-party-do.test.ts`, `friends.spec.ts`.
- **Squads** (`docs/areas/squads.md`, "The server"; no menu entry until its screens): its own queue (`squads-default`,
  the same matchmaker object) whose tickets are parties (up to 4, under a code and invite link, the leader queuing) or
  single players, each seated whole in a Squads lobby that still fits it; the lobby fills with bots after
  `MATCH_FILL_SECONDS`, like Crowd's Default. Routes under `/api/squads/`.
- **The boss of a raid** is matched to the people only (bots don't count toward its strength), by the ratings stored
  on their accounts (`users.rating`, which the lobby's object reads as each joins: never a number the app sends; none
  yet, or no account: the 1500 prior; docs/decisions/2026-10-16-server-side-rating.md), avoiding the boss most of its
  players met last (each sends theirs on joining).
- **Ranked 1 v 1** ([ranked.md](ranked.md)): its own queue (`ranked1v1-default`, the same matchmaker object) of
  single players paired by the hidden rating (`PAIR_BY_RATING`, core's `pairUp`: the range widens with the wait and
  the ratings' deviations), each pair a game object of its own (`DuelGame`). Its own rank and tiers; routes under
  `/api/1v1/`. Ranked's leave rules (L1, Nov 9; [ranked.md](ranked.md), "Leaving early"): a locked-out player's first ask is
  refused with when; one in the delayed queue gets a ticket with `notBefore` that `PAIR_BY_RATING` won't pair before (it
  keeps its place in line; the answers say `delayMs`; since Dec 3 its wait for the pairing range counts from `notBefore`). One game at a time (Dec 3, the ranked audit's issue 4): the queue remembers each
  account's latest game (`QueueCore.playingOf`, three hours at most; kept in the object's storage too, `playing:<uid>`, and read back as
  it starts, so an eviction or a deploy forgets nothing: #1195's review, S1), and a first ask while that game is open (another tab or device;
  `DuelGame.status`, not "over") is answered `playing`, never put in line; so is one whose account was seated in a newer game while the
  old one was asked (two devices at once; #1195's delta review, nit 1). The Worker answers `{ code, back: true }`, as Auto Chess's,
  and the app goes back into that game (Dec 24, [decision](../decisions/2026-12-24-back-into-your-1v1.md)). The game is told (`delivered`), and is then
  that search's (`joinPlaying`): an older search's Cancel still on its way ends nothing.
- **Ranking today** (other modes) is the rating on your profile (its rank, chart and "Top N%"). A match
  counts for it only if at least `RANKING.rankedMinHumanShare` (30%) of its seats are real players
  (`isRankedMatch`; 30 of a 50 v 50's 100, 15 of a raid's 50). Solo and practice never count (only `online = 1`
  results do, whatever their `ranked`). Stored as
  `results.ranked`. It isn't the 50 v 50 rank, which any 50 v 50 with another ranked player outside your party moves
  ([ranked.md](ranked.md)): the 50 v 50's queue ("Unranked match"), end page and recent rows go by the rank's rule since Dec 30
  ([note](../decisions/2026-12-30-crowd-rank-words.md)); raids and Classic still say "fewer than 15 real players". The draft for ranked proper (Weng–Lin ratings, rank points, seasons, ranked queues) is in
  `docs/history/matchmaking-and-lobbies.md` and waits for Eric and for trustworthy scoring.

## Where the code is

| What | Where |
| --- | --- |
| PLAY and its answers, the matchmaker object | `packages/server/src/matchmaker.ts` |
| The queue (pure): tickets, batches, admission, matching rules | `packages/server/src/queue.ts` |
| Lobby codes | `packages/server/src/codes.ts` |
| Squads: parties, the Squads lobby and its queue | `packages/server/src/squads-party.ts`, `squads-lobby.ts`, `squads-do.ts`; `matchmaker.ts` (`seatSquads`) |
| Joining, filling, the lobby's life, results | `packages/server/src/lobby.ts` (pure), `lobby-do.ts` (Durable Object), routes in `index.ts` |
| The rating estimate and its curve | `packages/core/src/rating.ts`, `rating-curve.ts` (the rating's own rank names, `RATING_RANKS`, were retired on Oct 28, 2026: the rank shown is 1 v 1's) |
| App side: the queue screen, connecting | `packages/app/src/screens/Queue.tsx`, `Lobby.tsx`, `net.ts` |

## Settings

`MATCHMAKING`, `MATCHMAKING_TYPES`, `RANKING`, `LOBBY_LIFE`, `LEAVING`, `FRONT_DOOR.fillShowMs`, `CAPACITY.queue` and
`CAPACITY.overload`; the Worker variable `MATCH_FILL_SECONDS` (`wrangler.jsonc`).

## Tests and tools

- Unit: `packages/server/test/matchmaker.test.ts` (with `duel-queue.test.ts` and `squads-queue.test.ts`: a seating
  that throws after some are placed, those keep their seats and the rest are seated next; a throw outside a seating
  waits formEveryMs), `lobby-types.test.ts`, `lobby-life.test.ts`, `lobby.test.ts`,
  `resign.test.ts` (leaving: seats to bots, the loss, the last one out closing the lobby and its code, the away rule),
  `lobby-do-rating.test.ts` (a raid's boss from the stored ratings, whatever an app claims),
  `packages/core/test/rating.test.ts`, `profile.test.ts`.
- e2e: `e2e/matchmaking.spec.ts`, `lobby-close.spec.ts`, `multiplayer.spec.ts`, `busy.spec.ts`, `front-door.spec.ts`,
  `resign.spec.ts`.
- Frames: `npm run frames:matchmaking`, `frames:queue`, `frames:close`.
- Rating curve: `npx tsx packages/sim/scripts/calibrate-rating.ts` (`reports/rating-calibration.md`).

## Rules for this area (from `.claude/LESSONS.md`)

- Anything the server starts (a lobby, a queue, a session) has an end, written down with its numbers, and a test for
  each way it ends, including "nobody is there any more". Test the stale case: the old link, the tab reopened later.
- A refused WebSocket says nothing about why: ask the server (an ordinary request) before retrying.
- Only real players move ratings; ratings are computed on the server from its own record, never from a browser.
