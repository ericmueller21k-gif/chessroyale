# Brief: Alfil's Mammoth Slam plays nothing in the tower; two bosses swap back and forth (Eric, Dec 10)

Eric, verbatim, testing the preview (claude/fix-tower-menu-dice at 7c9d83b15, PR #1349, not merged yet), Battle Tower floor 3, Alfil and
Big Boy together, on a computer window:
1. "2 things to fix right away, biggest one is elephant ulted and didnt even do the animation why would it ever be different than in a
   normal game with him?"
2. "also hes too far onto the board, the rotation with 2 bosses should keep the back left front right ,notice how in this one hes on the
   left, it should be a back and fourth roation with 2 bosses not llike a circle like wiht 3 if that makes sense"

What his screenshots show (not committed: they carry a private phone notification):
- Shot 1: Alfil to move. Grex-style landing shadows sit on b2, c4 and f4 and White's b2/d2/f2 pawns are gone, so the Slam happened in
  the rules and its shadows drew, but no "MAMMOTH SLAM!" screen, leap, crash, shake or pieces flying up played. Big Boy's Bb4+ is the
  last move shown. Alfil (front) stands left of the board with Big Boy behind him; the group overlaps the a-file.
- Shot 2: Big Boy to move. Big Boy stands front and on the LEFT, Alfil behind him to the right, and the group covers a2/a1 heavily.

Work on branch `claude/fix-tower-menu-dice` (PR #1349's), from its head; new commits on top. Read docs/areas/battle-tower.md and the
boss powers' area page first, and docs/decisions/2026-11-18-several-bosses.md.

1. **The Slam (and any boss's own-screen cast) on a floor of several.** Find why Alfil's Mammoth Slam cast (Alfil.tsx, ALFIL_BEATS;
   PowerMoment / momentsOf / casterOf in BossPowers.tsx; screens/Boss.tsx) plays alone but not on a two-boss floor. Likely suspects:
   the moment is filtered or keyed by the primary boss, the other boss's move on the same turn replaces it, or the cast's art isn't
   loaded/prewarmed for a non-first boss. Fix the cause so every boss's powers play on a floor exactly as in his own fight, then check
   the other bosses' cast screens follow the same path (name any that didn't). One focused e2e check on a two-boss floor (existing tower
   or boss spec) that the Slam's cast plays.
2. **Two bosses: back left, front right, a back-and-forth swap.** TowerBar.tsx SideFigures, the turntable (TT_STEP, the ring). With two
   bosses, the one to move stands front and on the RIGHT (nearer the board), the other back and on the LEFT; on each turn they swap places
   back and forth (no circle). Three or more keep the ring as it is. And they stand less far onto the board: the front boss's body stays
   clear of the board's squares (no more than a lone boss reaches today on that window). Look at it in every key size
   (node scripts/key-sizes.mjs, Eric's rule) with two bosses, both turns; a figure keeps its size against the others.

Lane: boss lane (presentation, powers' wiring). Effort high. Locally: typecheck, the app's unit tests you touch, the specs you change,
and npm run frames:boss for the Slam on a two-boss floor (a few stills, on the director-notes branch under notes/assets/two-bosses/,
never the PR branch). Decision note short; area pages updated.

Deliver: push to claude/fix-tower-menu-dice at each real step; then send_message the director (@parent): the cause found for 1, what
changed, the head, stills' paths, the PR body's additions (what changed, player-visible, changed checks old -> new). Don't open a PR.
Commits end only with the Claude-Session line (no Co-Authored-By). American English.

## Update (Dec 10, later)
Eric, verbatim: "the banner came up, but when it did the piueces were already gone, it was all fucked up" and "well he didnt do the slam
is what im saying too, so check every bosses ultimate in normal 1v1 mode vs in groups of 3, when other things are on the board like
blocks, all should function the same".
- Helper 1 (session_01JuCWRv2Q72P7bk9XU1eWAU): item 1 plus a sweep of every boss's ultimate alone, on a floor of 2 and of 3, with other
  things on the board (Dice Block, items, other bosses' marks); each plays as in his own fight; fix at the shared cause.
- Helper 2: item 2 only (two bosses: back left, front right, back-and-forth swap; standing clear of the board). TowerBar.tsx SideFigures.
Both push to claude/fix-tower-menu-dice; `git pull --no-rebase` before each push.

## Priority (Eric, Dec 10, latest), verbatim
"the main oconcern is the bosses not functioning correctly, the dice block is likelyt just cAUSe i rolled more than 1 i assume, every boss
ult needs to work in the battle tower, the ones that are turned "on" at least, and all steps of it work like they do in normal boss games
regardless of what stuff is on the board, its a big job i geuss cause tbh i thought it was resolved long ago but clearly wasnt tested enough"
Helper 1 order: (1) every tower-enabled boss's powers and ultimate, every step, alone / floor of 2 / floor of 3 / with items on the board,
as in his own fight; fix the shared cause. (2) The parameterized check goes into the boss kit / boss smoke; say why earlier tests missed it.
(3) Dice Block after (stale dice on the board, a roll that flashes and vanishes, a 5 s stall); report per boss ok/broken.
