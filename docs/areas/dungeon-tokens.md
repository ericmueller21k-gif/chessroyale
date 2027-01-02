# The token maze (the dungeon's movement; `/dungeon-tokens`, for anyone signed in while the dungeon is open)

**Since Dec 26 you run through it** (Eric: "You just click on a square to run to it"; settings `HOLIDAY_DUNGEON.walk` "run"): see Running below. The rest of
this page's rules on tokens, the roll, presents, pickups and lives are the older way, whole behind "tokens" (`?walk=tokens`, a test switch kept for the tab).
By tokens (Dec 18), you spend piece tokens to move, and a minion who sees you stops your move and you fight it. Why it's built this way:
[2026-12-18-dungeon-tokens.md](../decisions/2026-12-18-dungeon-tokens.md).

## The API (for the dungeon's screen)

One component, `TokenMaze` in `packages/app/src/dungeon-tokens/DungeonTokens.tsx`:

```tsx
<TokenMaze maze={HOLIDAY_MAZE} result={result} onFight={(ask) => …} onLeave={() => …} />
```

- `maze: MazeData` (`rules.ts`): a maze as data, one file each (`maze.ts` `HOLIDAY_MAZE`). Rows of characters, north first, and the
  minions by letter.
- `onMeet?(ask: FightAsk): Promise<string | null>`: the boss has seen you, at his "!", well before his fight. The host may start
  asking its server for his match there. A line back means there will be no fight: once the "!" has had its beat the maze calls
  the meeting off (you're back where the move started, nothing lost) and says the line, before his lines. Null: go on. One call a
  meeting; an answer to a meeting that's over (restarted, left, or its fight begun) is dropped.
- `onFight(ask: FightAsk): void | Promise<void>`: a minion stopped you and walked up beside you (there's no card). `ask.minion` is the minion (`id`, `name`, `maia`, `sheet`, `side`);
  `ask.bossId` the roster boss to fight (the minion's own kind, see below) and `ask.maia` the Maia rating to play at (a side boss is raised to `DUNGEON_TOKENS.sideMaiaMin`);
  `ask.matchChallenges` is left for claude/match-challenges; `ask.theme` the music (see Music); `ask.pair`, for a pair's fight (see The pair
  below), the second minion with its own `bossId` and `maia` (`ask.minion` is then the first of the two). The maze calls it under the bosses'
  default wipe, once the wipe covers the screen, and takes the wipe off when the returned promise settles. So the host keeps the maze
  shown until the battle is set, and resolves once the battle has drawn (App.tsx: `await startSolo(...)`, then `setDungeonTokens(false)`,
  then two frames). Nothing else (home) is ever drawn between them.
- `result: FightResult | null`: the match's result handed back in, `{ won, n, minion }`, with a new `n` for each result and who the
  fight was against (`FightAsk.minion`'s id): it settles only that fight (`isWaiting`, either of a pair). The maze settles it as it mounts or as `n` changes: a win leaves you where the move stopped and the minion is gone; a loss costs an extra life and puts
  you back where the move started, token returned; a loss with none left starts the run over. Solo resting (`PAUSE_SOLO`): the fight is called
  off (App.tsx `onFight`): the same move back, no life lost, the resting line said; a kept fight stays kept. Known limit: that kept fight, resumed after the pause, pays but doesn't beat its minion.
  A fight whose code won't load is called off the same way (Dec 23, `onFight`: `startSolo`'s and `startTwoBoards`' answers); again, the page loads again on the maze.
- `onLeave()`: the Back button. `over`: a ref the maze keeps true while the run is finished (its end card up). `framed`: the maze is the middle of the town's frame; `covered`: a page lies over it, so it draws nothing.

**The frame** (Eric, Dec 22): on a computer (the town's own test, `COMPUTER`) the maze sits in Chess Town's frame (`WorldFrame` in `town/TownPage.tsx`, one frame for both, so the
side menu and the right column stay put between them), and every size in it is its box's (`.dt-root`, `@container dungeon`), not the window's. The menu's pages open over it (one picked in the menu during a fight too, once its result is in the run: `onSettled`); its other ways out ask "Leave the dungeon?", and so do Back and the back gesture on every screen; with the end card up, the run finished, none of them asks. A kept game's card or question is always on top and alone (`keptAskUp`, GameInProgress.tsx): the gesture and Escape are the question's Cancel (`OnTop`, back-steps.ts, as every question and window over the maze or the town), the card waits, and a fight waits (`hold`) while "Leave the dungeon?" or a page is over the maze (the town's own history step, `TOWN_STEP`, kept through the town, the maze and its fights; Leave goes where Back goes). The run is saved. A phone, an upright tablet and a window under 1024 px have the whole screen; a tablet on its side is laid out as a laptop, so it has the frame.
The bar (`.dt-top`) holds Back, the title and Start over, which asks first. The canvas starts under the bar (`.dt-view`): in Chromium a solid bar over a WebGL canvas's top cut as much off its foot. [2026-12-22-dungeon-in-the-frame.md](../decisions/2026-12-22-dungeon-in-the-frame.md)

The run (your tile, tokens, life, beaten minions, opened presents, the tiles seen, the tiles walked, your last move's way, the lit piece and its seed, the pieces picked up, a fight waiting) is kept on the device under
`hunchess.tokenMaze.<maze id>.v1`, so the maze can unmount during the match and pick up where it was. A signed-in player's run is also
saved on the server at checkpoints (see Saving below). Today App.tsx is the host:
`DungeonTokensScreen` at `/dungeon-tokens` (`dungeonAllowed`: signed in while it's open, and where the test switches count), `startSolo("raid", { dungeon: ask })`, and the
result's "Back to the dungeon" (its only button: no Play again, Eric, Dec 19; also Leave) hands `result` back. Back from a fight (a `result` for the fight waiting), the maze
opens under black (`.dt-cover`), which fades off over `DUNGEON_TOKENS.coverOutMs` once the world has drawn its first frame
(`data-drawn="1"` on `.dt-root`) and the server has answered (Saving). A fight waiting as the maze opens with no result for it (the page loaded again) starts again then.
Chess Town's west gate is the second way in (its card's Enter, `docs/areas/dungeon-gate.md`): from there `onLeave` puts you back in the
town where you stood, and by the address it goes home as before. Leaving drops the last `result`, so coming back in can't settle a fight
it wasn't for. The host keeps a result for the tab (`kept-result.ts`, sessionStorage) until the maze settles it, so a page loaded again
under the cover still settles it, once; a fight starting drops it too. A minion's fight resumed from home's card (`solo-kept.ts`)
hands its result back the same way: the kept game names who it's against (`KeptSolo.dungeon`, Dec 22; `e2e/dungeon-save.spec.ts`).
A refereed match (Santa's, the Snowman's) does too after a reload during it (`keepMazeMatch`, Dec 22). Left before move 1, any fight here is a loss, and the
question says so (`GameView.fromMaze`, `match-exit.ts`).
**Forfeited** past 10 moves, from home's card or as another start asks, it costs a life as a loss does (`forfeit.ts`, loaded only for
that): settled on this device's run in the same step as the kept game is dropped, then sent to the account's. A maze on screen gets it as a
result (App.tsx `keptLost`). A game kept as a fight is about to start is answered first, over the maze and before the wipe
(`beforeFight`): this very fight by home's card (it waits, `hold`), another game by the question, whose Cancel gives your move back. Under 10 moves the fight waits and starts again. A pair's kept match has no card on home; another game's question can forfeit it, under the same rule (two-boards.md).

A minion's kind: `MinionDef.sheet` is its kind's roster id (`gingerbread-man`, `little-snowman`, `little-reindeer`,
`abominable-snowman`; `docs/areas/dungeon-minions.md`). The maze decides which kind stands where (Maia 600 to 1000, the snowman 1800).

- **Its art** is that kind's sheet in `world.ts` `MINION_SHEETS`: one small picture a kind, baked from the minion's own drawing
  (`scripts/bake-dungeon-minions.ts`), rows idle, walk and "it saw you", a frame a column, each frame's time beside it
  (`bakedSheet`, `frameAt`). A kind with no sheet there plays the elf's. The Abominable Snowman's is his own since Dec 21 (#1504's
  baked sheet), drawn half again a minion's height (`MinionSheet.tall`). A figure drawn facing east is mirrored when it looks or
  walks west. The "it saw you" row plays once, in the `spotMs` before the minion walks up.
- **Its match** is `state.ts` `bossOf(minion)`: the kind itself when the roster calls it a minion and it has its own attack on a
  king (`hasKingAttack`), and `DUNGEON_TOKENS.standIn` otherwise. The Abominable Snowman fights as himself since Dec 21 (his kit is on
  the roster), in his refereed match when the server gives one ([snowman-quest.md](snowman-quest.md)).

## How it works

- **Running** (`Place.run`): Chess Town's own walker, path finding, keys and on-screen arrows (`town/world.ts`, `arrows.ts`, `WalkPad.tsx`), `DUNGEON_TOKENS.runMs` a tile (`DungeonTokens.tsx` `runOn`, `runTo`, `stepRun`; `rules.ts` `runGoal`, `runWay`). Every run ends on the first tile a minion sees. `placeOf(…, run)` has no presents or pickups. A lost fight costs nothing: the last tile before he saw you, and a new run `id`, so the server's count of Santa's losses starts again (`settle`). Tests: `dungeon-run.test.ts`, `e2e/dungeon-run.spec.ts`; the token way's specs ask for it (`tokenWalk`).
- **What shuts a tile is solid** (`solids.ts`, both ways of moving): snowbanks, fences, the wall of ice and the raised woods are the engine's blocks, made with the world. [2026-12-26-dungeon-simple-walk.md](../decisions/2026-12-26-dungeon-simple-walk.md)
- **The maze** (`maze.ts`): `#` woods, `.` path, `S` start, `G` goal, `b` snowbank, `f` fence, `i` ice, `p` present, `g` the golden
  present, a capital letter a minion. Dead ends hold a present at the mouth, a piece to pick up, or nothing. Presents stand a step or two off the
  way to Santa (Dec 21: four moved from the ends of long pockets). A present that moves is listed in `moved`, old tile to new, so a run that
  opened it finds it opened (state.ts `mended`). The way to the goal passes all four minions and the
  pair, and the golden present sits behind the Abominable Snowman (`A`, a side boss at 1800): a unit test walks the maze to check both.
  Their Maia ratings (Dec 23, all but Jingle's lowered): Jingle and Tinsel 600, Sprout and the pair 750, Holly 1000. The Snowman waits behind his wall of ice (`=`, `MazeData.wall`, Dec 21), at the mouth of a
  dead end north of the corridor past Tinsel (moved there from the west pocket so the camera sees the wall in front of him): while it
  stands it blocks every move and his sight (`Board.wall`, `wallOn`), and next to it he goes wild and its card offers to break it with
  5 boss tokens from your account, picked at random (`byWall`, stage "wall"). The knight to pick up and a present that stood there went to the
  old west pocket. The run follows the account's state
  (`Run.wallDown`; the host's `wall` prop). His side quest, its server and its prize: [snowman-quest.md](snowman-quest.md).
- **The pair** (Eric, Dec 20: "a pair of guys that appear and you play 2"; his Dec 17 design's "two minions at once (two boards)"):
  Cocoa (a little snowman, `K`) and Nutmeg (a little reindeer, `M`) stand side by side at (17, 22) and (18, 22), in the corridor north of
  Sprout and out of Holly's sight, both looking south two tiles down their own column (the corridor is two wide there). Each names the
  other (`MinionDef.pair`; `rules.ts` `groupOf`, `groupName`). Either one seeing you stops your walk; both show the "!" and walk up
  together, each to its own tile beside you (`walkUps`; one already next to you stays put, and no walk-up passes through your tile).
  Their fight is a two-board match ([two-boards.md](two-boards.md)) at its default clock, Cocoa on the top board and Nutmeg on the
  bottom, both at Maia 900 with no powers, each board with its minion's own bar and figure. The line reads "Cocoa and Nutmeg spotted you! ...".
  Winning both boards beats both (`settle`: the fight's group goes into `beaten`), on the map and the minimap too; a lost or drawn board,
  time or leaving is a loss as against one minion (a life, the token back, the pair still there). App.tsx starts it with
  `startTwoBoards` (`again: false`, so its result's one button is "Back to the dungeon"), hands the result back as a minion's, and the
  maze's theme carries through it as through a minion's fight. Resigning it (the gear, or a computer's side menu) counts as a loss too, and a
  reload comes back into it where it stood (`keep`). The balance sim
  counts the pair as one fight whose win chance is both boards' multiplied.
  [2026-12-20-maze-pair.md](../decisions/2026-12-20-maze-pair.md).
- **The last stretch** (Eric, Dec 19: Santa "in a little workshop that sits at the end of the path"; once "the last minion before Santa
  was beat ... it loads in a part of the map that otherwise doesn't normally load yet"; `maze.ts` `last`, `rules.ts` `MazeData.last`).
  The maze's 17 northmost rows: from Holly the path runs straight north, 20 tiles, to the goal at the door of Santa's workshop (`w`
  tiles, `Kind.Building`: one picture, `art.ts` `workshop`, standing where another goal has its big tree). `placeOf(maze, open)`: the
  rules, the tests and the sim use the whole maze; the screen builds the place without those rows (`open` false) until Holly is beaten
  (`lastOpen`), so nothing of the stretch is made or drawn before: no tile, no tree, no workshop, and the two maps are their old size.
  Nothing walks round Holly, so leaving the rows out changes no rule (a unit test walks it). `r` counts from the south, so no tile's
  coordinates change when it opens. The place opens as the maze mounts again after her fight (her won result still to be settled
  counts, `winning`), under the black cover, so the world is built once and no frame pays for it. A run's `seen` and `trail` are sized
  by the whole maze (`Place.full`) whichever place made it, and a run kept before the stretch existed loads with the new rows unseen
  (`state.ts` `sized`). Holly's win gives 25 pawn tokens for the walk (`MinionDef.gives`, given once; an unlimited count stays
  unlimited), and the line says so when it's counted. Where the path used to end, in the north-west, is a dead end with a present at its mouth.
  Santa himself, the blizzard and his fight come in the next steps (`docs/decisions/2026-12-19-dungeon-last-stretch.md`).
- **The blizzard** on the last stretch (Eric, Dec 19: "a blizzard starts ... more snow, more flurry as you go ... until like your pawn
  is basically invisible and you can barely see what's happening"). How hard it blows goes by the row your pawn is on (`rules.ts`
  `stormAt`): 0 up to Holly, then a seventeenth more a row, to 1 on the tile where Santa's sight stops your walk. Three things follow it, each reused and each
  written only when your row changes (`DungeonTokens.tsx` `blow`; a frame only compares the blow with the last one set):
  the engine's own snowfall, made once with the world at the storm's 2,400 flakes, of which the calm's 500 show until it blows
  (`Engine.snowShow`, one uniform; `TokenWorld.storm`); the engine's fog, drawn in round your pawn by the blow's square
  (`setFog`: from 5 to 10 tiles out to -9 to 2.2, so at the end only the tiles next to you show, nothing two tiles off is drawn
  and your pawn stands in mist); and a white veil over the canvas, under everything you tap (`.dt-storm`, its opacity alone:
  `rules.ts` `veilAt`, 0.42 of it by the blow's square and the rest, to 0.85 at the end, by its tenth power, so only the last
  row, where the walk stops, goes near white: on every row before it the veil is under 0.65, so the tiles you can move to, which
  no fog touches, show at 35% or more). Nothing is made, built or
  measured for it while the maze is up, and trees past the nearer fog aren't drawn, so the storm draws less forest, not more. The
  place without its stretch has no blizzard, no veil and the old 500 flakes. Numbers: `DUNGEON_TOKENS.storm`. Santa's arrival ends it.
- **Santa's arrival** (Eric, Dec 19: "all of a sudden like a little exclamation point ... two different kind of streams of snow
  getting sucked in ... into both ... of his hands", then "something sort of like dark ... something about chess ... a dark line after
  that"). Santa (`C` in `maze.ts`) is the maze's boss (`MinionDef.boss`): he stands in front of the workshop's door, at Maia 1600, and
  sees two tiles down the path, so the stop rule ends your walk two tiles from him, where the blizzard is full. He never walks up.
  His arrival plays where he stands (`DungeonTokens.tsx`, the `boss` animation in `sceneAt`): the minions' "!" over him in the
  whiteout, his as an element of the page over the blizzard's veil (`.dt-bang`, `placeBang`, `TokenWorld.bossBangZ`), because a
  "!" drawn in the world sat under the veil's white and was near invisible; then his arms go out and two streams of snow wind into his mittens while the blizzard eases off in sixteen steps, so he
  and the workshop behind him show. He isn't drawn at all before the streams start (`Scene.minions[].show`; `world.ts` draws a minion's
  "!" when it isn't shown, and nothing of him), and at full blow the fog ends nearer than his workshop stands, so the snow clearing is what
  reveals both. The maze's line at the top says "Someone is standing in the snow ahead." until he has shown himself and "Santa
  Claus has been waiting at the end of this path." while he speaks (`MinionDef.notes`, `SANTA_ARRIVAL_NOTES`; drafts for Eric).
  After a pause he says his three lines (stage `intro`, a bubble over his head, each line for
  `lineMs` or until a tap; `dungeon/holiday/santa-lines.ts` `SANTA_ARRIVAL`, drafts for Eric); and his fight starts through `onFight`
  as any minion's does, under the bosses' wipe (`data-boss` "dungeon-boss"), against Santa himself to his own music. The host
  makes that fight the server's refereed match when the server answers with one, and a boss battle on the device otherwise
  ([santa-match.md](santa-match.md), "The token maze starts it"). Beating him
  ends the run where you stand (`land`: done on the goal or with the boss beaten); a loss costs what a minion's does; a match the
  server ends with no result, a fight that never reached its battle (`unmet`) and one the host never made (`say`, its reason)
  all come back as `FightResult.none` and call the meeting off with nothing spent (`callOff`). The end card then says
  where the Claus Crate is (`TokenMazeProps.prize`, asked once; `data-testid` "dt-prize") in room kept for it from the card's
  first frame (`prizeLines`). Neither map
  shows him and his sight isn't marked until he's beaten. The goal tile behind him is the door: nobody reaches it while he stands.
  What it costs: two small baked pictures, loaded once with the stretch (`scripts/bake-dungeon-santa.ts`: `santa-maze.png`, his
  figure's rows idle, draw and speak; `santa-swirl.png`, eight frames of one stream, drawn once a hand as two of the engine's labels,
  the second mirrored). A frame of it is a few sums; no particle system, nothing made. Numbers: `DUNGEON_TOKENS.arrival`.
  Decision: `docs/decisions/2026-12-19-dungeon-santa-arrival.md`.
- **The line and the pop-up.** The line under the title holds the standing words (what to tap, who spotted you, a loss and what it
  cost). One-off news (a present opened, a piece picked up, a minion beaten, a free roll) pops up instead as a card in the middle of the
  screen (`.dt-pop`, `data-testid` "dt-pop"), for `DUNGEON_TOKENS.popMs`, then fades; it never takes a tap, and the line meanwhile shows
  its standing words. [2026-12-20-maze-popup.md](../decisions/2026-12-20-maze-popup.md).
- **Tokens.** The tray (bottom left) holds a round token per piece (44 px or more on a phone) with its count, unlimited (∞) for now, and your
  two extra lives (`DUNGEON_TOKENS.lives`; a heart each, one above the other, greyed as it's used; a run kept from before Dec 21 keeps the lives it had). Tap
  a token: the tiles it can reach light up, each a filled translucent gold square with a pale edge (world.ts `GLOW`; Eric, Dec 19: "they
  need to look like they occupy the square"). Tap one: your figure walks there and the token is used. Tap the token again, or anywhere else, to
  put it back. A token with no count or no tile shows greyed. The king is always free. The pawn's token stays picked after its move
  (Eric, Dec 19), its new tiles glowing at once, while it has a tile to go to; a move a minion stops puts it back. Other tokens go back
  after their move.
- **The roll** (Eric, Dec 19: "You are randomly given only one special piece to choose from, pawns remain highlited"; `state.ts`
  `rollAfter`): after every move, and at a run's start, one of knight, bishop, rook, queen or king is lit (`Run.roll`), drawn by
  `DUNGEON_TOKENS.roll`'s weights (equal now) from `Run.seed` (mulberry32), whatever tokens you hold, or the piece you just picked up.
  Only the pawn and the lit piece can be used (`usable`); the others show greyed in place, and the lit one has a white ring and pops as
  it's lit. A won fight's move counts as a move; a lost one doesn't. If neither can move, it's rolled again for free (the line says so),
  at most `rerollsMax` times, then the king. With `stuck: "held"` (off for now; it goes on with the limited start), a piece you hold a token for
  that can move is lit instead, else the king, so an empty pawn count no longer means free king moves. The line explains the roll until
  your first move on the device (`hunchess.tokenMaze.rollTold`).
- **Pieces to pick up** (Eric, Dec 19; `maze.ts` `n` `x` `r` `q`, `Place.pickups`): a little piece on a tile, turning slowly (`world.ts`:
  the tray's own pictures on one small page, a figure squashed by its cosine, a darker copy edge-on). Walked over at any step of a move
  (`state.ts` `grab`): +1 token, and the next roll is that piece. Picked-up pieces are kept with the run (`Run.grabbed`) and leave the
  world, the minimap and the big map.
- **The moves** (`rules.ts`, pure). `reachable(piece, from, place, board, last)`: a pawn one tile any of the four ways (back too since Dec 20: Eric, never back "can lock you out of moving"),
  or two in a straight line any of those ways but `last` (Eric, Dec 19: "pawns can move 2 spaces if it's in a direction you didn't just
  move in"), both tiles open, so it jumps nothing; `last` is `Run.last`, the way your last move's last step went (`lastDirOf`: a diagonal's
  or a knight's last step), set as a move lands or its fight is won, unchanged by a lost fight or a candy-cane trap; null at a run's start, two every way. A king
  one tile any way; a knight to the end of an L it can walk; a rook, bishop or queen slides until woods, a snowbank, a fence or a minion.
  `walkOf` is the walk, four ways only: a diagonal is a staircase (up first, across first where up is blocked), a knight its L (the long
  side first). A slider that stops on ice slides on until something stops it.
- **Music** (Eric, Dec 19). The dungeon's walking music (the maze's `music`, `themes.json` `dungeon-holiday`, one loop, by the music
  helper) plays while the maze is up through `music.ts` `roomMusic`, as a room's theme does, and fades out as you leave. A fight's ask
  names its theme (`FightAsk.theme`, state.ts `themeOf`: the minion's own `theme`, else the maze's). Eric: "keep the music running for the
  dungeon except for vs Santa ofc". Going to fight, the maze holds its theme (`roomMusicHold`); a battle naming it carries it on, no
  restart, through its result (App.tsx `musicBattle`'s `dungeon`), and hands it back to the maze as it shows again. A theme nobody takes
  within `MUSIC.carryWaitMs` fades out as a room left does. Santa names `santa`, so his fight plays his theme and the maze's starts
  again from its top after.
- **The stop rule.** `stopOf` ends the walk on the first walked tile a minion not yet beaten sees, for every piece. The minion shows a
  "!", walks up beside you, and its fight starts (Eric, Dec 19: "no popup with an ok, they spot you and run up then the match loads"):
  the bosses' default transition (town/shops/intro.ts `startWipe`, the flash and the black bands; `data-boss="dungeon-minion"`, no sound
  cue) covers the screen and the match loads under it. The line says who spotted you and what a loss costs.
- **A move's steps** (`state.ts`, shared by the screen and the balance sim): `startMove` spends the token and works out the walk up to a
  minion's sight, `endWalk` picks up the pieces walked over and either leaves a fight waiting or stands you on the last tile, and `land`
  opens the present there and lights the next piece. With `outOfTokens: "over"`, `land` starts the run over when no token is left (`broke`),
  and the line says so.
- **Presents** (`state.ts` `openPresent`) open when a move ends on them: tokens of a piece, or coal, a lost token, or a candy-cane trap
  (back two tiles along the way you came), by the weights in settings. The golden present's card says where its prize is for the account
  (`wall.present`): a boss crate of every boss, granted by the server on a refereed win against the Snowman ([snowman-quest.md](snowman-quest.md)).
- **The camera** is on your pawn every frame, looking north down the path, with the maze's own numbers (`DUNGEON_TOKENS.cam`: a phone's
  and a computer's, blended by the box's shape as the town's are; Eric, Dec 18: "I don't think it should be kind of the same as the
  desktop"). It moves with every step of a walk, tile by tile at the walk's own pace, so your pawn never leaves its spot: in the middle
  across and `DUNGEON_TOKENS.youAt` (0.72) of the way down, in every box (`world.ts` `viewOf`, set as the box changes; Eric, Dec 19:
  "you're always like centered ... even when you move one tile, the screen moves one tile"). It never eases toward a token's lit tiles:
  a lit tile off the screen is seen by moving (the director, Dec 19). A phone shows about four tiles to each side, the far rows of a
  slide about 22 px apart; a computer sees wider. Fog ends the view (`fogNear` to `fogFar` tiles), the woods fading into a misty sky.
  There's no zoom. A tap within 26 px of a glowing tile's middle takes it (`TAP_SLACK`). The minion's walk-up, Santa's arrival and the
  blizzard don't move the camera: you stand still through them, so it holds still.
  The focus is the scene's own (`Scene.cam`), written from you each frame: no ref beside it. Until Dec 19 a ref replaced on a fight's
  result or Start over left the scene drawing the old object, and the camera stayed where the fight began (Eric: "after playing the
  minion, it broke the camera").
- **The big map** (`BigMap.tsx`, Eric, Dec 19: "tap mini map to see where you've already been"): the minimap is a button; a tap opens
  the maze over the maze's box with the same fog: you, your trail (`Run.trail`, every tile walked, one character a tile
  as `seen`), the minions (beaten grey), the presents (opened an outline) and a key. It's cropped, never scrolled (the director, Dec 19):
  the tiles you've seen and where you stand with a tile of margin (`seenBox`), fitted to the map's box, which keeps its size and place. A tap anywhere or Close (44 px) shuts it; nothing
  under it takes a tap. One canvas, drawn as it opens and again only if the run or its box's size changes. Escape closes it (and "Start over?"). On a computer the right column's map button opens it too, greyed while a page covers the maze.
  The maze under it isn't drawn meanwhile (Dec 22), but for a walk or a meeting under way, a turned phone or the app brought back; its
  story (`sceneAt`) goes on either way.
- **The minimap** (`minimap.ts`): one canvas pixel a tile, scaled up with `image-rendering: pixelated`, in a window 9 tiles across
  framed on you, stopping at the maze's edges (a card over it, in a box under 604 px wide, is as wide as the map's edge, so it covers the map whole; under 360 px the bar's buttons and the tray's gaps and heart are a little smaller, so they fit, Dec 21) (the canvas moved by a CSS transform after a move). Seen paths are light on dark woods, you a bright cyan dot. Tiles
  within 1 of every tile you walk are revealed (`DUNGEON_TOKENS.reveal`; 4 until Dec 19, which showed side paths never reached). It paints only after a move, and only the tiles that changed; never in the frame loop.
- **Drawing** (`world.ts`): the town's 3D engine (`world/engine.ts`; Dec 18: it drops a sprite past the fog and draws a `solid` one with no alpha test) with the maze as a world (the forest's shaded floor,
  path, ice, goal; snowbanks and fences as sprites), presents as figures so an opened one goes, glowing tiles and sight lines as ground
  marks. The minions are the town's sizes. Nothing is made a frame.
- **Your figure** (Eric, Dec 19: "the pawn should run the same way they do in the town or if you have a rider etc, that stays the same"):
  the town's own (`town/you-figure.ts` `yourFigure`, the code the town dresses you with, as big as the town makes you and shrunk as there, Dec 22): your dressed pawn, or your ride, at the town's
  size (`youSquares`) with its two shadows. On foot it hops a tile's hobble (`youHop`) and an item that plays in the town plays; on a ride,
  its idle standing and one cycle of its move a tile, lifted by its hop, seen from the side you last walked (the side mirrored going west,
  its back going north, its front going south). A guest, or nothing worn, gets the plain pawn. The plain pawn stands in while it's made,
  and its pictures go up to the GPU a few a frame. The maze keeps its own pace (`stepMs` 170; the town's is 90).
  `?ride=<ride id>` (the town's test switch) puts you on a ride here too.
- **The forest** (Eric, Dec 18: "bigger trees ... as tall as the eye can see ... it needs to look more like a forest"): a tree on every
  woods tile within `DUNGEON_TOKENS.woods` (2) of a path, tall pixel spruces 6 to 8 tiles high (`art.ts` `spruce`), staggered rows
  fading into the fog. A tree's height goes by how near a path is ahead of it in its column (`treeOf`; the camera always looks north):
  right in front of a path a snow drift (or a candy cane), then a small pine, a low spruce and a middling one, so none hides a tile, a
  minion or your pawn. The camera leaves out what stands more than 2.4 tiles behind its focus (`CUT_BACK`). And none covers the path
  near you (Eric, Dec 19, at the bend onto the ice: "I can barely see where I'm going now"): as the world is made, from every tile you
  can stand on, with the camera on it (a phone's, a computer's and one between), a tree that covers a path tile within 3 of you
  (`CLEAR_NEAR`, `covers`) is made a size lower until it covers none (`clearNear`: tall, middling, low, small pine, drift). Those stand
  beside a corridor or at a room's corner, where you look past them: 18 of the 287 tall spruces. About 7 ms, once. Drifts and candy
  canes stay. [2026-12-19-maze-camera.md](../decisions/2026-12-19-maze-camera.md). The sprites go to the engine nearest first.
- **What the forest costs** (Dec 18, [2026-12-18-maze-fill.md](../decisions/2026-12-18-maze-fill.md)): the five tree pictures are on one
  page; a tree is drawn as pieces of its picture (`art.ts` `piecesOf`, `world.ts` `drawnOf`): bands down the crown, each a solid middle
  (no alpha test, so the GPU skips it where it's hidden) and two thin alpha-tested sides. A tree past the fog's end isn't drawn at all
  (the engine). What the GPU pays is pixels, layer on layer: `__dungeonFill()` gives the forest's overdraw (screens of quads drawn,
  `tested` and `solid`), and the e2e holds it at each view. About 29,000 triangles and 9 draw calls a frame.

## Saving

- **The device first.** Every change to the run is written on the device at once, with a record beside it (`…<maze id>.save.v1`,
  `server-save.ts` `Kept`: whose run it is, its stamp, the server's copies it grew from), and the maze paints from it as you come in
  when it's yours (`yours`). Another account's run, a guest's, or one with no record is never shown or sent: the maze starts a new one.
  The host opens the maze only once the account is known. Delete account forgets every `hunchess.` key, these among them.
- **The server at checkpoints** (`packages/server/src/dungeon.ts`, table `dungeon_runs`, one row an account and maze): a fight's result
  (a minion's or a pair's, the Abominable Snowman's or Santa's, settled the same way), a present opened, a piece picked up or the goal reached, Start over (yours, or the run's own when the tokens run out), and leaving (the screen closing, the page hidden, or `pagehide`, sent with `keepalive`). Never on a move
  or from the frame loop. One request at a time, the latest run winning (`Checkpoints`), leaving too: it goes at once, or right after the answer
  of one on its way. A checkpoint is given up after `DUNGEON_TOKENS.saveSendMs`, so one whose answer never comes holds nothing back;
  leaving has no limit, unless the page was only hidden or may be shown again (Back: `persisted`). A failure is silent. POSTs have their own rate limit (`CAPACITY.rateLimits.dungeonSaves`).
- **Only a run you changed here is sent** (`stamped`), and only when the server doesn't hold it as it is already. A maze opened and
  closed without a move sends nothing.
- **A save goes in only over the copy it grew from** (#1522's review, Dec 21). `POST /api/dungeon/run {dungeon, run, savedAt, base}`:
  `base` names the server's copies this run grew from (the one agreed on, and up to `DUNGEON_TOKENS.saveSentKept` sends since with no
  answer: a whole run played offline), and the server saves only when it holds one of them, or nothing.
- **Two tabs, or a leave still waiting as you come back in, write one record.** Between them the visit played last wins, and an older run
  waiting is skipped once a later one went up. But once one of them takes another device's copy (`Kept.took`), a visit from before it is
  neither sent nor written on the device (`changed` answers false), and its line reads "Your run was saved on another device. …". A move of its
  that a minion stops starts no fight: you're back where it started.
- **As you come in,** `GET /api/dungeon/run?dungeon=<id>` is asked once, and the tokens stay greyed
  until it answers (`DUNGEON_TOKENS.saveWaitMs` at most), Start over and a fight's restart too, and a fight's result under the cover.
  `weigh` keeps this device's run when the server's copy is one it grew from or its own, or older than the one agreed on (an answer that
  crossed a save's), and takes any other ("We picked up your saved run.", a result waiting dropped). An answer after the wait, once you've played, can't be: nothing goes up, and for the rest of the visit
  the line says "Your run was saved on another device. Leave and come back in to pick it up." A tab that opened with no run of yours, answered
  with a copy of what another tab here has played, takes this device's run instead (`joined`), and that tab's waiting fight stays. No answer, nothing goes up. Above a copy from a fast clock a stamp
  steps up at random (under a second); a save refused for a stamp the server holds from elsewhere is stamped again.
- **No fight on the server.** A run waiting on a fight is sent as it stood before that move (`forServer`): you're back where the move
  started, its token returned. The server stores `fight: null` whatever is sent, and checks every field generically (it doesn't know the
  map), dropping fields it doesn't know. So a field added to `Run` must be added to the server's check too, or it's lost on the way
  (the maze's second playtest's six fields and the wall's `wallDown` are there, each optional; a unit test sends a whole run through the
  check and fails on a field that doesn't come back). Runs are sized by the whole maze (`Place.full`, its last stretch included); a copy
  kept before the stretch loads with those rows unseen (state.ts `sized`), and a taken copy that opens it builds the world again on a new canvas
  (a disposed world gives its WebGL context up for good), under the cover.
- **The wall of ice** in a run (`wallDown`) is only a copy: the account's ledger op is the wall (snowman-quest.ts). The run follows the
  host's word wherever it's loaded, the server's copy too (`wallAs`), and following it isn't play (`follow`: no stamp, nothing sent,
  and only the wall written on the device, over a run of yours, `followed`). The run's stamp stays, so one stamp can go up twice
  with the wall standing and down: the server leaves the wall out as it compares (`saveDungeonRun`), says `saved` to both and keeps the copy that landed first.
  Loading (`mended`) can change a run under its stamp too: after an app update that adds a field's default or moves a present, and, with counted tokens
  (`DUNGEON_TOKENS.start`), when it rolls a stuck run again. A second send is then refused, and that visit's play is lost. So whoever adds a `Run` field with a
  default, moves a present or turns counted tokens on stamps the changed run anew.
  Breaking it isn't a checkpoint; the Snowman's fight it starts is, like any fight.
- **Only the mazes in `DUNGEON_TOKENS.saved`** have runs kept: a save or a read for any other id is a 400, so an account holds one row a
  maze and no more. A new maze adds its id there (a unit test checks every maze's id is in the list).
- **Guests** where sign-in is set up keep the run on the device only: the sender asks and sends nothing (`canSync`), the app's guest guard
  answers any such request unsent, and the server's guest gate refuses the route. Where sign-in isn't set up (local, e2e), a guest's
  account saves as the tower's does.
- **Progress only.** A run is the device's word, so nothing pays, ranks or unlocks on a run alone. Santa's crate asks for one beside his
  refereed win (Dec 21; [santa-match.md](santa-match.md), "The crate needs a run that got to him"): a minion added on his way, or a new way
  round one, changes core's `SANTA_MATCH.way`. "Download my data" lists it
  (`dungeon`) and Delete account removes it (`account-data.ts`).

## Settings

`DUNGEON_TOKENS` in `packages/core/src/settings.ts`: starting tokens (null is unlimited, every piece's default for now; the limited
counts are the commented line beside it, the balance sim's 22/6/6/7/3, switched on together with `stuck: "held"` and
`outOfTokens: "over"` once the maze pays the match challenges' rewards), lives, the presents' weights, the side boss's
lowest Maia, the walk's and the minion's timings, the blizzard (`storm`), Santa's arrival (`arrival`), the stand-in boss, the camera (a phone's and a computer's), the fog, how deep the forest goes and the minimap's reveal. Each
minion's Maia and sight are in the maze.

## Balance

`npm run sim:dungeon` (`packages/sim/src/dungeon/`, about 2 minutes on 4 cores) writes `reports/dungeon-balance.md`: the best line (an exact
search with the roll as chance: about 21 tokens to Santa), what the fights alone allow (worked out exactly, model.ts `fightCap`), then 1,000
runs per bot (careful, typical, careless) and rating at the switch-on settings, with today's live settings beside them, the pair measured and a
small sweep over the start, through the game's own `startMove`, `endWalk`, `land`, `settle` and `rollAfter`. A run reaches Santa when his sight
stops its walk; beating him is reported on its own. The bots know what the screen shows round every tile they walk (run.ts `viewBox`: 5 tiles
ahead, 4 to each side, 2 behind), besides the minimap's one tile, and the wall of ice blocks their paths, so they skip the Snowman's side path
(breaking the wall spends boss tokens, which the sim doesn't model). Only a fight's result (Elo against the minion's Maia) and the match
challenges (estimated by kind) are modeled. What it found: [2026-12-19-maze-balance.md](../decisions/2026-12-19-maze-balance.md) and, on
Dec 21's maze, [2026-12-21-maze-balance-rerun.md](../decisions/2026-12-21-maze-balance-rerun.md): the fights capped a 1200 player at 50%; with
two extra lives (Dec 21) they cap it at 70% ([2026-12-21-dungeon-easier.md](../decisions/2026-12-21-dungeon-easier.md)).

## Tests

- `packages/sim/test/dungeon.test.ts`: the best line's search on a corridor worked by hand (1.376 tokens), the Holiday maze's minions in
  order, and the sim's runs going through the real rules (an empty tray, presents by the swept odds, a seed replays). Since Dec 21 it walks
  every bot on today's real maze from the start to Santa (every fight won, under 100 moves, 250 for the careless one), so a map change that
  breaks the sim fails here; the wall of ice keeps them from the Snowman while it stands; Santa's sight counts as reaching him; and the
  fights' exact cap matches a hand count and the runs.
- `packages/app/test/dungeon-tokens.test.ts`, the pair: side by side between Sprout and Holly at Maia 750, every way to the goal through
  their sight (with none of Holly's or Sprout's), either one stopping a walk, a win beating both and a loss neither, and their walk-up
  (each to its own tile beside you, never through you). The "no way around a minion" check blocks a pair's two tiles and sights together.
- `e2e/dungeon-tokens.spec.ts`, the pair: Cocoa stops the rook, the line names both, the minions' wipe opens a two-board match, each
  board with its minion's bar, and resigning it shows only "Back to the dungeon", which puts you back where the move started with the
  extra life spent.
- `packages/app/test/dungeon-tokens.test.ts`: a move's steps (`startMove`, `endWalk`, `land`; with `outOfTokens: "over"` an empty tray
  starts over), `stuck: "held"`, every piece's tiles, the pawn's two-step (every way at the start, one tile the way you
  last moved, never over woods, a fence or a minion, the stop rule and ice on the walk), a move's way, the trail and the last way kept
  with the run (a won fight sets it, a lost one doesn't; an old save loads), the roll (a seed replays it, equal odds, only the pawn and the
  lit piece usable, the free reroll and its cap), pieces picked up (mid-walk, once, +1, the next roll lit), the four-way walk (staircase, L, ice), the stop rule for every piece,
  the Holiday maze (the goal reachable; no way around a minion; the golden present behind the snowman), tokens (unlimited by default;
  switched on, they count down), lives, presents.
- `packages/app/test/dungeon-save.test.ts`: which copy is taken as you come in (`weigh`), the run sent without its fight, every field of a run
  coming back from the server's check as it was sent (a copy kept before the newer fields or the last stretch still loads), the checkpoints'
  sender (nothing before it's opened, one at a time, the latest winning, leaving at once, a stalled checkpoint given up, a hidden page's leave too), a kept result only for its own fight, the record (whose run, stamps rising across loads,
  kept in memory with no storage), and two devices against the server's own check (#1522's review: S1 and S2; #1599's: an old visit's leave, two tabs, an answer out of date, a run played offline), and
  2,720 random orders over a bad network with offline spells, fights waiting and the wall of ice changing, on one or two devices with one or two tabs: no save may replace another
  device's play, no tab may write an older copy over newer play here or drop another tab's waiting fight, your own is kept, and the tab you're in never goes silent (more by hand: `DUNGEON_ORDERS=<first seed>:<how many>`). `e2e/dungeon-save.spec.ts`:
  up as you leave (a move sends nothing, an unchanged run isn't sent again), picked up on a device with none, a guest's never sent, a copy
  that opens the last stretch built again on a new canvas, the tokens waiting for the server, a fight's result settled once after a reload
  under the cover (never another fight's), and another account's run never shown.
- `packages/server/test/dungeon.test.ts`: every field's check (the newer ones optional), unknown fields dropped, the size cap, a save only over the copy it grew from,
  `savedAt` kept as sent, each account and maze its own, guests refused (the gate and the route), the saves' rate limit, the download and Delete account. `account-data.test.ts` pins the table.
- `e2e/dungeon-tokens.spec.ts` (phone and computer): the roll from `?seed=6` (the rook lit, then the knight after a move; only the pawn
  and the lit piece enabled), then the walk with `?allpieces`: every token 44 px or more and the tray on screen, the queen's tiles up the
  corridor all on screen above the tray and at least 10 px apart, tokens glow, a tap walks you
  (the token stays ∞), the minimap paints once a move,
  the pawn's two-step (two from the start; one east after the rook moved east), the little knight at (14, 7) picked up (lit next), the
  pawn staying picked through two moves, the big
  map (on screen, Close 44 px, drawn once, a tap closes it and picks nothing, the minimap unmoved, the trail's count),
  Jingle stops the queen on his line's first tile, and a resigned fight costs an extra life and puts you back. Your pawn is drawn at the same spot on the screen before the fight, back from it, after a step and after Start over
  (Dec 19: on main it was 118 px off on the way back). Since Dec 19 it also
  checks that a lit tile's middle and a point near its corner both turn gold, that your plain pawn hops mid-step at the town's size, that
  the maze's theme is carried through Jingle's fight and back with no restart (the music log), and, on `?ride=riding-chirp`, that the
  ride's move frames cycle as you walk up the path, seen from behind (with `?allpieces`, so the rook can be used). Jingle's fight starts with no card under the wipe, and every frame
  into the fight and back into the maze is sampled (`watchFrames`, `noFlash`): each must show the drawn maze, the battle's board, its
  result or the cover over them, never home or an empty page. With the old order (the maze closed before the battle was set) it fails
  on home frames.
- `e2e/dungeon-tokens.spec.ts`, "the dungeon keeps the game's frame on a computer…": the columns' places, the bar's buttons, Start over's question and a page over the maze.
- `e2e/dungeon-tokens.spec.ts` also holds the forest's overdraw at the start, the queen picked and the first room: under 2.8 screens,
  under 1.25 of it alpha-tested (main before Dec 18's fill work: 5.6, all alpha-tested).
- `e2e/perf.spec.ts`, "the token maze on a slow phone…" (`@perf`): our part of a frame on a 4x slowed phone, the minimap on; and the GPU's
  part: the frame rate at 2x pixels against the same maze with no trees (`?notrees`), over 0.4 (main: 0.23; since: 0.55).
- `packages/app/test/music.test.ts`, "the token maze": the room's theme held, carried by a battle that names it, handed back and taken up
  with no restart; a fight with its own theme takes over; a theme nobody takes fades out after `carryWaitMs`.
- `packages/app/test/dungeon-santa-arrival.test.ts`: Santa in the maze (the one boss, in front of the door; his sight stops a walk two
  tiles off, 17 past Holly, where the blizzard is full; nothing walks round him), his fight's result (a win ends the run, a loss costs
  a life), his two baked pictures against the sprite and the bake, his hands on his mittens, how the world and the screen draw him
  (made once; a frame makes nothing), the arrival's timing and his three lines.
- `e2e/dungeon-santa-arrival.spec.ts` (phone and computer): the walk stops at (17, 42) with every flake showing, the "!" (over the veil at full strength, over his tile, in every frame of it), his arms out
  and the streams, the blizzard down as he speaks, his three lines in a bubble on screen (a tap and the clock both move on; the
  arrival is watched once a frame from inside the page, and tapped there, since the checks' machine draws the blizzard slowly), the
  boss's wipe into the match against Santa in the lobby the server made for it, and a resigned fight putting you back with the
  extra life spent.
- `packages/app/test/dungeon-santa-fight.test.ts`: his fight from the maze (see [santa-match.md](santa-match.md), "Tests").
- Stills of the stretch, the blizzard and the arrival as a player sees them: `node scripts/stills-dungeon-arrival.mjs` against a
  local build (it needs a browser; eight whole screens on a phone, and a computer with `sizes=phone,computer`).
- `packages/app/test/dungeon-minion-sheets.test.ts`: each baked sheet is its minion's drawing today (a changed sprite fails until
  the bake is run again), every kind in the maze but the side boss has its own sheet, the frame clock, and which boss each minion fights.
- `packages/app/test/dungeon-camera.test.ts`: your pawn at the same spot in every key size, and from every tile you can stand on, in
  every key size, before and after the last stretch opens, no tree covers a path tile within 3 of you (main's forest: 52 on a phone).
- Hooks: `__dungeonTokens()` (with `cam`, the camera's focus, `trail`, the tiles walked, and `last`), the big map's
  canvas `data-draws`, `__dungeonTile(c, r)`, `__dungeonMap()` (paints,
  tiles), `__dungeonFrames()`, `__dungeonFill()` (the forest's overdraw, the draw calls and triangles). `?notrees`: the maze with no
  forest; `?seed=<n>`: a new run's rolls from seed n; `?allpieces`: every piece usable whatever the roll (test switches).

## Lessons

- A screen that hands over to another through async work (the maze into a battle, Dec 19) must stay until the next is set, or the app
  draws whatever is under it for a moment (Eric saw home). Cover the change and check every frame through it, both ways.

- The frame loop's camera is the scene's own, written each frame: a ref given a new object (`cam.current = {...}`) on a fight's result
  left the scene drawing the old one (Dec 19). Test where the pawn is drawn, not the camera's state.
- A frame's time (`requestAnimationFrame`'s) can come a hair before a tap's `performance.now()`: an animation's progress is clamped at 0.
- With the camera locked close, a phone shows about four tiles to each side: a room's far tiles glow off screen, and a slide across a
  whole room takes two moves on a phone. Easing the camera toward the lit tiles (Dec 18) put Eric's pawn half under the tray and let
  the trees in front of the eased focus stand over the path (Dec 19): the camera stays on you.
- A tall tree near the camera covers a wide part of the screen: one two rows behind you, beside a corridor, stood over the room ahead.
  Where a tree may cover the path is a question of the camera's angle, so it's answered from the camera (`clearNear`), not by rules
  about the tree's own column alone.
- A low camera squeezes the far rows (Dec 18: 10 px apart at h 3.6 against 22 at h 7 with a longer lens): check a slide's far rows
  stay a thumb apart when the camera changes (`e2e/dungeon-tokens.spec.ts`, the queen's tiles).
- Tall trees cost a phone's GPU by how much screen they cover, layer on layer (each is alpha-tested, so the depth test can't skip the
  ones behind). Measured in the container's software GPU on Dec 18: main's maze 17 fps, the forest at 10 rows deep 5, at 4 rows 6.4
  (no trees: 22). Keep the woods shallow; `woods` is the knob.
- The CPU's frame time never saw that (Dec 18): the @perf test passed while the GPU ran at 7 fps. A drawing change is checked by what
  the GPU draws (`__dungeonFill`) and by the frame rate at 2x pixels against a bare maze, not by our part of a frame alone. Most of
  the cost was trees past the fog, rasterized only to be discarded; the engine now drops them whole.
