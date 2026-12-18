# A power's beat skipped by a stalled page (Dec 13, 2026)

**Why:** main's flake on Dec 13 (`e2e/pig.spec.ts:263`, run on 0446b622): Wrangler's SHOWDOWN! wind-up was seen, but the yank and DRAW! weren't.

**What was found:** the rules weren't it. The failed attempt and its passing retry played the same moves (1. e4 d5, pulled to d4, 2. Nf3
Nc6) and lined up the same three duels. The dock was shown, so the watch was still running. The quiet around an ultimate (#1396) changed
nothing here: the only event that turn was the showdown. The screen should last 8.25 s (0.45 s for his move, then the 7.8 s moment).
The retry's turn matched (2 s thinking and the screen), while the failed one ran 1 to 2 s over. A moment's beats keep to the clock, so a
page that draws no frame for about 5 s from the wind-up skips the yank and DRAW!, and the timer that ends the screen fires late. A moment
cut short would run short instead. It didn't reproduce here: 10 runs of main's code were green, and so were runs under a 6x slowed CPU and
with four busy loops beside the browser (no gap over 0.55 s).

**The call:** the game keeps every screen on the same beat. It can't promise to draw a beat while the device draws nothing, so the test
mustn't ask for that. A new helper, `watchFrames` (`e2e/helpers.ts`), lists the stretches with no frame drawn. The showdown check (the
ropes out about 1.8 s, DRAW! 2.25 s, their sounds) and the Big Bounce's pieces in the air (with nothing moved, the hops, 1.7 s) excuse a
missed beat only when such a stretch covers its whole window, between the beat before it and your move. Otherwise they fail as before,
and the failure now lists the stretches. Nothing else in either spec changes.
