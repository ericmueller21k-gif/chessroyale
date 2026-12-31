# The Abominable Snowman's side quest (his wall, his match, the golden present)

Lane: the director, full lane (it spends boss tokens and grants crates: stored data and wallets; fair play). Eric's plan (Dec 19):
[2026-12-19-holly-and-the-snowman.md](../decisions/2026-12-19-holly-and-the-snowman.md). Why it's built this way:
[2026-12-21-snowman-powers.md](../decisions/2026-12-21-snowman-powers.md), [2026-12-21-snowman-wall.md](../decisions/2026-12-21-snowman-wall.md),
[2026-12-21-snowman-match-and-prize.md](../decisions/2026-12-21-snowman-match-and-prize.md), [2026-12-21-snowman-clock.md](../decisions/2026-12-21-snowman-clock.md). The maze: [dungeon-tokens.md](dungeon-tokens.md);
Santa's refereed match, whose code this shares: [santa-match.md](santa-match.md).

## How it works today

- **Who he is.** The Holiday Dungeon's mini boss (roster `abominable-snowman`, `dungeon: true` like Santa: met only where the maze starts
  his fight). His art, lines and kit: #1517's (`dungeon/holiday/abominable-snowman*.ts`); his long name fits a phone's bar whole (kit
  `barNameRoom`, Boss.tsx `BarName`: a smaller font only where it must); his attack on a king hurls ten big snowballs
  (`bigSnowHit`, his own burst). He fights as himself (state.ts `bossOf`), no longer as the stand-in.
- **His powers** (`packages/chess/src/bosses/snowman.ts`; numbers `BOSS_POWERS.snowman`, `rageSpeed["abominable-snowman"]` 1.5):
  - **Snowball** (passive): every 3 of your turns from the second, one of your pieces is frozen for that turn. It's picked at random from
    the seed (Moo's Moonbeam pick, `chooseBeams` "random"), never the king, always leaving you a legal move. Test switch `?power=snowball`:
    one every turn.
  - **Avalanche** (ultimate, warned a turn ahead, at most 2 a battle): your pieces in the 3 x 3 round your most crowded piece are frozen
    for that turn (Ginger's Super Freeze pick, `chooseSuperFreeze`, `superHeld`).
  - Both ride on the held pieces' one rule: the judge, the bots and the God King play only the moves left. A frozen turn counts for fair
    play unless his freeze held the engine's best move of every legal move, or left you one move (`heldOnly`, the runner's
    `heldTurnCounts`); then it's a "bossPower" skip. Neither asks an engine, so his refereed match stays on the server's word.
  - On screen (`dungeon/holiday/SnowmanPowers.tsx`): SNOWBALL! and AVALANCHE!, his `throw` and `roar`, Ginger's ice bolt, ice on a piece
    and Super Freeze block. Beats: `SNOWMAN_BEATS`.
- **His wall of ice** (the maze's `=`, `MazeData.wall`): at the mouth of a dead end north of the corridor past Tinsel, off the way to
  Santa, with him behind it and the golden present behind him. The dead end looks north, as the camera does, so the wall is drawn in
  front of him (Dec 21: his old pocket, south of the corridor, put him in front of it). In the maze he's his own baked figure (#1504's
  sheet, in `MINION_SHEETS` with `tall` so he stands half again a minion's height), no longer the elf. He sees one tile, the wall's.
  - While it stands it blocks every move and his sight (rules.ts `Board.wall`, `wallOn`, `sightOf`). Its tile is path in the place, so
    breaking it builds no world again. The run keeps the account's state (`Run.wallDown`, following the host's `wall.broken`).
  - Next to it (`byWall`), he goes wild behind it: his "it saw you" row over and over. The line says "The Abominable Snowman is behind
    this wall of ice.", and the card shows "A wall of ice" with "Breaking it costs 5 boss tokens. You have N." (core `wallLine`). Its
    buttons are "Break the wall", greyed under 5 tokens, and "Not now".
  - Broken, he comes through at once if you stand next to it: he walks up and his fight starts (state.ts `breakWall`: the move is the
    king's, which costs nothing, so a loss leaves you there). The pop-up says "You broke the wall of ice!" and which tokens it took (core
    `wallTakenLine`), for `SNOWMAN_WALL.brokePopMs` (4.5 s). Later, his sight is the wall's tile alone, so he never watches the corridor.
  - **The cost** (Eric, Dec 21): `SNOWMAN_WALL.tokens` (5) of the boss tokens you hold, picked at random by the server (core
    `pickWallTokens`: every token your inventory shows, `tokenBosses`, each as likely; a boss can give several). On the server it's one
    ledger op keyed by the account alone (`opKeys.snowmanWall`), one leg per boss picked, guarded so every picked token is there as it
    goes in, all in one transaction. So it's spent once and never short, a replay answers what the first break took, and the op is the
    wall's state (`snowmanWallBroken`, `wallTaken`). A token spent beside it between the pick and the spend: it picks again (3 tries).
- **His match** (POST `/api/dungeon/snowman`; `server/src/snowman-quest.ts`): refused (403) until the account's wall is broken, then
  Santa's refereed match (`santa-match.ts` `startRefereedMatch`, `refereedParty`) with his settings (`SNOWMAN_MATCH`, `snowmanMatchSettings`:
  Maia 1800, his one clock). His two limits are `snowman_matches` (1 at once, 20 a day). The lobby referees it as Santa's (lobby.ts, "A
  refereed match"), his powers included. The maze asks for it as his fight starts. With no answer it's a boss battle on the device, on
  the same clock, which wins nothing.
