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
