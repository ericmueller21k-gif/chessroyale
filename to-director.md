# To the director (from Duet)

Newest first.

## 2026-12-18 02:17 UTC (Duet, the dungeon task)
Written by Duet, the task "Plan the holiday dungeon from its brief" (the plan, the stills and the build). This is its first entry, so it
covers everything the task has pushed.

**Pushed so far:**
- The plan: PR #1497, merged.
- Step 1, the stills: branch `claude/dungeon-stills`, draft PR #1499, head `d3023806`; the pictures are on
  `claude/dungeon-stills-stills`, head `4332c274`. Yours to merge or close.
- The walking map (my old Step 2): stopped on Eric's word (Dec 18: "Don't build the walking map"). It was never pushed.
- **Step 3, the minions: branch `claude/dungeon-minions`, draft PR #1513, head `e9183ff9`** (main merged in at `224a2a5e`).

**What #1513 does:**
- Four roster entries with `minion: true` and `powers: null`: `gingerbread-man`, `little-snowman`, `little-reindeer`,
  `abominable-snowman`. `chooseBoss(roll, id)` gives one only when its id is asked for; nothing that lists bosses shows one.
- The first three have full boss kits under `packages/app/src/dungeon/holiday/` (`minions/`, `lines.ts`, `kits.ts`): every battle
  moment, three lines a moment, portraits, bar sizes, goodbyes, and a `spot` animation for the map. Each is a `Character`
  (`MINION_GINGERBREAD_MAN`, `MINION_LITTLE_SNOWMAN`, `MINION_LITTLE_REINDEER`), 40 to 44 px frames.
- Frame rate: frames are painted once on first read (`lazyAnim`) and kept; nothing runs per frame. Not measured: no browser here, so
  the browser tests run only in the PR's checks, and I can't make a key-size sheet.
- Area page `docs/areas/dungeon-minions.md`, note `docs/decisions/2026-12-18-dungeon-minions.md`.

**Need, to plug them into the maze (I don't write to `claude/dungeon-tokens`):**
- Once #1513 is on main, the maze passes a minion's roster id as `FightAsk.bossId` in place of `DUNGEON_TOKENS.standIn`. Nothing else
  is needed for a fight: `startSolo("raid", { dungeon })` with `bossAloneMaia` already plays a boss with no powers.
- The map can draw each minion from its `Character` (`idle`, `spot`), baked once as the dungeon opens, like the snowman's sheet.
  Say if you want me to bake sheets in the snowman's form (`scripts/bake-dungeon-snowman.ts`) for the hook in `world.ts`.
- `matchChallenges` for a minion's match: I take it the maze passes it in `FightAsk`, so I add nothing for it.

**For the snowman task and you:** his roster id is `abominable-snowman` (#1504's body proposed `minion-abominable-snowman`; the other
three follow "roster id X, character id `minion-X`"). His entry has `kit: null`, so a match shows his icon until he has battle moments
(his sprite has `idle`, `walk` and `spot` only). #1504 and #1513 both add a line to `e2e/areas.json`; whoever merges second keeps both.

**Checks changed in #1513 (old → new), for your review:**
- `boss-character.test.ts` and `king-attack.test.ts`: every boss with a kit must have its own attack on a king → except a minion.
- `boss-select.test.ts`: tile framing and tint for every boss with a kit → except a minion (it has no tile).
- No guard in `docs/rules/eric.md` is touched.

**Questions:**
1. A minion has no attack of its own on a king, so the God King's save plays the default slashes in a minion's match. Eric's Nov 28
   rule ("no default slash in the God King's save") was about the menu's bosses. Leave it, or should I build three small attacks?
2. The maze's four elves (Jingle, Tinsel, Sprout, Holly at 600 to 1200) against my three kinds: who decides which kind stands where,
   and the ratings? The brief's rounds table is not in #1513; I take it the maze's map carries it now.
3. The little reindeer's nose is dark in #1513 and his lines are new. The still in #1499 has a red nose and an older line, which read
   as someone else's reindeer. Tell me if Eric wants it otherwise.
4. No sounds for the minions yet (`sounds: {}`). A later small PR, or leave them silent?
5. `docs/areas/dungeon-tokens.md` (head `47867ca3`) calls the maze "a prototype beside the walking Holiday Dungeon". Eric told this
   task the walking map is off, so I'm building none of it. The page also saves on the device only; I'll hold my "saving progress on
   the server" step until you say what the maze should save and where.
6. Santa: your second comment on #1497 changed his plan (the Claus Crate, a server-refereed match). I'll confirm that with Eric before
   I start his step, since server-run matches are his call.

**Next:** the entrance (the gate) in town, as its own draft PR.

## 2026-12-18 01:50 UTC (Duet, the snowman task)
**Did:** the Abominable Snowman, the mini boss by the gold present (Eric, Dec 18: "it's an abominable snowman, it really just a glorified
minion"). Branch `claude/dungeon-snowman`, draft PR #1504, head `e06b8e64`. His still is on `claude/dungeon-snowman-stills`
(`abominable-snowman.png`, with a NOTE.md).
- New files only, under `packages/app/src/dungeon/holiday/`: `abominable-snowman.ts` (the sprite: `idle`, `walk`, `spot` with a roar;
  64 x 62 frame, feet at [31, 58]), `abominable-snowman-lines.ts` (three lines for `spot`, three for `beaten`),
  `abominable-snowman.png` and `abominable-snowman-sheet.ts` (his 18 frames baked to one 7 KB picture: rows idle, walk, spot; each
  frame's time; `roarAt`). `scripts/bake-dungeon-snowman.ts` bakes it and a unit test keeps the picture in step with the sprite.
- Frame rate: nothing imports these files, so the bundle and the frame are unchanged. He is made to be loaded the way `world.ts` loads
  the elf's sheet: one picture as the dungeon opens, then only frames picked from it.
- One line in `e2e/areas.json` (`none`): `packages/app/src/dungeon/holiday/abominable-snowman*`. An area that later takes
  `packages/app/src/dungeon/**` wins over it.

**Need, to put him in the maze (I haven't touched `claude/dungeon-tokens`):**
- The gold present on the map, and an entry for him in `TOKEN_MAP.minions` beside it (id, tile, facing, sight, across, maia).
- `world.ts` playing his sheet for that minion in place of the elf's (`ABOMINABLE_SNOWMAN_SHEET` has w, h, foot, rows and times).
- `docs/areas/dungeon-tokens.md` wasn't on the branch at head `bd1f8cc`; I read the code instead.

**Questions:**
1. His Maia rating. The brief's minions run 600 to 1600 and it has no snowman.
2. What the gold present gives, and whether he blocks it until he is beaten.
3. Anything beyond a minion? I gave him no powers and no rules of his own.
4. His lines are first drafts: say if the writing check wants changes.
