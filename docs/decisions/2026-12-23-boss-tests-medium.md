# Boss tests play at Medium (Dec 23, 2026)

Since #1694 a new player starts at Very easy, and every spec that picked no difficulty moved there with them. Two bosses' tests turned
flaky the same day. Alfil can be losing after two moves, so his meter fills at once and the quiet around his ultimate holds his fusion back.

- Every e2e context now starts at Medium, the level the specs were written at (`bossesAtMedium`, `e2e/helpers.ts`).
- `boss-select.spec.ts` starts as a new player does (`firstDifficulty`), with a new test that the first battle is played at Very easy.
- The game is unchanged. In simulated Very easy battles Alfil still fused in 64 of 80 casts (69 of 75 before #1694), and Wrangler's
  lasso came in 37 of 40 battles against an 800 player (40 of 40 before).