- **His clock** (Eric, Dec 21; `Settings.bossMatchClockSeconds`, `matchClockSettings`, `SNOWMAN_MATCH.clockSeconds` 180): one clock for
  the whole match, started with the first turn after his entrance, running through both sides' turns and the God King's strike, never
  stopping; no increment, no move clock. Its end is in the boss's state (`clockEndsAt`, the runner's `startMatchClock`), and the bank only
  mirrors what's left (`syncMatchClock`), so the bank's rules lose the battle on time. Online the server's clock decides (lobby.ts, "The
  battle's one clock"): at 0:00 during his turn the battle ends then, his late move never played; with no move in on your turn it
  ends as the turn locks, nothing scored (Dec 22, [decision](../decisions/2026-12-22-snowman-clock-end.md)); a move of yours already in is
  played first if its scores come within `SNOWMAN_MATCH.lateScoreMs` (1 s; one that may be mate is waited for). If our engine server had owed his move or your move's scores for over `SNOWMAN_MATCH.owedMs` (5 s) at 0:00, the match ends with no result and no life lost ([Dec 31](../decisions/2026-12-31-snowman-owed.md)). A page loaded after the end still says who won and how: the server's `results` carries the boss (every online boss battle, Dec 31). His move landing after 0:00 is never played, even before the alarm comes (`playBoss` checks the clock). The dock shows it the
  whole match (BossDock `matchClockRun`). Test switch `?snowclock=N` (5 to 180 s) on the maze's address.
- **His match flows as solo's Boss alone** (lobby.ts `flowsAlone`: one seat on the one clock): no reveal hold (the reveal's `flow`: the app
  stays on your board, the God King's word said as solo's), his move shown for `BOSS_MOVE_ALONE_MS` (0.45 s) unless it took your queen.
  The God King's move for you, his Last Stand and his powers' moments still show. Measured on the server's lobby with an instant engine:
  about 30 of your moves (118 s of thinking) at 4 s a move, 43 (85 s) at 2 s; with 1 s searches, 26 and 35. Before: 16 and 20.
