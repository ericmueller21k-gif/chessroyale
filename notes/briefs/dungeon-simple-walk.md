# Holiday Dungeon: a simple way through it, the new default (Eric, Dec 26, ~20:38Z)

Branch `claude/dungeon-simple-walk`. Read first: `docs/areas/dungeon-tokens.md`, `dungeon-santa.md`, `dungeon-minions.md`,
`snowman-quest.md`, `town-square.md` (walking, the arrow pad), `docs/rules/eric.md`, `.claude/LESSONS.md`, and `notes/briefs/rules-common.md`.

## Eric's words
"it just affects the dungeon ... split like a branch ... right now everything's fine how it is, but we want to have a secondary way how it
functions, which is a lot simpler ... I want this ... to become the default for now ... when you enter the dungeon ... you run through it
like normal. You just click on a square to run to it. Or you can use the arrow keys on your keyboard ... we're going to get rid of the
pieces at the bottom, and we can also reappear like on Chess Town, how we have like the arrows on the actual screen, so you can hold down
to run in a direction ... the way the camera doesn't move in that mode ... we can keep it that way still to make it easier ... getting rid
of the presents as well on the floor, but we can just keep the maze kind of how it is. And then take a look at how the structures are
drawn ... some of the tiles that get blocked ... need to actually look like something is 3D drawn on the tile ... right now they're just
drawn as like a straight line little ice snow block, and it doesn't really make it clear what it's blocking ... do away entirely with
picking a move to then move in that direction right now. And we may come back to that later ... it just feels clunky."

## Build
1. **One switch**, `settings.ts` (e.g. `HOLIDAY_DUNGEON.walk: "run" | "tokens"`), default `"run"`. The token way stays whole and working
   behind it (a test link opens it); its specs keep running against it. Nothing of it is deleted.
2. **Running:** tap a tile to run to it (the town's path finding), the arrow keys and WASD, and Chess Town's on-screen arrows, held to keep
   running. Reuse the town's own parts, never a copy. The camera stays as the maze has it now.
3. **Gone in this way:** the row of pieces, the lit moves, pieces to pick up, every present on the floor (the golden one too), the tour's
   words about them, and any line, counter or map mark for them. Say in the report what the presents used to give, so the director can
   decide whether it should come from somewhere else.
4. **Minions, the pair, the Snowman and his wall, Holly's last stretch, the blizzard, Santa** work as now: in sight you stop, the "!", he
   walks up, the fight. **A loss** (director's call, simpler): no lives and no starting over; you're back on the last tile before he saw
   you and he's still there. Check the server's save and referee code: what it checks of a run (tokens, tiles, lives) must accept this way
   without letting a run skip a minion. If the server's checks change, it's the full lane: say so early.
5. **A run kept in the old way** opens in the new one where it stood, with its beaten minions beaten.

## Mockup FIRST, before the drawing work goes in (Eric sees it)
Everything that blocks a tile stands on that tile as a solid 3D thing (top, front and side, the world engine's light) and fills it enough
that nobody wonders which tile is shut: snowbanks, ice, fences, the woods' edge, the Snowman's wall. A fence is on its tile, never a thin
line between two. Send before and after of the same three spots, phone and whole computer page (deviceScaleFactor 2), in the last commit
of the branch, and message the director. Keep going on 1 to 5 meanwhile.

## Checks
Every key size (`KEY_SIZES`), light and dark; the maze's `@perf` spec before and after (the drawing changes); a unit test that every
minion still stands in the only way; the maze's e2e specs for the old way with the switch, one new focused walk for the new way (tap, keys,
held arrow, a fight lost, a fight won, reload). Decision note of at most 250 words; `docs/areas/dungeon-tokens.md` updated. Push work in
progress at each step. Report by message with `notes/pr-body` text (40 lines at most); the director opens the PR.
