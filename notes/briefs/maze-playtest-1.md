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
