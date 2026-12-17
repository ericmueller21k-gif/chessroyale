# Boss beat checks on the page's clock (Dec 15, 2026)

**Why:** the Dec 14 study of e2e stalls: half were boss timing checks that read the runner's clock and tripped on a slow runner.

**The call:** one way for all of them, as #1407 began. A beat is timed on the page (frames, `performance.now`, its animations); a beat
not drawn is excused only by a stretch with no frame that covers it (`watchFrames().within`, `stepsDrawn` in `e2e/helpers.ts`). Moved
onto it: Don Dough's challenge steps, Smudgy's rook-taken drip, and the words at a boss's head (read when the bubble's pop-in is over).
What each test checks is unchanged. The opening-animations check guards an Eric rule, so it stays as it is.
