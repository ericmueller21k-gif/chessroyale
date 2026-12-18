# The Holiday Dungeon: the build plan (Dec 17, 2026)

**Status: proposed. This is Step 0 of the brief ([docs/briefs/holiday-dungeon.md](../briefs/holiday-dungeon.md), on PR #1494):
the plan only, for the director's review. Nothing here is built, and no code changes with it.** The brief names this file, so
the plan sits in `docs/decisions/` although its calls are still open; each call below is marked as a recommendation until the
director or Eric settles it.

What Eric asked for, in his words (from the brief): the gate dressed "make sure do not do this if it's going to make our
frames slow"; the dice idea "I like your vision. We'll have to look at that later because we could actually make some fun with
it."; reloading the dungeon is fine because "it's not gonna be bigger than the town"; Santa's thrown piece "Just make it
randomly, it'll be funnier that way"; the hats because "we always maintain that the chessboard doesn't really get manipulated
too much"; the Sleigh Ride's limit is "these calculations that make it fun".

How to read the file names: a path with no note exists on main today (checked at `075911f8`); **(new)** marks a file this work
adds. A few facts came from a read of the code that I could not check line by line; they are marked *(to confirm in the
build)*.

## 0. What the code says before we start

Six findings change how the brief's parts are built. Each is a fact about today's code, with the file that shows it.

1. **The "west gate" is in the north wall, to the left of the Colosseum.** `packages/app/src/town/street-plan.json` has the lots
   "The west gate" and "The east gate" in the back wall, either side of the Colosseum, and the town wraps east to west
   (`"wrap": {"ew": true, "ns": false}`), so the town has no west edge. That matches Eric's "a bit off to the left of where the
   Colosseum is". A guard test says you walk up to a gate and never through it (`packages/app/test/town-north-edge.test.ts`,
   "the gates stand in the back wall either side of the Colosseum"). So the entrance is a walk-up card on the gate, and the
   guard test stays as it is.
2. **The town leaves the page while a battle is on.** A challenge from the town takes the town off the screen
   (`packages/app/src/App.tsx` `challengeFromTown`: `setShowTown(false)`) and "Back to town" puts you back on your square
   (`backToTown`, the `Stand`). The town also ends Stockfish's workers while it is open, because up to four of them beside the
   town's pictures made iOS reload the page (`packages/app/src/town/TownPage.tsx`, `pauseEngines`). The only thing drawn over a
   live town today is a menu page, with the town's frame loop halted under it (`TownPage.tsx` `covered`, `Town.tsx` `squeeze`).
   No match is played over a loaded town or room today.
3. **The town's walking code belongs to the town.** `packages/app/src/town/plan.ts` holds one plan for the whole module, and
   `camera.ts`, `world.ts` (`findPath`, `walkable`), `street.ts`, `render.ts` and `minimap.ts` read its size directly. The
   `Walker` class (`town/world.ts`) and the camera's math (`town/camera.ts` `View`, `setView`, `proj`, `pickSquare`) don't
   depend on the plan. The 3D engine itself knows nothing about the town: a world is data
   (`packages/app/src/world/types.ts` `WorldData`), and `docs/areas/world-engine.md` ("Before the first room or dungeon")
   lists what a dungeon would need from it.
4. **"Several bosses" means one board.** The tower's `settings.bossIds` puts two or three bosses on one board, taking turns
   (`packages/core/src/tower.ts` `floorSettings`, `packages/chess/src/runner.ts` `several()`). It does not give two boards. The
   nearest thing to several boards at once is the Hidden Boss's second phase (`packages/app/src/recluse-phase2.ts`
   `Phase2Game`, `packages/app/src/screens/Recluse2.tsx`): four boards inside one board's square, one engine playing them in turn.
5. **Every playable boss has powers.** `packages/core/src/boss.ts` `isPlayable` needs a kit and powers, so a minion (a plain
   Maia opponent with the God King helping you) and a Santa with no powers yet both need a small new path. The runner already
   checks `b?.powers` before it uses them in most places (`runner.ts`), which is a good start.
6. **A boss battle's clock is 10 minutes plus 10 seconds a move** (`BOSS_CLOCK` in `packages/core/src/settings.ts`; Eric,
   Oct 30). The brief says "10 minutes on your clock". Call 6 below.

