# Brief: the token maze, Eric's first playtest (Dec 19)

Eric played /dungeon-tokens on his iPhone (Dec 19, screenshots: a minion's fight showed Ginger, the gingerbread boss; the rook's
glowing tiles were thin gold outlines). His words:
- "The minion is still ginger? Is that a placeholder?" (Answered: yes. Duet's PR #1538, claude/dungeon-maze-minions, puts the minions
  in as themselves; it merges first. Not your job, but build on it.)
- "when you get into minion matches keep the music running for the dungeon except for vs Santa ofc."
- "the blocks on the board are not clear they need to look like they occupy the square"
- "the pawn should run the same way they do in the town or if you have a rider etc, that stays the same"

## The job (Opus, effort high: animation, music, drawing)
Branch `claude/maze-playtest-1` from origin/main, then merge in `origin/claude/dungeon-maze-minions` (#1538) and
`origin/claude/dungeon-music` (#1548, the dungeon's walking music `dungeon-holiday` played by `roomMusic` in DungeonTokens.tsx). Both
merge to main before your PR; merge main again before you report.

1. **Music through minion fights.** A minion's fight (App.tsx `startSolo(..., { dungeon })`) keeps the dungeon's theme playing with no
   restart or gap: into the battle, through it, and back into the maze. Santa's fight (when Santa lands; his theme key `santa`, Duet's
   #1547) plays his own. Use what music.ts already has (`MusicBattle.theme`, the room-to-splash carry) before writing new player code.
   Keep it data-driven: e.g. a fight ask names its theme, the maze's minions name `dungeon-holiday`, Santa names `santa`.
2. **Glowing tiles that fill their square.** A reachable tile must read as a whole square lit up (a filled, translucent gold square with
   a clear edge), seen at a glance on a phone over the path's tan, ice and snow. Keep the 26 px tap reach. Same in every key size.
3. **Your own figure, running as in the town.** In place of the plain chess pawn, the maze shows the player's own town figure: the same
   picture and cosmetics the town draws for you (your equipped look, and a rider/mount if you have one), and the town's own run cycle
   while you move (idle when still). Reuse the town's figure code and sheets (town/rides.ts, ride-cells.ts, engine3d.ts, world/engine.ts
   figures); don't redraw anything. A guest or a player with nothing equipped gets the town's default. Its size against the minions and
   the trees stays as in the town (Eric's rule: a figure keeps its size against the others on every screen).

## Rules
Targeted lane (screens, drawing, music). `node scripts/impact.mjs` first and `--diff` before pushing. Run e2e/dungeon-tokens.spec.ts,
the maze @perf (its new GPU ratio must still pass), typecheck, the dungeon-tokens and music unit tests; add one focused check per point
to existing specs/tests. Frame by frame for the run (`npm run frames:boss` or the maze's own frames) on phone and computer. Stills: before
and after (a minion's fight start with music state logged, the rook picked, your figure mid-run) plus the key-sizes sheet, on branch
`claude/maze-playtest-1-stills` (never images under docs/ on the PR branch). Decision note `docs/decisions/2026-12-19-maze-playtest-1.md`
(about five lines, Eric's words); area page docs/areas/dungeon-tokens.md. American English. Push at each real step; don't open a PR;
report to the director (session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message: what changed, the stills' branch, a PR body (checks
changed old -> new). Commit messages end only with the `Claude-Session:` line. Never force-push. Never print env vars or read auth
files. Aim for about 90 minutes.

## DROPPED (Eric, Dec 19: "Ok don't do directions that's fine"). Kept for the record: turn the view
"need a way to rotate map out an icon next to the others which is a circle with a circle arrow style in it that rotates the screen 90
clockwise and another that rotates 90 counterclockwise"
4. **Two turn buttons in the tray, after the tokens and the heart:** round like the tokens (44 px or more), each a circle holding a
   circular arrow, one turning the view 90 degrees clockwise, one counterclockwise. The camera turns (eased, short) around your figure;
   the minimap turns with it, or marks north, your call. Nothing else moves or resizes (Eric's rule: nothing shifts).
   - The director's call on the rules: turning is a view only. A pawn's forward stays the map's north whatever the view (rules.ts
     unchanged), so turning never opens new pawn moves; the glowing tiles show where it can go. Say "north" where docs say "up the screen".
   - Everything that assumes the camera looks north must hold in all four views: the trees graded low in front of path tiles (`treeOf`
     "ahead"), the trees cut behind the focus, the fog cull, the framing of a picked token's tiles, the tap reach, and the overdraw guard
     (`__dungeonFill` budgets checked in every view; the @perf ratio too). Simplest way that's cheap: e.g. build the four gradings once,
     or grade by view when it turns; measure it.
   - The view is kept with the run (a reload keeps it). One focused e2e check: turn once each way, the tiles still glow on screen and
     a tap still moves you. Stills of all four views on the phone.
Allow about 60 more minutes for this part.

## Added (Eric, Dec 19, 02:05Z): how a minion's fight starts
"Minions should run up to you and then the screen spirals or does a Pokémon battle style pattern like we use for bosses who don't have
unique full screen intros, no popup with an ok, they spot you and run up then the match loads, and make sure when it's black the next
screen you see if the chess board, use that time to load it", I just tested and it glitched and showed the main menu for a sec, I've
said before we need to never have random shit flashing between screens"
5. **No Fight card.** A minion spots you ("!"), runs up beside you, then the same full-screen wipe the bosses without their own intro use
   (find it: the splash/wipe the boss battles start with) covers the screen, and the minion's match loads under the cover. Reuse that
   wipe as is. (The card's text about the extra life can live in the battle's own intro line or the maze's line after; keep it short.)
6. **Nothing flashes between screens** (one of Eric's standing rules: find its guard in docs/rules/eric.md and its test). Eric saw the
   main menu for a moment going from the maze into the fight. Find why (likely App.tsx rendering home between `dungeonTokens` going
   false and the match starting, App.tsx ~2943 and `startSolo`), and fix the cause: the cover stays until the board is drawn, and the
   same on the way back into the maze after the fight. Add a check that catches it (e.g. sample the screen every frame through the
   change and fail if the home screen or an empty page shows), and run it both ways.
Also, for #1538 (its review's one ask): in your frame-by-frame look, include Tinsel or Sprout (the mirrored sheets) walking west and
standing beside you, facing the right way.
Allow about 60 more minutes for 5 and 6. Ship 1-3 and 5-6 together in one PR.