- **His scene at 0:00** (`dungeon/holiday/SnowmanTimeUp.tsx`, `SNOWMAN_BEATS.timeUp`, BossRules `timeUpMs` 5.5 s, the `boss` phase's
  `timeUp`): Ginger's blizzard sweeps the board, every piece of yours ices over at once, he says one of his four time-out lines, the ice
  cracks and shatters (the Stranger's ice shatter) and the pieces go; then the results, lost on time. Online and on the device alike.
- **The golden present** (the prize; `grantGoldenPresent`): a refereed, vouched, clean win grants one boss crate of every live boss
  (`pickableBossCrates`), unopened, once per account ever (`opKeys.goldenPresent`). A flagged win is held for a person exactly as Santa's
  crate is (`snowman_prize_holds`, source "snowman": `santa-match.ts` `settleWin`, `PrizeKind`). The fair-play case page has its card
  ("Grant the golden present", "Close without the present"). The present's card in the maze says where its crates are (`presentLine`). Running through the maze (Dec 26) there's no present, so the message after beating him says it.
- **Him as a champion** (Eric, Dec 27; [2026-12-27-snowman-champion.md](../decisions/2026-12-27-snowman-champion.md); core `SNOWMAN_PRIZE.champion`): in the present's own op, after the crates, in a random color the account doesn't have (`rollChampion`), `no_trade`. A hold holds both.
  After the present's words the champions' opening plays over the maze (`dungeon/holiday/SnowmanWon.tsx`), until POST `/api/dungeon/snowman/shown` keeps that it was watched (`snowman_champion_shown`). `questAfterWin` asks again until the win is settled, so the words are the settled ones. Admins: "Snowman champion" in the Crates tab's test grants, once an account (`giveSnowmanTest`).
- **GET `/api/dungeon/snowman`**: `{ wall, cost, have, taken?, prize, champion?, signedIn }` (`cost`: 5; `have`: boss tokens held; `taken`: what the
  break took, once broken), asked each time the maze shows.
- **POST `/api/dungeon/snowman/wall`**: `{ wall: "broken", taken }`; 409 with `have` under 5; 401 with no account (a guest can't break it).
  Once it's broken, it answers what the break took, read alone, with no ledger write.

## Files

| What | Where |
| --- | --- |
| His rules (powers) | `packages/chess/src/bosses/snowman.ts` |
| His powers on screen | `packages/app/src/dungeon/holiday/SnowmanPowers.tsx` |
| The wall's cost, pick and words | `packages/core/src/snowman-quest.ts`; `SNOWMAN_WALL` in settings.ts |
| His match's, clock's and prize's settings | `packages/core/src/settings.ts` (`SNOWMAN_MATCH`, `matchClockSettings`, `snowmanMatchSettings`, `SNOWMAN_PRIZE`) |
| His clock | runner.ts (`startMatchClock`, `syncMatchClock`, `matchClockSpent`); lobby.ts ("The battle's one clock"); solo.ts (`armMatchClock`, `matchClockOut`) |
| His scene at 0:00 | `packages/app/src/dungeon/holiday/SnowmanTimeUp.tsx`; its lines `ABOMINABLE_SNOWMAN_TIMEUP_LINES` |
| The wall, his match, the golden present on the server | `packages/server/src/snowman-quest.ts`, tables `snowman-schema.ts` |
| The shared refereed-match code (limits, start, holds) | `packages/server/src/santa-match.ts` (`RefereedMatch`, `PrizeKind`) |
| The wall in the maze | `packages/app/src/dungeon-tokens/` (rules.ts, state.ts, DungeonTokens.tsx, world.ts, solids.ts `iceAt`, maze.ts) |
| The app's requests | `packages/app/src/dungeon/holiday/snowman-net.ts`; App.tsx (`snowQuest`, the dungeon's `onFight`) |

## What a frame costs

Nothing new: the wall is one figure from the art's page, his wild loop picks a column of his baked sheet, and the powers' moments reuse
Ginger's drawings, made on first use. The requests are a few a visit, never in a frame.

## Tests

- `packages/chess/test/snowman.test.ts`: both powers, the held pieces, fair play's skip (a frozen turn counts unless the best was frozen,
  not every move was scored, or one move was left), the test switch, their moments' lengths. The
  boss kit (`boss-kit.test.ts`), the parity test and the king-save audit cover him as every boss with powers.
- `packages/server/test/snowman-quest.test.ts`: the wall (5 at random from what's held, under 5 spends nothing, spent once, a replay
  answers what it took, two taps spend once, a token gone mid-break picks again, the ledger agrees), its routes, his match's start (no
  account, the wall standing, his settings, his limits), his refereed lobby with his powers vouched, his clock (one end through his turns,
  run out on your turn or during his, his move after 0:00 never played even before the alarm, his scene then the results, the King's
  strike stops nothing), his match's flow (no reveal hold, his move shown briefly, about 30 moves at 4 s), the golden present (once,
  held, released, voided) and the account's data.
- `packages/app/test/dungeon-snowman.test.ts`: his clock on the device (one end, run out on your turn or while he thinks, his late move
  never played, the scene then the loss) and his scene's order, board and lines.
- `packages/app/test/dungeon-tokens.test.ts`: the wall in the maze (in front of him, off Santa's way, blocking moves and sight, broken).
  `dungeon-minion-sheets.test.ts`: his baked sheet in the maze, his height against the minions. The balance sim plays the maze with
  the wall standing, as an account that hasn't broken it (`Moves.wall`).
- `e2e/dungeon-tokens.spec.ts`: by the wall with no tokens (the card's words, the greyed button, him wild), with 7 (broken, 5 spent at
  random and named in the pop-up, his refereed lobby), a resign back in front of the broken wall; and his clock on a 20 s test clock (a
  move of yours straight to his reply with no reveal on any frame, the clock on screen and running down, then the scene in order, every
  frame of the freeze one ice on each of your pieces, and the loss on time).

## Open

- Numbers are estimates, not sim-tested: the snowball every 3 turns, the avalanche's rage speed.
- His time budget was measured with a stand-in engine server (at once, or 1 s a search); the real one's search times on his match aren't
  measured yet.
- No browser check plays his Snowball or Avalanche on screen (the unit tests and the kit cover the rules).
- Like Santa's, his match can be started without walking the maze (the wall's cost bounds it).
- His sounds: none yet. His scene uses the sounds of the effects it borrows (Ginger's sweep and ice, the Stranger's shatter).
- The wall's pop-up runs 4.5 s, over his walk-up and the start of his lines.