Work in flight that touches the same files (open PRs on Dec 17): #1485 (solo boss battle with local bots: `solo.ts` and the
solo start in `App.tsx`), #1493 (the home button while the town's snow is on), and the room PRs (#1476, #1478, #1492:
`town/shops/`). The match launcher in PR 3 starts from main after #1485 lands or rebases on it.

## 1. The entrance in Chess Town

**What you see.** The west gate (the lot "The west gate") is dressed while the dungeon is open: a wreath where the crown crest
is, candy canes on its pilasters, a string of Christmas lights round the arch, and a soft beam of light standing behind the
wall so it can be found from the plaza. Tap the gate (or walk into it with the keys) and you walk to its foot, where a card
opens: the name, a clock icon with "42 days left", your progress once you have started ("3 of 8 won"), and **Enter**.

**How it's built.**

- The art is baked pixel art, as all of the town's is (`scripts/bake-town.ts`). `packages/app/src/town/wall.ts` draws the
  gateway and its crest (`crest?: boolean` on the wall's spec); it gets a holiday dress for the same gateway (the wreath and
  the candy canes), under its own picture key. Both pictures are baked, and the town picks one as it loads, so the gate goes
  back to normal at the end of the window with no new bake and no deploy.
- The lights blink with a looping `Anim` of two or three frames, the way Hollow's window does
  (`packages/app/src/town/houses/hollow.ts`: 4 frames at 520 ms). The glow is the engine's `Glow` on the wall
  (`docs/areas/world-engine.md`, "A light": its pool on the ground is baked once). The beam is one tall baked `Sprite` with soft
  edges. The engine's lights are off by day, so by day the blinking frames and the beam carry the look. None of this is a
real-time light, and none of it adds work to the frame loop.
- The card is a new kind beside the town's others (`interface Card` in `packages/app/src/town/Town.tsx`: boss, home, coliseum,
  table, person, shop). The clock icon is the quests page's (`ClockIcon` in `packages/app/src/components/QuestsOverlay.tsx`,
  moved to a shared file). The card's text is centered (Eric's town card rule).
- The minimap gets a small wreath mark at the gate (`packages/app/src/town/minimap.ts`, beside `MAP_BAND`, the Colosseum's band).
- The window is `HOLIDAY_DUNGEON.from` and `until` in settings, read the way `SNOW` is (`packages/core/src/settings.ts` `SNOW`,
  `packages/app/src/town/snow.ts` `snowOn`): Central-time dates, and a test switch (`/town?dungeon=1` or `0`) as `?snow=` has.
  `from` stays empty until launch, so the gate stays plain for players while the parts are built.
- "N days left" is counted in whole days to `until`: "42 days left", "1 day left", then "Last day".
- **Frames.** The town's frame rate is measured before and after this PR the way `docs/rules/eric.md` says (headless at
  390 x 844 and 1440 x 900, five seconds of walking, the medians of four runs), plus the `@perf` specs. If the lights or the
  beam cost a measurable frame, they are cut back to a still picture.

**Calls.** The name: I recommend keeping **"Holiday Dungeon"**. It says what it is, and it sets the pattern for the theme
dungeons after it ("Spring Dungeon"). Leaving through the dungeon's own way out never asks; leaving any other way (the browser's
back, a menu) asks first, as leaving Chess Town does (`packages/app/src/town/LeaveTown.tsx`). When the window ends while you
are inside, you can finish your visit, and the gate is plain the next time the town loads.

## 2. The dungeon kit and this dungeon's map

**The kit** is what every later dungeon reuses: a place described as data, walking on it, the camera, encounters, the puzzle
gate, saving, and the match launcher. The Holiday Dungeon is one data file and its art on top. New code lives in
`packages/app/src/dungeon/` **(new)**, with a new area page `docs/areas/dungeon.md` **(new)** and its paths in `e2e/areas.json`.

