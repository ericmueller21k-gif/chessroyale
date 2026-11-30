# His turn holds once: Battle Tower floor 3, Alfil + Birdie (solo, iPhone 13)

The same turn on main (before) and on `claude/boss-turn-hold` (after): Birdie's train is coming (`?power=train`), and Alfil plays a step of his
at the start of his turn (his cast), then moves. Each clip starts 1.5 s before your move lands.

- **Before** (`alfil-birdie-before.mp4`): Alfil's cast lands 1.2 s after your move, in the middle of Birdie's train; then he
  thinks 5.0 s more (the train's hold again) before his move: his move lands 9.2 s after yours.
- **After** (`alfil-birdie-after.mp4`): Birdie's train plays out first (5.0 s), then the cast, then his move straight away (the time
  left is his engine's): his move lands 9.4 s after yours (8.05 s by the rule; the rest is this phone's engine).

Online, the same turn was 13.07 s and is now 8.06 s (the train's 5.0 s hold no longer comes twice).

Recorded with `scripts/video-boss-turn.mjs` (here, on this branch; run it from a checkout of the app): Vite dev server, Math.random seeded, the floor entered through
`enterTowerFloor`, your moves picked from the position. Stockfish runs for real in the phone's workers, so the two games differ in the
turns around this one. `frames-boss-alfil.png`: `npm run frames:boss -- <dir> Alfil` after the change (one move, phone).
