# The holiday dungeon's minions

Lane: the director. The dungeon's map, its tokens and the moment a minion stops your move are the token maze's
(`packages/app/src/dungeon-tokens/`, its own page). This page is the minions themselves: who they are, how one plays a match and
where its art and lines are. The plan: [2026-12-17-holiday-dungeon-plan.md](../decisions/2026-12-17-holiday-dungeon-plan.md); what
changed from it: [2026-12-18-dungeon-minions.md](../decisions/2026-12-18-dungeon-minions.md).

## How it works today

- **A minion is a boss with no powers.** Three entries on the boss roster (`packages/core/src/boss.ts`) carry `minion: true` and
  `powers: null`: `gingerbread-man`, `little-snowman` and `little-reindeer`. The mini boss `abominable-snowman` was one until Dec 21:
  with his powers he's his dungeon's own boss (`dungeon`), as Santa is ([snowman-quest.md](snowman-quest.md)). His art, lines and kit
  are still in this folder's form (`dungeon/holiday/abominable-snowman*.ts`).
- **Met only by id.** `isPlayable` needs powers, so a minion is in no menu, no random pick, no tower deal, no guest list, no unlock,
  no token drop and no dice face. `chooseBoss(roll, id)` gives a minion when its id is asked for (`isMinion`), and only then.
- **Its match is a solo boss battle.** The caller starts a battle with the minion's id as `bossId` and its strength as
  `bossAloneMaia` (the maze: `startSolo("raid", { dungeon })`). The runner plays it like any boss battle with every power step
  skipped: no meter, no banner, no power moment. The crowd's God King and his save work as in any battle.
- **Each has its own attack on a king** (the director, Dec 18), in the God King's save, at its mate and on the loss screen, as every
  boss has: its kit's `kingAttack`, its own poses on the shared beats (`KING_ATTACK`, ten hits), about a square tall (34 frame pixels
  a square). The gingerbread man runs in and tags the king, the little snowman pops up and throws snowballs from a square off, the
  little reindeer trots in and charges. One small hit effect each on the king's square (`snowHit`, `crumbHit`, `hoofHit`), three
  `kingAttack` lines each, and their ids on `KING_ATTACKERS`, so the server waits for the attack at a minion's mate. Silent for now.
  The abominable snowman has his (Dec 21): ten big snowballs, each bursting on the king's square with his own `bigSnowHit`.
- **Not on the select screen**, so it has no tile framing or tint.
- **A test link meets one.** On an admin's Boss alone, `?boss=<its id>` asks for a minion (`chosenBoss`, `screens/Home.tsx`; the
  other test switches' gate). No player's link and no menu does. The browser checks use it to stand each minion beside the board.
- **A figure's id is its roster id** (`little-snowman`, never a name of its own): the browser checks ask for a kit's figure by
  `?boss=<the figure's id>`, and a name the roster doesn't know meets a random boss.

## Files

- `packages/app/src/dungeon/holiday/minions/`: `kit.ts` (the small drawing kit), `gingerbread-man.ts`, `little-snowman.ts`,
  `little-reindeer.ts`. Each is a `Character` with a boss battle's moments (`idle`, `entrance`, `thinking`, `move`, `capture`,
  `hurt`, `check`, `smug`, `rattled`, `defeat`, `victory`) and two for the maze: `spot` (it sees you) and `walk` (it walks up).
  Each file ends with its attack on a king: a second `Character` (`…_ATTACK`) with the same parts and palette in a wider frame,
  put together from the same `draw(pose)` by `attackOnBeats` (kit.ts). Nothing is redrawn.
- `packages/app/src/dungeon/holiday/effects.ts`: the three hit effects and their items, listed in `characters/effects.ts` and
  `characters/power-art.ts` with every boss's.
- `packages/app/src/dungeon/holiday/lines.ts`: three lines a moment for each, how often a moment speaks, and a goodbye each.
- `packages/app/src/dungeon/holiday/kits.ts`: their boss kits, spread into `BOSS_KITS` (`characters/kits.ts`).
- `scripts/bake-dungeon-minions.ts` (`npx tsx`): bakes each minion's `idle`, `walk` and `spot` into `minions/<id>.png` (under 3 KB
  each) and `minions/sheets.ts` (sizes, each frame's time, a hash of the frames). Run it again after a change to a minion's drawing.
- **In the maze** (`docs/areas/dungeon-tokens.md`): Jingle and Holly are gingerbread men, Tinsel a little snowman, Sprout a little
  reindeer, and the pair fought on two boards, Cocoa and Nutmeg, a little snowman and a little reindeer. Each stands, sees you and walks up as its own figure, and its fight is a match against its own kind.
- The abominable snowman's map figure is its own work (PR #1504); his battle kit (#1517, wired Dec 21: `abominable-snowman-kit.ts`,
  spread into `BOSS_KITS`) draws him in his match.

## What a frame costs

Nothing new. A minion's frames are painted the first time one is read (`lazyAnim`) and kept; a match draws them through the same
`BossCharacter` every boss uses, and nothing here runs per frame. The maze runs none of the drawing code: it loads each kind's baked
picture once as the dungeon opens, the engine sends it to the graphics card on the first frame, and a frame reads a few numbers to
pick a column (docs/rules/eric.md, "Keep the frame rate"). No frame makes a picture, a canvas or an array. An attack is the same: its frames and its hit
effect are built the first time they're read and kept, and the board draws them ahead once a battle (`prewarmKingAttack`), as it
does for every boss. An attack's frames reuse the figure's own parts, so it adds few pictures.

## Tests

- `packages/core/test/minions.test.ts`: in no list, never random, met by id.
- `packages/chess/test/minion-kit.test.ts`: each plays seeded battles with every boss-kit invariant and no power step.
- `e2e/boss-side.spec.ts`: each minion whole on screen beside the board and on the result screen at every key size, facing the board.
- `packages/app/test/boss-kits.test.ts`: every kit's figure goes by its boss's roster id.
- The roster-wide app tests cover their kits (every moment, lines' counts and widths, portraits, the bar's size, facing, an attack
  of its own on a king and its place at all 64 squares). One leaves minions out by design: the select's tiles (`boss-select`).
- `packages/app/test/minion-attacks.test.ts`: each attack is the minion's own parts on the shared beats, never touches its frame's
  edge, reaches the king at every hit, and its effect stays inside the square in its own colors.

- `packages/app/test/dungeon-minion-sheets.test.ts`: the baked sheets match the drawings, and the maze's side of them.

## Open

- Sounds: none yet (`sounds: {}`), the attacks' included.
- No browser test plays a minion's attack yet (`e2e/king-attack.spec.ts` takes the playable bosses).
