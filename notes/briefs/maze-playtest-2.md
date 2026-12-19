# Brief: the token maze, Eric's playtest, part 2 (Dec 19)

Eric, Dec 19, playing /dungeon-tokens on his phone: "Need to be able to tap mini map to see where you've already been otherwise could
get lost, also I think if you have pawn selected keep it selected after you tap, some may wanna exhaust pawns and not keep tapping the
token, another rule, pawns can move 2 spaces if it's in a direction you didn't just move in"

Another helper (session_01JuCWRrzVva2qUbQqfLgdPY, branch `claude/maze-playtest-1`) is changing DungeonTokens.tsx, world.ts and App.tsx
for part 1 (music through fights, filled glowing tiles, your own running figure, the fight's wipe, no flashes). Keep your changes to
DungeonTokens.tsx small and separate, and merge origin/main into your branch once part 1 lands (the director tells you).

## The job (Opus, effort high: a maze rule and a screen)
Branch `claude/maze-playtest-2` from origin/main.
1. **The big map.** Tap the minimap: a full-screen map of the whole maze opens, showing only the tiles you've seen (the same fog as the
   minimap, `run.seen`), where you are, where you've walked (a trail of the tiles you stood on; keep it with the run), beaten minions and
   opened presents. Tap anywhere or a close button (44 px) to shut it. No moves while it's open. Drawn once on open (a canvas), never per
   frame. The minimap keeps its size and place (Eric's rule: nothing shifts). Fits every key size.
2. **The pawn stays picked.** After a pawn move, the pawn token stays picked and its new tiles glow at once, so a player can keep moving
   pawns by tapping tiles. Tap the token again or another token to change. Other pieces work as now (the director's call: Eric asked
   for the pawn).
3. **The pawn's two-step (a rule).** A pawn may move one tile, or two in a straight line, in any of its directions (up the map or
   sideways, never down) **other than the direction of your last move** (any piece's last move; for a diagonal or a knight, count its
   last step's direction). In the direction you just moved: one tile only. At the start of a run (no last move): two allowed every way.
   It can't jump woods, a snowbank, a fence or a minion; the minions' sight and the stop rule apply to the walk as now; ice works as now.
   Keep the last direction with the run (save format: add a field with a safe default, old saves load). `rules.ts` pure; unit tests for
   each case. Update the in-maze line or help text that explains the pawn, in plain words per docs/rules/writing.md.

## Rules
Targeted lane (rules, a screen). `node scripts/impact.mjs` first and `--diff` before pushing. Typecheck, the dungeon-tokens unit tests,
e2e/dungeon-tokens.spec.ts (one focused check each for 1-3 in existing specs), the maze @perf. Stills: the big map open, the pawn's
two-step glowing, the pawn staying picked, on phone and computer, plus the key-sizes sheet with the big map open, on branch
`claude/maze-playtest-2-stills` (no images under docs/ on the PR branch). Decision note `docs/decisions/2026-12-19-maze-playtest-2.md`
(about five lines, Eric's words); area page docs/areas/dungeon-tokens.md. American English. Push at each real step; don't open a PR;
report to the director (session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message: what changed, the stills' branch, a PR body (checks
changed old -> new). Commit messages end only with the `Claude-Session:` line. Never force-push. Never print env vars or read auth
files. Aim for about 90 minutes.

## Added (Eric, Dec 19, 02:30Z): the roll
"after each move. You are randomly given only one special piece to choose from, pawns remain highlited, you can only use a token from the
highlitrd piece or a pawn and then hope the next rotation is better, the math is random from the other pieces, not based on how many you
have total, this will make it more fun I think"
4. **One special piece a turn.** After every move (and at a run's start), one of the other pieces is rolled at random with equal odds,
   whatever tokens you hold: knight, bishop, rook, queen or king (the director's call: the king is in the roll and stays free when it
   comes up). Only the pawn and the rolled piece are lit and usable; the rest show greyed in place (nothing hidden, nothing shifts). A
   rolled piece with no tokens shows greyed too, so that turn it's pawns only. A minion's fight is not a move: the roll stays. The roll is
   kept with the run (a reload or leaving can't reroll it) and drawn from a seeded random so the sim and tests can replay it.
   - A short, plain cue when the roll changes (the token lights up with a small pop; reuse an existing tray animation), and one line
     the first time explaining it.
   - The odds are a setting in `DUNGEON_TOKENS` (equal weights now) so the balance sim can tune them.
   - Stuck: if no lit token can move, say so in the line and roll again for free (the director's call, so a run never dead-ends on luck);
     the balance sim reports how often this happens.
   - Unit tests in rules/state; one focused e2e check (only the pawn and the rolled token are lit; after a move the roll changes from a
     fixed seed).
Allow about 45 more minutes.

## Added (Eric, Dec 19, 02:40Z): piece pickups
"maybe add pieces little rotating 3d pieces like flat with a little 3d of pieces so you might see a little knight rotating on a square,
if you grab it, it adds a knight and makes your next move automatically highlight knight"
5. **A spinning piece on a tile.** A small chess piece (the tray's own piece pictures, pixel style, no new art) stands on a tile,
   turning slowly: a flat sprite squashed by cos(angle) with a thin darker edge when side-on, so it reads as a little 3D piece. Cheap:
   one sprite each in the maze's existing figure batch, nothing per frame on the CPU beyond its angle; the @perf and overdraw guards pass.
   - **Grab it** by walking over it (any step of a move, the director's call; a present still needs the move to end on it): +1 token of
     that piece, a small pop, and the next roll is that piece (it lights up after this move, in place of a random one).
   - Placed in maze.ts with a new letter per piece (or one letter plus a piece field); start with about six, mostly on side paths and
     near dead ends, a mix of knight, bishop, rook and queen. The balance sim (queued) tunes how many and where. Kept with the run once
     grabbed (gone from the map and the minimap).
   - Unit tests (grabbing mid-walk, the forced roll); one focused e2e check (walk over one, its token count goes up and it's lit next).
Allow about 45 more minutes. If world.ts conflicts with claude/maze-playtest-1, keep your world.ts change small and merge main after it lands.
