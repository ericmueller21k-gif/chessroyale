# The Stranger's Gravity Well, round 1: the rules (Eric, Dec 10)

Lane: **boss** (targeted, plus the boss kit). Round 1 of several: the rules and a stand-in on screen. The art is round 2
(`docs/ideas/stranger-gravity-well-next.md`).

## What changed

- **His floors:** every tenth Battle Tower floor is the Stranger's alone, 10 to 90 (was 10, 30, 50). His unlock is unchanged.
- **Which ultimate:** on floors 20, 40, 60 and 80 he brings Gravity Well instead of his storm; on 10, 30, 50, 70 and 90 the storm
  (`BATTLE_TOWER.bossFloorUltimates`, core `floorUltimate`). In the Boss Battle picker he keeps the storm. Test link: `&power=gravity`.
- **Gravity Well's rules** (`packages/chess/src/bosses/stranger.ts`): once a battle, from the rage meter, at the start of his turn. Six
  to ten pieces of both sides on the board's two outer rings are pulled 1 or 2 squares toward the middle onto empty squares. Kings never
  move, nothing is captured, the position is legal, and a rook pulled off its corner loses its castling right. It is picked and checked
  the way the Big Bounce is: 16 candidates from the seed, the host's engines (solo: your device's) pick one 0.3 to 1.5 pawns in his
  favor with the most pieces moved, and the server lands it only if it is on its own list. No engine answer: nothing moves.
- **On screen, a stand-in:** the rage warning names "Gravity Well", its banner plays, then the pieces slide to their new squares with
  the board's own move animation. He stays where he stands, and the clock waits.
- The decisions: `docs/decisions/2026-12-10-stranger-gravity-well.md`.

## What a player sees

On floor 20 (and 40, 60, 80) the Stranger's warning reads "After your move: Gravity Well". After your next move a "GRAVITY WELL!" banner
plays and pieces on the outside of the board, yours and his, slide a square or two toward the center. Then he moves. The dock says
"Pieces pulled in." The orb, ripples, beams, dome and his poses are not in yet.

## Checks changed (old → new)

- `packages/chess/test/stranger.test.ts`: the tower test's title "on floors 10, 30 and 50 alone" → "on every tenth floor alone" (its
  body reads `BATTLE_TOWER.bossFloors`, unchanged). New block, 7 checks: every candidate is a legal position with pieces pulled inward
  (never a king, never off the board, castling and en passant right); the pick favors him and prefers more pieces; the engine's pick;
  a `?power=gravity` battle (warning, the well once, no storm, Frostfire waits); solo and online agree, and a position off the list
  moves nothing; which ultimate on which floor (20 and 40 the well, 10 and 30 the storm).
- `packages/chess/test/boss-kit-lib.ts`: `KIT_EXTRA_TESTS` gains `stranger: ["gravity"]`, so the kit plays a Gravity Well battle with
  its invariants after every step. No check removed.
- `packages/app/test/stranger.test.ts`: new block, 2 checks (the board held on the position before it until the pieces land; its own
  screen, the warning's name, the dock's words short).
- `e2e/stranger.spec.ts`: one new test (the warning's name, the banner, the board before and after, he stays, the battle goes on).
  Written but **not run locally** (this box has no browser where the e2e config looks for one): CI's run is its first.
- No guard test in `docs/rules/eric.md` was edited.

## Tests run

- `npm run typecheck`: clean.
- Unit: the core, chess, app and server suites all pass (`npx vitest run packages/core`, then `packages/chess packages/app
  packages/server`). The internal handbook's tests were run again after its Gravity Well lines went in.
- The boss kit (`packages/chess/test/boss-kit.test.ts`): passes with the new Gravity Well battle.
- Frame by frame with real taps: `node scripts/frames-stranger-gravity.mjs <dir> phone|desktop|sheet` (new).

## Stills (branch `claude/director-notes`, `notes/assets/gravity-well/`)

- `gravity-phone.gif`, `gravity-desktop-dark.gif`: the whole thing at real speed.
- `gravity-phone-*.png`, `gravity-desktop-dark-*.png`: the warning, the banner, before the pull, mid-pull, landed, your turn.
- `gravity-key-sizes.png`: every key size, mid-pull.

## Not in this PR

- The look (round 2), his line and sounds for it, and his poses.
- His card's power words and the players' Handbook still name only the storm.
- No sim of how often the well comes on a floor or what it does to win rates (one estimate: it costs you about what a Big Bounce does).
