# Art painted on first use (claude/eager-art): stills, frames, measurements

- `ginger/`, `folio/`: `npm run frames:boss` (one knight move, iPhone 13) on two bosses whose art files changed; `full.png` is the
  battle screen after it (his figure, the God King, Ginger's ice). Every frame plays once, in order.
- `results/match-load-4x.txt`: #1362's trace (`stills/match-chunk-per-boss`, chunk.spec.ts; home showing and a reload in a party's queue,
  phone, 4x CPU), main at 36bedacf against this branch, two runs each: the longest task on the way in (matchpath.mjs) and the modules'
  evaluation in all (evalsum.mjs). (branch a, b: before match-load.ts dropped its FIGURES pieces; c, d: the final build.)
- `results/entrance-4x.txt`: a solo raid's entrance (tools/entrance.spec.ts, phone, 4x CPU): frame gaps and long tasks while loading
  and in the first 4 s of play, main and branch, two runs each.
- `tools/art-hash.mts`: every export of every art module and every animation's frames (frameKeys) hashed; `cmp.sh` compares a main
  worktree's with the branch's, importing the modules forward and in reverse. Result: 2,270 animations, none changed.
