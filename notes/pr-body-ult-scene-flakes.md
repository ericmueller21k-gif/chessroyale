## Two power-scene flakes on main: Big Boy's bounce and Wrangler's showdown

**Lane: boss** (a Big Boy rule, `bounceSpots`), plus two spec checks and a new e2e helper. Branch `claude/ult-scene-flakes`, from main at
`f345b878`. Brief: `notes/briefs/ult-scene-flakes.md`.

1. **Big Boy (`e2e/bigboy.spec.ts:220`, main 5988759a): a cause in the game, fixed.** When the engines pick no candidate, nothing moves and
   all three bounce spots are free spots. They were drawn at random from the crowd's ranks 1 to 3, and a spot on rank 3 covers ranks 3
   and 4. After 1. Nf3 or 1. Nc3, all three could land on empty squares (seed 54: a3, d3, g3), so he bounced on nothing and no piece went
   up. Free spots now go, in the seed's order, only over a crowd piece that isn't the king, still apart from each other. A spot falls on
   an empty block only when three such spots don't exist. A Black crowd's free spots now cover ranks 5 to 8; the old ones skipped rank 5.
   - **Why the pick was null:** it isn't an engine timeout. With a working engine, 10 of 60 opening bounces (after 1. Nf3 or 1. Nc3, one
     engine at 100k nodes) have no pick. The quick look keeps the three candidates nearest a one-pawn loss, and the proper look then
     scores all three outside 0 to 1.5 pawns. A real player sees a bounce that moves nothing about 1 time in 6 in the opening. That's
     left as it is (balance, not this brief), but the director may want a follow-up.
   - Given no pick, the old spots knocked nothing up for 0.4% of seeds. The new unit check fails on main's code
     (`…/8/5N2/PPP1PPPP… w 2 g3,c2,a1: expected 2 to be 3`) and passes now.
2. **Wrangler (`e2e/pig.spec.ts:263`, main 0446b622): no rules cause; the page drew no frames.** The failed attempt and its passing
   retry played the same moves (1. e4 d5, pulled to d4, 2. Nf3 Nc6) and lined up the same three duels. The dock showed, so the watch was
   still running. The quiet around an ultimate (#1396) changed nothing here: the showdown was that turn's only event. The screen should
   last 8.25 s (0.45 s for his move, then the 7.8 s moment). The retry's turn matched (2 s thinking and the screen), but the failed one
   ran 1 to 2 s over. A moment cut short would run short. A moment keeps to the clock, so a page that drew no frame for about 5 s from
   the wind-up skips the yank and DRAW!, and the timer that ends the screen fires late. It didn't reproduce here: main's code passed
   10 of 10, and so did runs under a 6x slowed CPU and with four busy loops beside the browser (no frame gap over 0.55 s).
   - The game can't promise to draw a beat while the device draws nothing, so the test now asks only for what it can. The new
     `watchFrames` (`e2e/helpers.ts`) lists the stretches with no frame drawn. The showdown check (ropes out about 1.8 s, DRAW! 2.25 s,
     their sounds) and the Big Bounce's pieces in the air (with nothing moved, the hops, 1.7 s) excuse a missed beat only when such a
     stretch covers its whole window, after the beat before it. Otherwise they fail as before, and the failure message now lists the
     stretches, so the next one says whether it was a stall.

Decisions: `docs/decisions/2026-12-13-bounce-spots.md`, `docs/decisions/2026-12-13-scene-stalls.md`. Lesson: `.claude/LESSONS.md`
(Tests) and its story in `docs/history/lessons.md`. Area page: `docs/areas/bosses.md` (Big Boy's row, pig.spec's line).

### What players see

- Big Boy's Big Bounce always lands on pieces: when it moves nothing, its three bounces knock up pieces of yours that hop back, never
  empty squares. A bounce that moves pieces is unchanged.

### Checks

- Unit: `packages/chess/test/bigboy.test.ts`, `packages/app/test/bigboy.test.ts`, `packages/chess/test/boss-kit.test.ts`: 114 passed.
  Typecheck: clean.
- e2e, phone, `--repeat-each 10`: `e2e/bigboy.spec.ts` 30 passed; `e2e/pig.spec.ts` 30 passed, 10 skipped (its online test is desktop
  only).
- CI on the PR: the Big Boy area (`bigboy`, `boss-speech`, `king-attack`), `pig.spec.ts` (traced through `watchFrames`) and the smoke set.

### Changed checks (old → new)

- `bigboy.test.ts` "lands three bounces on 2x2 blocks…": `bounceSpots(moves, crowd, seed, at)` → `bounceSpots(moves, crowd, seed, at,
  fen)`; same assertions.
- `bigboy.test.ts`: new check "with nothing moved, every spot lands over a piece of the crowd's (not its king)…".
- `bigboy.spec.ts:220`: `piece: true` always → `piece: true` unless nothing moved and the page drew no frame for 1.7 s or more after he
  leapt in. The failure message lists the stretches with no frame.
- `pig.spec.ts:263`: `yank: true, draw: true` always → each `true` unless a stretch with no frame (1.8 s for the yank, 2.2 s for DRAW!)
  lies between the wind-up's first showing and your move. The sounds: `pigYank` and `pigDraw` always → unless a stretch of 2.5 s or
  1.5 s does. The failure message lists the stretches.
- No guard test from `docs/rules/eric.md` is touched.
