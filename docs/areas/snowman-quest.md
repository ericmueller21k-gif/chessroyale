# The Abominable Snowman's side quest (his wall, his match, the golden present)

Lane: the director, full lane (it spends boss tokens and grants crates: stored data and wallets; fair play). Eric's plan (Dec 19):
[2026-12-19-holly-and-the-snowman.md](../decisions/2026-12-19-holly-and-the-snowman.md). Why it's built this way:
[2026-12-21-snowman-powers.md](../decisions/2026-12-21-snowman-powers.md), [2026-12-21-snowman-wall.md](../decisions/2026-12-21-snowman-wall.md),
[2026-12-21-snowman-match-and-prize.md](../decisions/2026-12-21-snowman-match-and-prize.md). The maze: [dungeon-tokens.md](dungeon-tokens.md);
Santa's refereed match, whose code this shares: [santa-match.md](santa-match.md).

## How it works today

- **Who he is.** The Holiday Dungeon's mini boss (roster `abominable-snowman`, `dungeon: true` like Santa: met only where the maze starts
  his fight). His art, lines and kit: #1517's (`dungeon/holiday/abominable-snowman*.ts`); his attack on a king hurls ten big snowballs
  (`bigSnowHit`, his own burst). He fights as himself (state.ts `bossOf`), no longer as the stand-in.
