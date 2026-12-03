# Design: solo pays little; the Battle Tower and the Hidden Boss played on the server (Dec 3, 2026)

Brief: `notes/briefs/solo-pay-server-bosses.md`. Main at `0a076cac`. Design only: no code changed. Effort xhigh, full lane.
Where a number is **measured** it says so (this session's box: Xeon 2.3 GHz, Node 22, one thread per engine); everything else is an
**estimate** and says what it rests on.

## 0. The short version

1. **A correction to the brief's premise.** A tower party floor does **not** get its boss's moves from the server today. Its match room
   runs the rules, but the boss's move comes from the host device alone (`lobby.ts` `settleBoss`: "a party's battle: no second device to
   check the boss"), so every party floor is `unvouched` and pays as a solo game. The same holds for the Hidden Boss's room fight in
   phase 1 (his child and adult forms: a party room, no checker). Only his phase 2 is the server's (`serverAllMovesAt`). So "reuse the
   party path with a party of one" gives us the server's *room*, but the server must also become the boss's *player*. That part is new.
2. **How the server plays the boss:** the match room (the Durable Object) runs the very function a host device runs today to answer a
   boss request (moved from `app/src/net.ts` `hostBoss` into `packages/chess`), with the app's own engine classes (`UciEngine`,
   `HumanUciEngine`) talking to a new small container, the **boss host**: Maia-3 and the same Stockfish 19 lite build the phones run,
   behind a plain request/answer pipe. Same code, same builds, same seed: the server's boss plays exactly the move an honest device would.
3. **Device-word games** (Solo against bots, a Solo raid, Boss alone from the Boss Battle screen, a boss challenged in his home) keep
   their XP, the daily reward's crate and quests, and pay **no coins and no boss tokens**; the level-up crates and keys they reach wait
   for the next game a match room records. Rooms are unchanged.
4. **The tower and the Hidden Boss** then pay by online rules (XP, play coins, the win bonus, boss tokens), plus a **prize ladder**
   (first win of a floor: a crate and coins every 5th floor, a key too every 10th, a boss crate of your pick on the Stranger's floors,
   more on 25, 75 and the top) and **Hidden Boss prizes** (beating his adult form: once a day).
5. **Cost (measured units, estimated volume):** about 24 vCPU-seconds of the boss host a floor today, about 6 once Maia's floors skip a
   search they don't use (PR 6). Roughly **$45 to $72 a month at 1,000 daily players**, $85 to $245 at 5,000, $245 to $900 at 20,000
   (the lower number after PR 6). A new always-on container is spend: **Eric's OK needed** (section 8).
6. **Seven PRs** (section 13): the solo cap first (independent, start now), then the boss host, server-played rooms, solo floors in the
   room, the prizes, the cheaper Maia floors, and a cleanup.

## 1. What Eric decided, and the reading