**The engine: the town's 3D engine, with the dungeon as its own world (recommended).** The dungeon is an outdoor, flat map:
ground colors, sprites standing on it (trees, presents, candy canes, snowbanks, fences), a few blocks, and snow. That is what
`packages/app/src/world/engine.ts` already draws well: sprites are chunked and culled, snow is one draw
(`Engine.setSnow`), figures and labels are pooled (`Engine.figure`, `Engine.label`, `Engine.shadow`). Of the four changes
`world-engine.md` lists before a first dungeon, a flat outdoor map needs none: no stairs or pits (#2), no inside walls (#3),
no lights that move (#4), and no world swap on one context (#6), because the dungeon is its own screen with its own engine,
started after the town has left the page. One WebGL context is alive at a time, as today. `world/engine.ts` itself does not
change. The other choice was a very large "room" (`packages/app/src/town/shops/room.ts` `makeRoom`, drawn by
`packages/app/src/world/pen.ts`); rooms are built for one screen of indoor scene, and `ShopRoom.tsx` is tied to shops, so that
path means more new code for a worse fit.

**Walking.** `Walker` and `findPath` move from `town/world.ts` into `packages/app/src/world/walk.ts` **(new)**, with the grid
(width, depth, whether it wraps) passed in. The town calls them with its own grid, so nothing in the town changes and its
specs guard the move. The dungeon adds one function, `reach(place, from, rule)`, which returns the list of tiles you may move to.
Free walking is the rule "any tile of the path you can get to". Every move in the dungeon goes through that list, so a dice
mode later is a second rule and no rewrite (section 9). The camera reuses the town's math from `town/camera.ts`; its wrap helpers
read the town's size, so the kit passes its own grid to the few that matter. If that split turns out to touch too much of the
town, the kit keeps a small copy of those helpers instead. That is the kit PR's main risk, and it is decided there with the
town's specs as the guard.

**Your figure.** You walk as you look in the town. The town draws you inside `Town3D` (`packages/app/src/town/engine3d.ts`),
which is the town's own; the kit PR lists what can be shared without touching the town's frame path *(to confirm in the
build)*. If your ride can't be shared cheaply, you walk the dungeon on foot as your pawn.

**The map.** The same grid as the town (54 x 54 tiles, no wrap), entered at the south. The path winds north in stretches of at
most 8 tiles, two tiles wide, with a clearing at Ginger, at the snow wall and at Santa. Trees, presents, candy canes, snowbanks
and fences line both sides, and only path tiles are walkable. Along it, in order:

```
start → minion 1 → minion 2 → two minions → Ginger (halfway, by a small gingerbread house)
      → the snow wall and its puzzle table → minion 5 → two minions → the last minion → Santa's clearing
```

The map is one data file (`packages/app/src/dungeon/holiday/map.ts` **(new)**): the tiles and their kind (path, verge, a
present, ice, a trap for later), where each prop stands, and each encounter's tile, facing and sight. Art that exists is reused:
Ginger's house and candy pieces (`packages/app/src/town/houses/gingerbread.ts`, `packages/app/src/town/shops/candy-kit.ts`), the
elves and the Santa hat (`packages/app/src/town/shops/elf-rig.ts`, `ginger-elves-art.ts`), the garden fence
(`packages/app/src/town/dressing.ts`). New art (pines, presents, candy canes, snowbanks, the snow wall, the two giant trees) is
pixel art in TypeScript, baked by a second run of the town's bake into its own small manifest (one or two atlas pages),
loaded under the town's loading card (`packages/app/src/town/load-steps.ts`).

**Frames.** The dungeon holds the town's budget on a phone: a `@perf` spec for it beside the town's (`e2e/perf.spec.ts`: a
frame under the larger of 1.25 times an empty frame and an empty frame plus 3 ms), nothing allocated a frame, and no engine or
Maia warm while you walk (Eric's town rule).

**Calls.** The path two tiles wide (one tile feels cramped, and a dice mode needs room to choose). The snow wall right after
Ginger, as a breather at the halfway point. No other players, chat or presence in the dungeon: it is a solo place.

## 3. Minions and encounters

**The minions.** Three small sprites at the level of the bosses' sidekicks (`packages/app/src/town/sidekicks/*.png`, baked by
`scripts/bake-sidekicks.ts`): a gingerbread man, a little snowman and a little reindeer, each with an idle, a walk and a
"spotted you" hop. A still of the three goes to Eric before they are built (the mockup-first rule).

**The encounter** is new code in the kit (`packages/app/src/dungeon/encounter.ts` **(new)**); nothing like it exists today.
Each minion has a tile, a facing and a sight length (`HOLIDAY_DUNGEON.sight`, 4 tiles, across the path's width). When you step
onto a tile it sees: your walk stops there, a "!" pops over the minion (an `Engine.label`), it walks up to you (a `Walker`),
says one line in a speech bubble (the town's boss bubble: the speech labels in `engine3d.ts`), and the match starts. A minion
you have beaten steps off the path and says a short friendly line if you tap it. In the two-minion rounds, both spot you and
both walk up.

**Lines.** Three lines a minion kind, picked at random, written to `docs/rules/writing.md` (whole plain sentences, a chess pun
now and then). They live in `packages/app/src/dungeon/holiday/lines.ts` **(new)** and go through the director's writing check
with the PR.

**As opponents.** A minion is an entry on the boss roster (`packages/core/src/boss.ts`) with a new flag that keeps it out of
every list players pick from (the boss menu, the tower's deal, the town's homes), a small portrait, and no powers. The runner
gets a tested "boss with no powers" path: no meter, no banner, no power moments. The shared boss kit
(`packages/chess/test/boss-kit.test.ts`) gets a battle with a powerless boss, so the path is covered like every other boss.

## 4. The eight matches, retrying and saving

**Starting a match.** One function, `startDungeonMatch`, built the way the tower starts a floor (`App.tsx` `startTowerFloor`): a
`SoloMatch` (`packages/app/src/solo.ts`) with the round's boss id, `bossAloneMaia` set to the round's rating (the setting solo
boss battles already use for their difficulty), the God King as in any boss battle, and a small `DungeonPlay` object in the
place of the tower's `FloorPlay` (`packages/app/src/tower.ts`) that reports the result. The battle screen is the boss battle's
own (`packages/app/src/screens/Boss.tsx`), so its layout rules and guard tests hold with no new screen for single boards.

**The rounds** are a table in settings, so Eric can tune them:

| # | Who | Maia | Board |
|---|---|---|---|
| 1 | a minion | 600 | one |
| 2 | a minion | 700 | one |
| 3 | two minions | 900 each | two |
| 4 | Ginger, with his powers (`gingerbread`: Freeze and Blizzard) | 1000 | one |
| 5 | a minion | 1200 | one |
| 6 | two minions | 1200 each | two |
| 7 | the last minion | 1600 | one |
| 8 | Santa | 1800 (my number: call 7) | one |

**Losing.** A loss or a draw costs nothing: the result screen offers **Try again** (the same match, at once) and **Back to the
dungeon** (you stand just outside the minion's sight, and walking forward starts it again). There are no lives.

**Saving** follows the tower (`packages/server/src/tower.ts`): a table of its own, `dungeon_runs` (the account, the dungeon's
id, how many matches are won, whether the puzzle is solved, your tile, when), in
`packages/server/src/dungeon.ts` **(new)** with routes under `/api/dungeon`, listed in
`packages/server/src/account-data.ts` (your data's download and delete; `packages/server/test/account-data.test.ts`, "every
table is accounted for") and kept through sign-in the way the tower's rows are *(to confirm in the build)*. It is written at
checkpoints only (a match won, the puzzle solved, leaving), never while you walk. The device also keeps your exact
tile, so a reload puts you back where you stood. A match in progress is kept on the device after every move and rejoined
after a reload, as a tower floor is (`packages/app/src/tower.ts` `KeptFloor`); a two-board round restarts instead (section 5).
Stored data is the full lane.

A solo match is played on the device, so a win is the device's word, as a solo tower climb's is
(`docs/areas/battle-tower.md`: a solo best "stays off any leaderboard and out of anything that pays"). The server only checks
that progress moves one step at a time. Each match pays what a solo boss battle pays today, under the same daily caps
(`SOLO_PAY`) *(to confirm in the build)*, and nothing new. A reward for finishing is still open (1).

**Staying loaded: reload, and load it ahead (recommended).** The brief asks whether a match can open over the dungeon. I
recommend the path the town and the tower already use: the dungeon leaves the page for the match and comes back on the same
tile, and while the result screen shows, the dungeon is loaded ahead in the background the way the tower's rooms are
(`packages/app/src/town/tower-ahead.ts`), so **Back to the dungeon** opens with no loading card. The reason is finding 2:
no match runs over a loaded world today, and the town ends Stockfish while it is open because both at once ran an iPhone out
of memory. Maia alone holds about 400 MB while a battle runs (`packages/app/src/maia.ts`). Keeping a town-sized dungeon under
a battle, with its pictures beside Stockfish's workers and Maia, is the case the code avoids. Keeping it loaded can be tried
later behind one setting if a memory measurement on a phone shows room; the precedent for halting its frame loop exists
(`Town.tsx` `squeeze`).

## 5. The two-board match (rounds 3 and 6)

This is the part that can run in parallel from day one: it needs nothing from the dungeon, and the dungeon needs one call from
it. It gets a test address of its own (`/?twoboards=1`, with the usual switches) so it is playable and checked alone.

**How it's built: two solo battles under one coordinator (recommended).** Each board is exactly a solo minion battle, which
`SoloMatch` already plays. A small `TwoBoardMatch` (`packages/app/src/two-boards.ts` **(new)**) owns two of them and adds what
is shared: the one clock, the God King's charges, the pick of a board, and the joint result. The brief points at the tower's
several-bosses runner; that puts bosses on one board (finding 4), so it isn't the tool here. `Phase2Game` is the model for
running several boards from one driver, and for one engine serving the boards in turn: one Maia worker
(`packages/app/src/maia.ts`) answers both boards, never two.

What it has to change, because today's code assumes one game: the app's one `match` (`App.tsx`) and the test harness's
`window.match` (`e2e/boss-battle.ts`), the boss and God King voices, and the places that look up "the board" by the first one
on the page (`packages/app/src/components/BossCharacter.tsx`, `BossDock.tsx`) *(to confirm in the build)*. Each is scoped to
its board in this PR, with the single-board battle's specs as the guard.

**Layout.** A new screen, `packages/app/src/screens/TwoBoards.tsx` **(new)**, with the boss battle's containers
(`docs/areas/screen-containers.md`, "Boss alone"): the height one board has on that screen is split between two boards, stacked,
on phones and computers alike. Each board has its minion's small portrait and name at its side, and your one pawn, clock and
God King sit where they always do. Checked at every key size (`node scripts/key-sizes.mjs`): both boards whole, nothing
scrolls, a tap lands on the board under it. On a 360 x 640 phone a square is about 22 px, the size of a square in the Hidden
Boss's four-board phase. That is small for a thumb, so a still at phone and computer goes to Eric first (the mockup-first
rule), and the answer may be boards that use more of a phone's height (still open, 5).

**The clock (recommended).** One bank for you. It runs whenever at least one board waits for your move, at normal speed even
when both wait. Each move you make adds the increment once, if the increment stays (call 6). Each minion has its own clock, as
a boss has.

**The God King.** Tap him and pick his move as usual. Then both boards glow softly and a line asks which board; tap one and
the move is played there. A tap anywhere else cancels with the charge kept. His charges are one pool for the round.

**Winning (recommended).** Win both boards to win the round. The round ends the moment one board is lost or drawn, or your
clock runs out; a board you have won stays on screen, marked as won, while you finish the other. A draw counts as a loss, as
it does in the tower. Trying again restarts both boards.

## 6. The snow wall and its puzzle

Past Ginger, a table with a board stands before a wall of snow that closes the path. Walk into the wall first and a line says
"This snow is packed too thick to get through." Walk up to the table and a card opens with one puzzle. Solve it and the wall
collapses (a few baked frames and a puff of snow), its tiles become path, and the checkpoint is saved.

The puzzle is the search screen's (`packages/app/src/components/SearchPuzzle.tsx`, with the rules in
`packages/app/src/search-puzzles.ts` and 100 puzzles in `search-puzzles.json`). The component gets two small props: a rating
band and "solved" reported to its parent, since today it moves on to the next puzzle by itself. "Medium" is the three-star
band, 1400 to 1799 (`SEARCH_PUZZLES.starsFrom`), set in `HOLIDAY_DUNGEON.puzzle`. A wrong move lets you try again, as on the
search screen. The puzzle is picked by the run's seed, so a reload shows the same one.

## 7. Santa

**The character** follows "Adding a boss" in `docs/areas/bosses.md`: his roster entry (`packages/core/src/boss.ts`), sprite and
animation pack (`packages/app/src/characters/santa.ts` **(new)**), sounds (`santa-sounds.ts` **(new)**), kit
(`characters/kits.ts`), portrait (`npx tsx packages/app/scripts/portraits.ts`), intro, victory and defeat. The bag is part of
his sprite, with one animation for swinging it round, reaching in and throwing. His design still goes to Eric before the art
is built. He first lands as a plain boss on the powerless path from section 3, so the dungeon works end to end, and each power
is its own PR after that. No emoji stands for him anywhere a player looks, and every moment has its lines: four for a power or
ultimate's announce and three for any other (`packages/app/test/boss-lines-count.test.ts`).

**His entrance in the dungeon** uses calls that exist: a small camera offset for each thud's shake (`setView` in
`town/camera.ts` takes one), `Engine.setSnow` raising the snowfall a step with each thud, `Engine.shadow` for the shadow that
grows, and his figure dropping with a lift (`Engine.figure`). The two giant trees are tall sprites whose tops are past the
screen's top.

### The missing piece (at the start)

- The rules live in `packages/chess/src/bosses/santa.ts` **(new)**, in `BossRules.opening.setUp`
  (`packages/chess/src/bosses/base.ts`), the way Big Boy's start is made (`packages/chess/src/bosses/bigboy.ts`: a new board
  with a piece taken off, `bases: [{ ply: 0, fen }]`). One of his eight pawns, picked by the match's seed, is gone. A knight or
  a bishop (even odds) lands on a square picked at random among the empty ones, his missing pawn's square included.
- Limits: the square must pass the guards other bosses' drops use (`landCheck` in `packages/chess/src/bosses/tiger.ts`), and
  the new piece never gives check. I add no other limit. Many squares on your side lose him the piece at once, and that is the
  joke; Eric asked for random.
- Lines: "Oh, where's that missing piece?" as he reaches in, then one of Eric's three ("Yep, that looks right.", "Yep, seems
  legit to me.", "Oh, I don't have time to fix that. I've got Christmas to take care of."). The line-count rule asks for four,
  so the PR proposes a fourth for Eric.

### Naughty and nice (all game)

- **The hats.** Two of his seven pawns, by the seed: the naughty pawn in a black cap, the nice pawn in a red hat, each with a
  small face. They are one new piece decoration (`battleDecor` in `packages/app/src/components/BossPowers.tsx`), drawn on the
  piece; the board is untouched. The elf's Santa hat (`elf-rig.ts`) is the starting art.
- **The rule** is a board layer mark (`packages/chess/src/board-layer.ts`). While the naughty pawn is on the board as a pawn,
  the nice pawn carries a mark that shields it from every capture (`shieldFrom: "all"`, the mark Don Dough's gold pieces use
  for pawns: `goldMarks` in `packages/chess/src/bosses/zebra.ts`), en passant included. The mark is worked out fresh each move
  and follows the pawn (`followLayer`). It goes when the naughty pawn is captured or promotes, and when the nice pawn promotes
  (the director's calls, kept). The layer's one lift holds: if the ban would leave you no legal move, every legal move is
  open, so the rule alone can never mate you.
- **A refused capture** shows a line through the refused-move path (`packages/app/src/refused.ts`). Draft, for the writing
  check: "You can't take the nice pawn while the naughty pawn is on the board." The first time, the God King adds the hint.
  Draft: "Santa guards his nice pawn. Catch the naughty one first."
- **His brain** is the boss brain every boss has (Maia with his own preferences), steered the way Chandy's is (`steerPick` in
  `packages/chess/src/bosses/chandy.ts`): among Maia's top moves within a margin of his best, he first takes a move that keeps
  the naughty pawn safe when it is attacked and not defended (defend it, or move it away), and otherwise a push of the nice
  pawn. The two margins are in settings (`guardMargin` and `pushMargin`, in the engine's own units as Chandy's `takeMargin`
  is), with the guard the larger, so he never throws the game away for a hat. The God King's suggested moves and the judge
  read the same layer, so neither offers the banned capture *(to confirm in the build, as Don Dough's shield already works
  this way)*.

### The Ultimate Sleigh Ride

- **Who rides.** Two of his pawns and one other piece of his that is no king, by the seed (fewer if he has fewer).
- **Where they land.** Empty squares in your half. A pawn never lands on the first or last rank, no rider gives check where it
  lands, and the finished position passes the same guards as any boss's made position.
- **How the squares are picked.** The model is the Gardener's watering (`waterFrom` in
  `packages/chess/src/bosses/gardener.ts`, with `waterBand`, `waterTarget`, `waterBudget` and `waterTimeMs` in settings): a
  seeded sample of placements, the cheap filters first, each one searched by the engine on the player's device under a count
  and a time budget. He takes the placement whose gain for him is inside the band and nearest the target. A placement is
  thrown out if it shows a forced mate for either side, or leaves him better than a cap. If nothing fits the band, he takes
  the one nearest it from below; if the budget runs out with nothing searched, the riders each hop one rank forward.
- **The numbers**, all in settings and first guesses for Eric to tune: the band 60 to 150 centipawns, the target 100, the cap
  +250 for him after the ride (or his edge before it plus the band's top, when he was already ahead), 48 placements, 8 seconds.
  The engine's scores are expected results from 0 to 1, so the band is stored in centipawns and converted in one place
  (`cpFromExpected` in `settings.ts`).
- **No stall.** The search runs during the warning turn and the banner, the way an ultimate already warns and then lands
  (`warnThenUnleash` in `bosses/base.ts`), so the ride is ready when the sleigh arrives. Then he plays his turn as usual.

## 8. What's in settings

Everything tunable is in `packages/core/src/settings.ts`:

- **`HOLIDAY_DUNGEON`**: `from` and `until` (empty until launch), the rounds table (who and Maia for each of the eight), the
  clock (bank and increment), `sight` and the encounter's timings ("!" pop, walk-up speed), the puzzle's rating band, and the
  two-board rules (when the clock runs, a draw is a loss).
- **Santa's numbers** in `BOSS_POWERS` beside every other boss's: the thrown piece's kinds, `guardMargin` and `pushMargin`, the
  ride's band, target, cap, budget and time.
- **Feel** (walk speed, the camera, the snowfall for each thud) beside the town's (`packages/app/src/town/feel.ts`).

Words players read are in the app, in lines files beside the others (`dungeon/holiday/lines.ts`, `characters/santa-lines.ts`,
`refused.ts`, `power-words.ts`).

## 9. The dice mode, sketched for later

Walking ships first. Because every move goes through `reach(place, from, rule)`, dice are a second rule:

- You roll two dice whose faces are chess pieces and pick one. You move as that piece moves, along tiles of the path only:
  a rook runs a whole stretch, a knight hops a corner or a trap, a king takes one careful step.
- Some tiles matter, and the map's data already has a kind for each tile: a present (a bonus for your next match, 30 seconds
  or one God King charge), an ice patch (you slide to its end), a candy-cane trap (back two tiles).
- A minion's sight is tiles to steer around or run through on purpose.
- There is never a paid reroll.

It needs the path two or three tiles wide to give a bishop and a knight real choices, which is one reason the first map is
two wide.

## 10. The build plan

Each PR is a draft on `claude/dungeon-<topic>`, green on `check` and the e2e run, with its own e2e checks and a key-size sheet
for every screen it changes. The gate opens for players only when `from` is set (PR 11), so each part can merge when it is
ready. PRs 5 and 8 can run beside the others from the start.

| # | PR | Lane | Effort | Size |
|---|---|---|---|---|
| 0 | This plan | light | high | docs |
| 1 | **Stills for Eric** (mockup first): the map from above, the dressed gate and its card, the three minions, the two-board screen at phone and computer | light | high | one still a screen |
| 2 | **The kit and the map**: `dungeon/` (place data, `reach`, the screen, the loader), `world/walk.ts` moved out of the town, the Christmas art and its bake, snow, `HOLIDAY_DUNGEON` and its test switch, `e2e/dungeon.spec.ts`, a `@perf` spec, `docs/areas/dungeon.md`, `e2e/areas.json` | targeted | high | large |
| 3 | **Minions, encounters and the single-board matches**: the three sprites, sight, the "!" and walk-up, lines, minions on the roster and the powerless-boss path, `startDungeonMatch`, try again, back on your tile, the dungeon loaded ahead | boss (the director may mark the runner's part full) | xhigh | large |
| 4 | **Saving**: `dungeon.ts` on the server (table, routes, sign-in merge, download and delete), the client's progress | **full** (stored data) | xhigh | medium |
| 5 | **The two-board match**: `two-boards.ts`, `TwoBoards.tsx`, the shared clock, the God King's board pick, the result, its spec and sheets; then rounds 3 and 6 wired in | boss | xhigh | large |
| 6 | **The snow wall and puzzle**: the two props on `SearchPuzzle.tsx`, the table, the wall and its collapse, the blocked line | targeted | high | small |
| 7 | **The entrance in town**: the gate's dress, lights, beam, minimap mark, the card and its days left, the way in and out; town frames measured before and after | targeted | high | medium |
| 8 | **Santa, the character**: design still first, then sprite, portrait, animations, sounds, his entrance in the dungeon, intro, victory and defeat; a plain boss | boss | high | large |
| 9 | **Santa's missing piece, and naughty and nice**: `bosses/santa.ts`, the hats, the refused line, the brain's steer, lines | boss | xhigh | medium |
| 10 | **The Ultimate Sleigh Ride**: the placement search and its budget, the sleigh's moment, a `@perf` check | boss | xhigh | medium |
| 11 | **Launch**: `from` and `until` set, after a pass with the test switch on the live site | light | medium | two numbers |
| later | The dice mode; keeping the dungeon loaded under a match, if a phone's memory allows | | | |

The brief suggested the entrance fourth. I put it seventh because it is the only part players can see before launch, and it
is safest to open the door once what is behind it works; its art can be drawn any time.

## The calls, with my recommendation

1. **The entrance is a walk-up card on the gate**, and you never walk through it (the guard test stays). Recommended.
2. **The name stays "Holiday Dungeon".**
3. **The dungeon is drawn by the town's 3D engine as its own world**, on its own screen, with `world/engine.ts` unchanged.
4. **The path is two tiles wide**, with the snow wall right after Ginger.
5. **Reload and load ahead**, in place of a match over a loaded dungeon. This differs from the director's suggestion; the
   reason is the memory limit the town already works around (finding 2).
6. **The clock is the boss battle's: 10 minutes plus 10 seconds a move**, because the brief says "as in a boss battle" and
   that is `BOSS_CLOCK` today. The dungeon has its own bank and increment in settings, so a flat 10 minutes is one number.
7. **Santa plays at Maia 1800**, one step above the last minion's 1600. The brief gives no number.
8. **A loss or a draw costs nothing**, with Try again on the result screen. There are no lives.
9. **Two boards: two solo battles under one coordinator**; the clock runs while any board waits for you; win both to win; a
   draw or a loss on either ends the round; the God King's charges are shared.
10. **A two-board round restarts after a reload**; a single-board match rejoins.
11. **Minions are roster entries with no powers**, hidden from every list, on a new tested path in the runner.
12. **The thrown piece has no limit beyond "never check" and the usual drop guards.**
13. **The nice pawn's shield covers en passant**, and the layer's lift means the rule never mates you by itself.
14. **The Sleigh Ride's numbers** (60 to 150 centipawns, target 100, cap +250, 48 placements, 8 seconds) are first guesses.
15. **The gate's `from` stays empty until launch**, so every part can merge as it is ready.

## Still open (for the director, or for Eric through the director)

1. **Is there a reward for beating Santa?** The brief names none. Solo results are the device's word, and the tower keeps a
   solo best out of anything that pays, so a prize of value here would need the same care. Until Eric says, each match pays
   only what a solo boss battle already pays.
2. **A flat 10 minutes, or 10 minutes plus 10 seconds a move?** (Call 6.)
3. **The launch date.** The window is 60 days from `from`. Christmas is eight days from this plan, and the build is eleven
   PRs, so the date decides how much of the season the dungeon sees.
4. **Music.** The brief asks for Santa's sound pack and names no music. Without a theme from Eric, the town's music plays in
   the dungeon and the battle's default plays in his match.
5. **Square size on small phones in the two-board match.** About 22 px at 360 x 640. The still in PR 1 is where Eric sees it.
6. **Santa's fourth line** for the missing piece, and the two drafted lines for naughty and nice, go to Eric with their PR.