- **His powers** (`packages/chess/src/bosses/snowman.ts`; numbers `BOSS_POWERS.snowman`, `rageSpeed["abominable-snowman"]` 1.5):
  - **Snowball** (passive): every 3 of your turns from the second, one of your pieces is frozen for that turn. It's picked at random from
    the seed (Moo's Moonbeam pick, `chooseBeams` "random"), never the king, always leaving you a legal move. Test switch `?power=snowball`:
    one every turn.
  - **Avalanche** (ultimate, warned a turn ahead, at most 2 a battle): your pieces in the 3 x 3 round your most crowded piece are frozen
    for that turn (Ginger's Super Freeze pick, `chooseSuperFreeze`, `superHeld`).
  - Both ride on the held pieces' one rule: the judge, the bots and the God King play only the moves left, and a frozen turn is a
    "bossPower" skip for fair play. Neither asks an engine, so his refereed match stays on the server's word.
  - On screen (`dungeon/holiday/SnowmanPowers.tsx`): SNOWBALL! and AVALANCHE!, his `throw` and `roar`, Ginger's ice bolt, ice on a piece
    and Super Freeze block. Beats: `SNOWMAN_BEATS`.
- **His wall of ice** (the maze's `=`, `MazeData.wall`): at the mouth of a dead end north of the corridor past Tinsel, off the way to
  Santa, with him behind it and the golden present behind him. The dead end looks north, as the camera does, so the wall is drawn in
  front of him (Dec 21: his old pocket, south of the corridor, put him in front of it). In the maze he's his own baked figure (#1504's
  sheet, in `MINION_SHEETS` with `tall` so he stands half again a minion's height), no longer the elf. He sees one tile, the wall's.
  - While it stands it blocks every move and his sight (rules.ts `Board.wall`, `wallOn`, `sightOf`). Its tile is path in the place, so
    breaking it builds no world again. The run keeps the account's state (`Run.wallDown`, following the host's `wall.broken`).
  - Next to it (`byWall`), he goes wild behind it: his "it saw you" row over and over. The line says "The Abominable Snowman is behind
    this wall of ice.", and the card shows "A wall of ice" with what breaking it takes and what you still need (core `wallLine`). Its
    buttons are "Break the wall", greyed until you hold one token of each, and "Not now".
  - Broken, he comes through at once if you stand next to it: he walks up and his fight starts (state.ts `breakWall`: the move is the
    king's, which costs nothing, so a loss leaves you there). The pop-up says "You broke the wall of ice!". Later, his sight is the wall's
    tile alone, so he never watches the corridor.
  - **The cost**: one token of each live boss (core `wallBosses`: `isPlayable`, the inventory's own list; 14 today). On the server it's
    one ledger op keyed by the account alone (`opKeys.snowmanWall`), guarded so every token is there as it goes in, all in one transaction.
    So it's spent once, never short, and the op is the wall's state (`snowmanWallBroken`).
- **His match** (POST `/api/dungeon/snowman`; `server/src/snowman-quest.ts`): refused (403) until the account's wall is broken, then
  Santa's refereed match (`santa-match.ts` `startRefereedMatch`, `refereedParty`) with his settings (`SNOWMAN_MATCH`, `snowmanMatchSettings`:
  Maia 1800, a 3-minute bank and 2 seconds a move, out of time a loss). His two limits are `snowman_matches` (1 at once, 20 a day). The
  lobby referees it as Santa's (lobby.ts, "A refereed match"), his powers included. The maze asks for it as his fight starts. With no
  answer it's a boss battle on the device, which wins nothing.
- **The golden present** (the prize; `grantGoldenPresent`): a refereed, vouched, clean win grants one boss crate of every live boss
  (`pickableBossCrates`), unopened, once per account ever (`opKeys.goldenPresent`). A flagged win is held for a person exactly as Santa's
  crate is (`snowman_prize_holds`, source "snowman": `santa-match.ts` `settleWin`, `PrizeKind`). The fair-play case page has its card
  ("Grant the golden present", "Close without the present"). The present's card in the maze says where its crates are (`presentLine`).
- **GET `/api/dungeon/snowman`**: `{ wall, cost, held, prize, signedIn }`, asked each time the maze shows.
- **POST `/api/dungeon/snowman/wall`**: `{ wall: "broken" }`; 409 with `missing`; 401 with no account (a guest can't break it).

## Files

| What | Where |
| --- | --- |
| His rules (powers) | `packages/chess/src/bosses/snowman.ts` |
| His powers on screen | `packages/app/src/dungeon/holiday/SnowmanPowers.tsx` |
| The wall's cost and words | `packages/core/src/snowman-quest.ts` |
| His match's and prize's settings | `packages/core/src/settings.ts` (`SNOWMAN_MATCH`, `snowmanMatchSettings`, `SNOWMAN_PRIZE`) |
| The wall, his match, the golden present on the server | `packages/server/src/snowman-quest.ts`, tables `snowman-schema.ts` |
| The shared refereed-match code (limits, start, holds) | `packages/server/src/santa-match.ts` (`RefereedMatch`, `PrizeKind`) |
| The wall in the maze | `packages/app/src/dungeon-tokens/` (rules.ts, state.ts, DungeonTokens.tsx, world.ts, art.ts `iceWall`, maze.ts) |
| The app's requests | `packages/app/src/dungeon/holiday/snowman-net.ts`; App.tsx (`snowQuest`, the dungeon's `onFight`) |

## What a frame costs

Nothing new: the wall is one figure from the art's page, his wild loop picks a column of his baked sheet, and the powers' moments reuse
Ginger's drawings, made on first use. The requests are a few a visit, never in a frame.

## Tests

- `packages/chess/test/snowman.test.ts`: both powers, the held pieces, fair play's skip, the test switch, their moments' lengths. The
  boss kit (`boss-kit.test.ts`), the parity test and the king-save audit cover him as every boss with powers.
- `packages/server/test/snowman-quest.test.ts`: the wall (short spends nothing, spent once, two taps spend once, the ledger agrees), its
  routes, his match's start (no account, the wall standing, his settings, his limits), his refereed lobby with his powers vouched,
  the golden present (once, held, released, voided) and the account's data.
- `packages/app/test/dungeon-tokens.test.ts`: the wall in the maze (in front of him, off Santa's way, blocking moves and sight, broken).
  `dungeon-minion-sheets.test.ts`: his baked sheet in the maze, his height against the minions. The balance sim plays the maze with
  the wall standing, as an account that hasn't broken it (`Moves.wall`).
- `e2e/dungeon-tokens.spec.ts`: by the wall with no tokens (the card, the greyed button, him wild), with one of each (broken, the
  tokens spent, his refereed lobby), and a resign back in front of the broken wall.

## Open

- Numbers are estimates, not sim-tested: the snowball every 3 turns, the avalanche's rage speed, 3 + 2.
- No browser check plays his Snowball or Avalanche on screen (the unit tests and the kit cover the rules).
- The device fallback plays him on the boss battle's 10-minute clock, not his 3 minutes.
- Like Santa's, his match can be started without walking the maze (the wall's cost bounds it).
- His sounds: none yet.