Eric (Dec 3, on the money review's "a made-up legal game pays like a real one"): *"Option 2 no question, does this apply for battle tower
at all? I want those recorded I want a way for some boss matches to be server side recorded, same with hidden boss. And the payouts are
better, but the pure challenge a boss from the main menu or inside their house in the town can get this new change."*

Option 2 is `docs/decisions/2026-12-03-solo-check-tied.md`'s "solo paying no coins, crates, keys or tokens past a small cap". Read
literally:
- **Device-word games get option 2:** Boss alone (the main menu's Boss Battle START), a boss challenged in his home, and by the same token
  every other result the device reports (Solo against bots, a Solo raid). XP stays (Eric named coins, crates, keys and tokens).
- **"Some boss matches" on the server:** the Battle Tower (solo and party) and the Hidden Boss's fight. Not every boss battle: Boss Battle
  parties and online raids stay as they are (section 14 flags the one gap that leaves).
- **"The payouts are better"** for those server-recorded matches.

## 2. Every path that pays on the device's word today, and after

"Device word" = the server can't know the result was really played: the device reports it (`POST /api/results`, `/api/boss/solo/*`,
`/api/tower/floor/finish`), or the room took a boss move from one device unchecked (`LobbyRecord.unvouched`).

| Path | How it's paid today | Pays today (per game, under the day's caps) | After |
| --- | --- | --- | --- |
| **Solo against bots** (Classic or 50 v 50 on the device) | `POST /api/results`, `grantXp` cap `"solo"` | XP (minutes, capped 120 min a day; win +50, 5 a day), play coins (the minutes XP paid × 1.8, ≤ 216 a day), coin boost on them, the daily reward (200 XP + 1 crate), level rewards, quests ("any"), the Welcome Crate's count | **XP, daily reward, quests, Welcome count unchanged. Coins 0** (the strip says why), boost minutes not spent, **level rewards wait** for a room game (section 3) |
| **Solo raid** (Boss raid alone, bots beside you) | the same, plus `/api/boss/solo/start` + `/finish` | the same, plus boss quests (Boss Fighter, Boss Hunter's crate), **boss tokens** (first counted battle in 24 h sure, then 25%, 3 at most) | as above, **tokens 0** |
| **Boss alone** (Boss Battle screen's START) | the same | the same | as above |
| **A boss challenged in his home** (town) | the same, plus the town chat's start/finish lines | the same | as above; the chat lines stay |
| **The Hidden Boss in Boss alone** (admins only) | the same | the same | as above |
| **Battle Tower solo floor** (and a party copy played on "Alone") | `POST /api/results` (`tower: true`) + `/api/tower/floor/finish` (`soloWinMinSeconds` 10 s, device word) | XP and coins as solo, daily reward, level rewards, quests "any" only; the climb, the solo best and the Stranger's unlock on the device's word; no tokens | **played in a room of one, the boss on the server** (sections 4-5): online rules (XP with no solo caps, play coins, win bonus, a boss token), the **prize ladder**, a checked best |
| **Battle Tower party floor** | its room; boss from the host device alone → `unvouched` → `cap: "solo"` | XP and coins under the solo caps, a boss token (the room counts), 1 crate on floors 25, 50, 75, 99 (once an account) | **boss on the server** → vouched → online rules + the prize ladder (the 4 crates fold into it) |
| **The Hidden Boss's room fight** (4 players) | its room; phase 1 boss from the host device alone → `unvouched`; phase 2 the engine server | XP and coins under the solo caps, a boss token, boss quests; no prize of his own | **phase 1 on the server too** → vouched → online rules + **Hidden Boss prizes** (section 7) |
| **His phase 2 with no engine server** (`phase2Unvouched`) | the room's quick move | that player's result pays as a solo game | unchanged; no Hidden Boss prize |
| **The Crowd's boss final** (him) | online, host + checker | — | unreached since the 50 v 50 rework (C2); unchanged |
| **Boss Battle party** (friends, no checker) | its room, host's boss alone → `unvouched` | XP and coins under the solo caps, tokens | **unchanged** (section 14: an open call) |
| **Online raid with one person** (bots beside them) | its room, no checker → `unvouched` | the same | **unchanged** (section 14) |
| **1 v 1 bot game, a town bot's game, Auto chess** | nothing sent | nothing | nothing |

Checked in the code: `api.ts:1129-1214` (results), `:1017-1042` (boss tokens), `:1110-1118` (tower); `xp.ts` `grantXp`; `tower.ts`
`finishTowerFloor`; `lobby-do.ts` `lobbyXpGame` (`cap: rec.unvouched || phase2Unvouched(...) ? "solo" : vs`), `writeTowerEnds`
(the crate floors); `lobby.ts` `checkBoss` / `settleBoss` (no checker in a party room); `duel.ts` (the bot game posts nothing);
`autochess.md` (nothing recorded).

## 3. The device-word cap (`SOLO_PAY`, settings.ts)

```ts
/**
 * Games whose result the device reports (POST /api/results, /api/boss/solo/*: Solo against bots, a Solo raid, Boss alone, a boss
 * challenged in his home), Eric's option 2 (Dec 3): they keep XP (XP's own solo caps), the daily reward and quests, and pay
 * `coinsPerDay` play coins and `tokensPerDay` boss tokens at most a day; the level rewards they reach wait for the next game a match
 * room records (`levelsWait`). A room's games are never these.
 */
export const SOLO_PAY = { coinsPerDay: 0, tokensPerDay: 0, levelsWait: true } as const;
```

**The calls, and why:**
- **Coins 0.** Coins are what buys keys; any allowance is a free key every few days for a script. Players who like playing alone now earn
  coins in the Battle Tower, which pays more than solo did. Kept as a number so a small allowance needs no code shape change (a positive
  number needs a guard on the day's device coins, like the solo minutes' guard; not built while it's 0).
- **Tokens 0.** Three tokens buy a boss crate; one a day from a loop is a boss crate every three days. Tokens still drop in every online
  boss battle and now in every tower floor. `/api/boss/solo/start` and `/finish` stay for the town chat's lines.
- **Level rewards wait.** This is the biggest leak the director's suggestion leaves: at the solo XP caps (1,200 XP of minutes + 250 of wins +
  200 daily = 1,650 XP a day, 3.3 levels) a device-word day reaches about **1.65 crates and 1.65 keys a day**, more than the 216 coins
  were worth. Lowering solo XP would cut honest players too; waiting costs an honest player nothing (each level's crate and key is paid at
  their next online game or tower floor, by the existing "owed levels" path: `payLevels` pays every owed level up to 20 a game). A farmer
  must then play real games in a match room to cash them in, which is the same bar as farming any online mode, so the device path no
  longer offers anything cheaper. Code: `grantXp` skips `payLevels` for a device-reported game; the next room game's `payLevels` pays.
- **Kept:** XP as today (Eric's caps), the daily reward (200 XP and a crate, once a day, whichever counted game earns it), quests as
  today (Eric, Nov 10: solo boss battles count for the boss quests; Boss Hunter's crate comes when that quest is dealt; the weekly's
  crate and key once a week), the Welcome Crate's count (once ever).
- **Not touched:** rooms that end `unvouched` keep today's rule (they pay as a solo game under the solo caps, with the solo coin rule).

**A device-word day, before and after** (max, one account, from the money review's probe 1 and the settings):

| | Today | After |
| --- | --- | --- |
| XP | 1,600 to 1,900 | the same |
| Play coins | 216 (plus the boost's 2.5x when one runs) | 0 |
| Crates | 3 to 4 (daily 1, levels ~1.65, Boss Hunter when dealt) | 1 to 2 (daily 1, Boss Hunter when dealt); level crates wait |
| Keys | about 2 (levels) | 0 (the weekly's 1 a week); level keys wait |
| Boss tokens | up to 3 | 0 |

**Player-visible:** the coin strip's new line (`COIN_NONE_LINES.device`): "Games on your device don't earn coins." The level toast
after a device game: "Level 9! Its crate and key come with your next online game or Battle Tower floor." Handbook: section 12.

## 4. How the server plays the boss

### 4.1 Today's boss request, and the one change

A boss battle's room (`LobbyCore`) already runs the rules and the clock. For each boss move or step it sends `bossRequest` to the host
device (and a checker where one exists); the device answers with `bossMove` from `hostBoss` (`net.ts:1122`): `bossMoveFrom` (Maia and
Stockfish), Wrangler's `pigTurn`, Moo's `beamLines`, Babur's `hoopsAnswer`, Folio's `creaseAnswer`, the Stranger's `stormAnswer`, and
`answerStep` for steps. All of these live in `packages/chess` already; only the dispatch is in the app.

**The change:** move that dispatch into chess as `answerBossRequest(msg, engines, maia, scout?)` (the app calls it, unchanged in
behavior), and let a room with `serverBoss` call it itself, with engines that live in the boss host. Its answer enters the same path a
device's `bossMove` does (`settleBoss` → `playChecked`), so the rules, the moments, the timing (`bossTurnHoldMs`) and the views are
untouched. The host device is never asked for that room's boss moves or his powers' extras.

### 4.2 The boss host (a new container)

- **What it is:** a small Node program (`boss-host/server.mjs`, about 150 lines, `engine/server.mjs`'s shape) with two engine pools: the
  **Maia box** (`packages/maia-worker`'s cli, AGPL, its own process, UCI text only, as the residents' host runs it) and **Stockfish 19
  lite single** (the npm `stockfish` package's `stockfish-19-lite-single.js`, the file phones load). One of each per vCPU.
- **Its API is engine-level, never game-level:** a request is a batch of UCI lines ending in `go` (`setoption`s, `position`, `go nodes N
  searchmoves …`), the answer the engine's lines up to `bestmove`. The room's side is a `UciTransport` that batches what `UciEngine` /
  `HumanUciEngine` send and replays the answer's lines, so every check those classes make stays where it is (`stockfishRefuses` before
  any send; the parsers). **No version skew:** the game's logic runs in the Worker's current build; the container only runs engines,
  whose API changes only when the engines do.
- **Why the lite build, not the engine server's native 17.1:** the bosses' strength is calibrated on what devices run (`eloDraw`,
  `reports/elo-draw.md`; the tower's curve on Maia). Same build and same seed means the server plays the move an honest device would;
  the boss kit's parity test can then compare the two exactly.
- **Its own class and instances** (`BossHost`, named instances `boss-1`, `boss-2`, a room picking by its code's hash, the other as a
  second try), so the re-checks and the Hidden Boss's phase 2 keep their own queue on `EngineServer`, as "his queue is his own" did.
  Asleep after 3 idle minutes. Size: about 0.6 GiB a worker pair (Maia's process about 400 MB, measured by ops for the residents), so
  1 vCPU / 2 GiB if Cloudflare's custom sizes allow it, else `standard-1` (½ vCPU, 4 GiB) to start and `standard-2` at volume.
- **The image** is built and pushed by hand (Workers Builds can't run Docker since Oct 26): the director can from a cloud session with
  the Containers Edit token (DEPLOY.md, "Residents" shows the steps); the digest is pinned in `wrangler.jsonc`. It changes only when the
  engines do. CI checks it like `engine-container.yml`: the image's Stockfish and Maia files hash the same as the app's.
- **AGPL (our call, Eric's Nov 30 standing rule):** running the Maia box on our server for players over the network obliges us to offer
  its source; `/engine/maia/maia-box-source.tar.gz` already does, built from the same `packages/maia-worker`. The image must be built
  from that same source (the CI hash check covers it), and the licenses page says the server runs it too. The game's code stays
  separate (UCI text only).

### 4.3 Which rooms, and what "vouched" means there

- `serverBoss` rooms: **Battle Tower floors** (solo and party) and **the Hidden Boss's fight** (phase 1; phase 2 is the engine server's
  already). Settings: `SERVER_BOSS = { rooms: ["tower", "hidden"], waitMs: 10_000 }`.
- **Every boss move and step** goes to the boss host. His turn is already a pause (no clock runs on it), so the screen shows the usual
  "Ginger is thinking…". Not answered within `waitMs` (one retry on the second instance inside it): the host device's move, as today,
  and the room is marked `unvouched` ("the boss host didn't answer"). The floor goes on: never a stalled game.
- **Phase 2's bot boards** in his fight (a seat left): server first (the engine server path exists), so no device chooses a bot's move
  where a prize rides on the result.
- **The judge stays on the devices** (Eric's computing priority 2). In these rooms nothing that pays rests on the judge's numbers (a
  tower floor and his fight have no strikes and no Last Stand; the result is the board's), so a round the host scored alone no longer
  marks them `unvouched`. In these rooms `unvouched` means one thing: a boss move or step stood on a device. **Known limit:** a power
  that reads the judge's numbers (today only Birdie's danger Fall, admins-first and not in the tower's pool for players) follows the
  host's judging; fair play's boss results guard sees a run of wins too good for its level. Judging on the server too would cost about
  15 more vCPU-seconds a floor (32 turns × a 250k-node top-8 at 0.48 s, measured); not worth it while nothing pays on it.
- **Kill switch** `PAUSE_SERVER_BOSS`: the rooms take the host device's moves again (unvouched: no prizes, solo caps) — for an outage or
  runaway cost. The ops page and the daily digest get a row: floors played, boss moves, median and p95 answer time, fallbacks.
- **Abuse:** a floor costs about $0.0005 of CPU; a script starting floors to burn it is bounded by a floor-start limit
  (`TOWER_SOLO.startsPerHour: 20`, the API's rate limits) and by each floor's clock.

## 5. Solo tower floors in the room (a party of one)

- **Start:** `POST /api/tower/floor/start` makes the floor's match room itself (as the party's START does: `towerPartySettings` with the
  floor's deal, one seat, the player's pass) and writes the run's `fight` with its `lobby`, in that order (`commitPartyFloor`'s pattern:
  the room first, the row only if it's still as read). The answer carries the room's code and pass; the app joins it as a party floor
  (`enterPartyFloor` → `joinLobby`), and keeps it by code (`keepPartyFloor`), so a reload rejoins. No party Durable Object is needed.
- **The end:** the room writes the floor's end to the run (`takeTowerEnds` → `writeTowerEnds` → `partyFloorWrite`, taught kind `solo`:
  the solo run's row, the solo best, the Stranger's unlock). A device can't finish or leave a room floor (`/floor/finish` and `/stop`
  answer 409 with the run, as for party floors today).
- **Rules for a party of one** (room settings when it has one seat): **Hollow's bulbs on** (eric.md: "Solo against Hollow, ten bulbs";
  crowds and parties keep −5; a party of one is solo; the dark's forced move is a boss step, so the boss host answers it); **the clock
  stands still while the page is hidden or gone** (as a solo floor's does today); **the away hold** `TOWER_SOLO.awayMinutes` (10) instead
  of `LEAVING.awayMs` (2 min); the God King's charges as solo's; no Last Stand (as now).
- **The screens:** the solo floor's look stays: the strip, hearts, the split bar, the end screen's headline (`useTowerEnd` fed by the
  room's result and the tower's answer: "Floor 3 cleared!"), the floor's music (`FloorPlay.music`, client-side). The phone no longer loads
  Maia for a floor ("Loading the boss…" goes away there), and no longer runs the boss's searches: less heat and memory (the Nov 27
  reload bug was memory).
- **Gone with the device floor** (PR 7): `BATTLE_TOWER.soloWinMinSeconds`, the solo floor's `KeptGame` restore (`turnMs`, `pending`,
  `powerUp`, `dodgeMs`), `noteFloorGame` and the floor's solo XP game; the room keeps the game and grants XP (`lobbyXpGame`,
  quest "tower").
- **Guests:** none where sign-in is set up (Dec 2). On a test server a guest's floor runs in a room as an account's.

## 6. The Hidden Boss's paths

| Path | Today | After |
| --- | --- | --- |
| His room's fight (four signed-in players, `hiddenRoomSettings`, a party room) | phase 1 (child, then the man): host device's Maia, no checker → unvouched; phase 2: engine server (`engine-1`), his bots host-first | phase 1 from the boss host (Maia-3 at its top, raw, as his fixed brain says); phase 2 as now; bots server-first; vouched → online rules + his prizes |
| His phase-1 pause rule (Nov 13: the engine server only after the host's window passed) | used when a device is silent | replaced by the boss host first; the device only as the fallback (section 4.3) |
| `phase2Unvouched` (no engine server: the quick move) | that player's result pays as a solo game | unchanged, and no prize |
| Boss alone (admins pick him) | device word | `SOLO_PAY` |
| The Crowd's boss final (online and solo) | unreached since the 50 v 50 rework | unchanged |
| "Fill with 3 bots" (admins' test kit) and his 🏆 "Win this form" | the fight with bots; 🏆 makes it a test game | unchanged; a test game pays no prize |

Cost: about 80 boss moves in phase 1 × 0.6 s ≈ 48 vCPU-seconds, about $0.001 a fight (phase 2's own: about 1.5 cents, engine.md).

## 7. What the tower and the Hidden Boss pay after

### 7.1 Every floor (each time, solo or party)

By the online rules a room's game pays (`lobbyXpGame` with no solo cap): XP (10 a minute up to 30, +50 a win), play coins (1.8 a minute
toward the day's 300), the win bonus (15, in the day's bonus steps), a boss token chance (`BOSS_TOKENS`, as a raid), quests "any" (Eric,
Nov 20: never the boss quests). **Estimate** for an hour of climbing (about 5 floors of 12 minutes: 32 moves a floor on average from the
661 simulated floors in `reports/tower-sim/`, about 20 s a move with the boss's turn): about 750 XP, 110 play coins and up to 75 bonus
coins, a token or two. A solo floor today pays the same XP under the solo caps and 108 coins an hour, with no bonus and no token.

### 7.2 The prize ladder (`TOWER_PRIZES`, replacing `TOWER_PARTY.crateFloors`)

Paid **once an account per floor**, the first time a room records you winning it with the server playing every boss move (solo or with a
party; ledger key `towerprize:<floor>:<account>`). Never for a 🏆 test win, an unvouched floor (that floor's prize stays to be won), or
while fair play holds the account (as play coins). Floors won before the switch pay nothing retroactively; winning them again in a room
does.

| Floors | Prize | Value (100 coins = $1; key 100, series crate ~50, boss crate 200) |
| --- | --- | --- |
| Every 5th not named below (5, 15, 35, 45, 55, 65, 85, 95) | 50 coins + 1 crate | 100 |
| Every 10th not named below (20, 40, 60, 70, 80, 90) | 100 coins + 1 crate + 1 key | 250 |
| The Stranger's floors (`BATTLE_TOWER.bossFloors`: 10, 30, 50) | 100 coins + 1 key + a boss crate of your pick (`leg.bossPicks`; he has no crate of his own) | 400 |
| 25 and 75 | 200 coins + 2 crates + 2 keys | 500 |
| 99 (the top) | 1,000 coins + 5 crates + 5 keys | 1,750 |

**Totals:** to floor 10, 500 ($5); to 20, 850; to 30, 1,750 ($17.50); to 50, 2,600; the whole climb 6,250 ($62.50): 2,700 coins, 23
crates, 18 keys, 3 boss picks. **Against the economy** (payments design section 6: an average player's hour online earns about 140
coins and 0.7 of a crate and key): the first 10 floors take a new climber about 2 to 3 hours and add about $2 an hour on top of the
floors' own pay; floor 30 needs a run with at most two losses through 30 floors (about 6 hours of climbing in that run alone, more
with the runs that ended), so the ladder adds well under $1 an hour there. It can't be farmed: each prize once, each a real win against
the server's bosses; outside the 300-coin play day (as level and quest rewards are). The ladder's numbers are all in settings.ts.

### 7.3 The Hidden Boss (`HIDDEN_PRIZES`, once an XP day each, everyone who played the fight to its end)

| When | Prize |
| --- | --- |
| His adult form beaten (phase 2 reached) | 150 coins + 1 crate + 1 key; the first time ever, a boss crate of your pick too |
| Your phase 2 board drawn or won | +50 coins |

**No extra prize for beating him outright** (every board won): phase 2's moves are the engine server's best, so a prize there would pay
engine help more than people (fair play's view). Never when phase 2 was unvouched, a test game (🏆, admins' bots) or for a held account.

## 8. Engine cost

**Measured here** (one thread each, Node 22): Maia loads in 0.83 s and answers a move in 81 ms (median of 30, max 139); Stockfish 19 lite
starts in 0.14 s; a top-8 search at 250,000 nodes (`bossNodes`) takes 0.48 s, a single line 0.54 s, 30,000 nodes 52 ms, 50,000 × 4 lines
74 ms, 700,000 × 2 lines 1.3 s. The script: `notes/tools/measure-boss-cost.ts` (copy into `packages/sim/scripts/`, `npx tsx`).

**Per boss move:** `pickBossMove` always runs the top-8 search at `bossNodes` beside Maia (`runner-tools.ts`), so a move is about 0.56 s
of CPU (0.48 + 0.08), plus a power's own searches now and then (pass guard 2 × 30k, landing guard up to 150k, Moo's Full Moon 5 best
moves, …): **about 0.75 s a move on average (estimate)**. A Stockfish floor (51+) draws from the same top 8 with the room's seed
(`eloDraw`, no `playAtElo`): about the same.

**Per floor:** 32 boss moves on average, 57 at the 90th percentile (661 floors, `reports/tower-sim/*.jsonl`): **about 24 vCPU-seconds,
43 at p90.** Cross-check: the sim's own 43 s a floor (boss + the judge's 32 top-8 searches at 0.48 s + the climber's Maia) adds up the
same way. At $0.00002 a vCPU-second (Containers' CPU, billed on use: DEPLOY.md), **about $0.0005 a floor.** After PR 6 (Maia's raw floors,
1 to 50, skip the top-8 they don't use unless a guard or a fallback needs it): about 0.18 s a move, **6 vCPU-seconds, $0.00012 a floor**.

**Per day** (an **estimate**: the repo has no launch number; three sizes, 30% of daily players climbing 5 floors each; the evening peak
about 3 times the average; memory billed while awake at $0.0000025 a GiB-second, so an always-awake 6 GiB `standard-2` is $38.70 a
month as DEPLOY.md measured for the residents):

| Daily players | Floors a day | vCPU-s a day (now / after PR 6) | Instances at the peak | CPU a month | Memory a month (standard-2) | Total a month (now / after PR 6) |
| --- | --- | --- | --- | --- | --- | --- |
| 1,000 | 1,500 | 36,000 / 9,000 | 2 / 1 | $22 / $5 | ~$50 / ~$39 | **~$72 / ~$45** |
| 5,000 | 7,500 | 180,000 / 45,000 | 7 / 2 | $108 / $27 | ~$136 / ~$58 | **~$245 / ~$85** |
| 20,000 | 30,000 | 720,000 / 180,000 | 25 / 7 | $432 / $108 | ~$470 / ~$136 | **~$900 / ~$245** |

A smaller instance (1 vCPU / 2 GiB) cuts the memory column by about two thirds. The Hidden Boss adds about $0.001 a fight. The phones
lose the same work (today each boss move is about half a second of the phone's CPU, more on a slow phone). **Why the server is right
here** (Eric's priorities): the boss's moves must be beyond the player's reach for the pay to mean anything, and every device in a tower
room is the player's own; so priority 3, with the cost said.

## 9. With no connection

- **The clerk's card:** Start, Continue and Alone greyed in place with "You need a connection to climb the tower." when the device is
  offline or the tower's answer fails (nothing hidden).
- **During a floor:** the room's usual "Reconnecting…"; for a party of one the clock stands still and the floor waits
  `TOWER_SOLO.awayMinutes` (10). Back in time: the floor goes on. Past it: the room ends the floor as a leave (free before your 2nd move,
  else a loss and a life), and the clerk says "You were away from floor 8 too long, so it counts as lost. 1 life left."
- **The boss host down:** a new floor's start wakes the instance and waits up to 10 s; no answer: "The tower's bosses are resting. Try
  again in a few minutes." (the start refused, nothing spent). Mid-floor: the fallback of section 4.3; the result says "This floor pays no
  prize because our server couldn't play its bosses the whole way." and the floor's prize stays to be won.
- **Device-word games** play offline as today; their result is sent when the device is back (unchanged).

## 10. Resume, Forfeit, the kept floor, the Stranger, admins

- **Resume:** the room holds the game. A reload rejoins by the kept code; Continue at the clerk answers the floor under way with its room
  and rejoins it; another device joins the same seat (the older socket is told it's playing elsewhere).
- **Leave or Resign** in the floor's gear: the room's leave (free before your 2nd move, else a loss), written to the run by the room.
  **Start over** with a floor under way: asked first, the room told (a resign), then the new run.
- **The kept floor** on the device (`brc.tower.solo`) is only the room's code from now on.
- **The Stranger:** dealt as now (admins-first rules from the start's `admin`); his storm and frostfire picks from the boss host
  (`stormAnswer`); his entrance and farewell are the app's scenes, unchanged; the unlock written by the room's end (`partyFloorWrite`
  already does it for party floors); his floors carry the ladder's boss-pick prize.
- **Admins' 🏆:** the room's `winFormTrigger` (an admin's seat), as party floors today: the floor is a test game, its ends written as
  for real, no XP, no prize, no checked best. **Floor jump** (`setTowerFloor`): unchanged; it pays nothing and the next start makes the
  room at that floor.
- **`?win=1`** works in rooms where `TEST_SWITCHES` is on, as now.

## 11. Migration (at the deploy of PR 4)

- **Runs between floors** (almost all rows): nothing to do; the next start makes a room.
- **A solo floor under way on a device** (`fight` with no `lobby`): let go **free** the first time any tower route reads it after the
  switch (the `settleStale` pattern: `fight` cleared, the same floor and bosses next time, no life spent). The app then finds its kept
  floor not under way and drops it ("Floor 8 starts again on our server." once). Simplest and fair; pre-launch it touches Eric's runs and
  testers' only.
- **An app cached from before** that asks for a device floor: 409 `{ reload: true }`, "The Battle Tower has changed. Reload the page to
  keep climbing." (the stale-tab reload covers the rest).
- **Bests:** `tower_best` gains `checked`, the best floor won in a room with the server playing every boss move (NULL for everyone at
  the switch). The lobby's board shows the best as today; prizes and any future leaderboard read `checked`. Stored data: full lane.
- **The party's old crate floors:** prizes use a new ledger key, so an account that got the old floor-25 crate still gets floor 25's
  new prize once.

## 12. Player-visible words (docs/rules/writing.md)

**Handbook, "XP, quests and coins"** (replacing "Games that earn XP also earn coins…", and adding one sentence to "Leveling up"):
- **Games that earn XP also earn coins,** up to 300 a day, with a bonus for wins. Games you play on your own device, against bots or a
  boss you fight alone from the Boss Battle screen or his home, earn XP and your daily crate but no coins or boss tokens.
- **Leveling up** gives 1 crate and 1 key every 2nd level, and a boss crate of your choice every 20th level. A level you reach in a game
  on your device pays these in your next online game or Battle Tower floor.

**Handbook, "Crates and items":** "**Online boss battles and Battle Tower floors can give you boss tokens.** A boss's shop…"

**Handbook, "Bosses", a new part after the boss list** (never the floor count; never the Hidden Boss's name):

> ### The Battle Tower {#tower}
> The clerk in Chess Town's tower starts your climb. Each floor is a game against one to three bosses at once, and they get stronger as
> you go up. You have two lives, and the third floor you lose ends the climb.
> - **The tower's bosses play on our server,** so you need a connection to climb. If you lose it during a floor, the floor waits a few
>   minutes for you.
> - **A floor pays like an online game,** with XP, coins, a bonus for a win and a chance at a boss token.
> - **Some floors pay a prize the first time you clear them,** starting with a crate and coins on floor 5, and the prizes get bigger as
>   you climb.

and the town line becomes: "A hidden boss waits somewhere in town. Four players fight him together, and beating him pays a prize once a
day."

**Screens:** the coin strip "Games on your device don't earn coins."; the level toast "Level 9! Its crate and key come with your next
online game or Battle Tower floor."; a prize toast "You cleared floor 5 for the first time and won 50 coins and a crate."; the lines in
sections 9 and 11. The privacy policy's "The Battle Tower" adds that a floor's moves are kept on our server for fair play, as an online
game's are (PR 4).

## 13. The PRs, in order, each with its lane

| # | PR (branch `claude/solo-pay-server-bosses-N`) | What | Lane | Needs |
| --- | --- | --- | --- | --- |
| 1 | **Solo pays little** | `SOLO_PAY`: device-reported results pay no coins (strip line), spend no boost, drop no token (`endSoloBattle`), and leave level rewards owed; Handbook's two XP lines; decision note; payments.md, shop.md, accounts.md (XP) pages | **Full** (money) | nothing: **start now**, beside PR 2 |
| 2 | **The boss host** | `boss-host/` (Dockerfile, server.mjs: Maia and lite pools), `BossHost` class and instances in `wrangler.jsonc` (pinned digest), the remote `UciTransport`, `answerBossRequest` moved from `net.ts` into chess (the app calls it), CI image check, DEPLOY.md, ops row; used by no room yet | **Full** (server, new service) | the director pushes the image; **Eric OKs the spend** (section 8) |
| 3 | **Rooms play the boss on the server** | `serverBoss` rooms (tower party floors, the Hidden Boss's phase 1 and bots), `waitMs` fallback, `unvouched` meaning only boss moves there, `PAUSE_SERVER_BOSS`; boss kit parity: the server's answer equals the device's for every boss with one seed | **Full** (protocol core, money) + boss kit | PR 2 live |
| 4 | **Solo floors in the room** | `/floor/start` makes a room of one; party-of-one rules (bulbs, still clock, away hold); room ends for kind solo; screens fed by the room; the lazy migration; `tower_best.checked`; old apps refused; privacy line; `battle-tower.spec.ts` on the room | **Full** (stored data, protocol) + `full-e2e` | PR 3 |
| 5 | **Tower and Hidden Boss prizes** | `TOWER_PRIZES` (folding `crateFloors`), `HIDDEN_PRIZES`, toasts, the Handbook's tower part and town line; decision note | **Full** (money) | PR 4 |
| 6 | **Maia floors skip an unused search** | `pickBossMove` searches the top 8 only when a guard, a power or a fallback needs it (Maia-raw floors 1-50): about 4 times less CPU on the server and the phones | **Boss lane** (kit, targeted, one review) | PR 2; best before launch volume |
| 7 | **Cleanup** | the device floor's path gone (section 5's list) a week after PR 4 | Targeted | PR 4 + a week |

Each PR records its calls in `docs/decisions/2026-12-0x-*.md` and updates `docs/areas/battle-tower.md`, `bosses.md`, `engine.md`,
`ops.md`, `payments.md` as it touches them. Effort: xhigh for 1-6, high for 7; one Opus xhigh helper at a time (PR 1 and PR 2 can't
both run as Opus xhigh at once: start PR 1, then PR 2, unless the director runs PR 2's image work itself).

## 14. Open calls for the director

1. **Boss Battle parties and one-person raids** stay `unvouched` rooms on today's solo caps (they still pay solo-capped coins). Eric's
   "the pure challenge a boss from the main menu" may include the party. Two ways: put them under `SOLO_PAY` too (one line in
   `lobbyXpGame`), or add them to `SERVER_BOSS.rooms` (then they pay fully; about $0.0005 a battle). My call: leave them for now, ask
   Eric with these two costs.
2. **The levels wait** goes past the director's suggestion ("no level-up keys/crates beyond what XP alone earns"): section 3 has why.
   Without it the device path still pays about 1.65 keys a day.
3. **The launch volume** in section 8 is mine; the ops lane may have a better number.
4. **The ladder's values** are priced in section 7.2; Eric may want the early floors richer (the first prize on floor 3?).
