# Moo's flurry test reads each beam's fall time from the page (Dec 19)

Main went red on cf305b59 (#1571): Moo's flurry test read a gap of 203 ms between two beams (limit 200) and passed on its retry.
Dec 9 had the same test read 31 ms. The cause: the test timed the beams by its sampled frames, whose times move with a slow paint
on a busy runner. The game times them by the clock (`fallAtOf`), so the beam now carries its fall time (`data-fall`), the test
checks the gaps are 120 ms from it, and the samples only check the order. Fix the cause, not a wider bound (Eric, Nov 13).
