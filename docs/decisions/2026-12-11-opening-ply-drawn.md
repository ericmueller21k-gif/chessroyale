# Each replayed ply is drawn before the next (Dec 11, 2026)

Main's run 48786116042 (`e2e/opening-animations.spec.ts:128`, desktop) saw the opening's fifth ply never drawn. It was the player's
screen too, not the sampler: `useReplay` stepped on timers, and a page that draws no frame for 100 ms or more as a match starts
(measured locally: gaps of 90 to 163 ms during the replay) ran two steps between frames. Holding frames back 150 ms in 250 failed
5 of 6 runs on main and none of 16 with the fix. **The call:** each step's wait starts in the next frame drawn (`afterDrawn`);
a hidden page goes by the clock. Eric's rule "the opening always plays out" (Oct 25) and its guard are unchanged.
