# Chandy's beam and Dodge run smoothly again: his checkmate poses are drawn as they come due

Since #982 all 636 poses of his checkmate figure (six rifle stages, eight reaches) were drawn ahead in every battle, about 80 MB of pictures, and were still being drawn as his beam and his Dodge played. One checkmate shows 27 of them.

Now 20 are drawn in the still second after your mate, before he leaps, and the win beat's 7 while he says his line. They're ready however early the battle ends, and none is drawn during his beam or his meter's Dodge. His phone bar's own firing frames are drawn as each shows (2 ms each here).

**Player-visible changes:** none but smoother frames. His look, sounds and timing are the same.

**Late frames** (over 20 ms; 4x-slowed browser, old and new in turn, 3 runs each)

| | main | this branch |
|---|---|---|
| Beam | 35, 43, 64% | 4, 5, 5% |
| Dodge's scope-in | 24, 56, 71% | 4, 5, 5% |
| Its beams and crack | 8, 17, 38% | 8, 8, 9% |
| The kill | 1, 6, 8% | 2, 6, 7% |
| His opening on your mate (mate on move one) | 30, 48, 75% | 7, 8, 11% |
| The win beat | 1, 3, 4% | 1, 2, 3% |

The test passed 3 of 3 here and failed 3 of 3 on main. The longest single frame in his opening is 117 to 167 ms (83 to 150 on main).

**Changed checks (old → new)**
- `perf.spec.ts`, Chandy: beam, scope-in, beams, kill → those, plus his opening on your mate and the win beat, at the same limits (95th percentile under 50 ms, under 15% late). Its time allowed 5 → 8 minutes for the extra battle.

**Tests:** typecheck, Chandy's unit tests (96), `chandy.spec.ts` on the phone (10 passed, his Dodge from your mate among them).

**Lane:** targeted.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsYpNBKRkUssxUL881
