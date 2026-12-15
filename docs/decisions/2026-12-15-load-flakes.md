# Checks that failed only under load (Dec 15, 2026)

Brief: notes/briefs/load-flakes-dec15.md (the Dec 14 starved-runner study's leftovers). Each reproduced under the brief's load (one nice-0
busy loop per CPU beside the spec, 2 workers on 4 CPUs) and fixed at its cause. Counts are 10 runs each, before and after.

1. **The Hidden Boss's themes at his fall (game).** His fall asks for his beaten theme (due now) and his transformation's (`next`, due
   about 7 s later) at once, and the two decoded side by side: under load the beaten theme's loop took 3.4 s and the beaten theme started
   late (2 of 10 runs failed `music:start:recluse-beaten` within 5 s), and since the transformation's switch waits for it (`wantNow`),
   a later start leaves it less of #1371's 2 s. A battle's `next` is now decoded once the theme starting now is (music.ts `bossMusic`,
   `starting.load`). `music:start:recluse-phase3:late` itself didn't reproduce in 18 loaded runs on main (#1371 measured ~1.85 s ahead).
2. **Don Dough's front room, "nobody pops in" (test).** A carrier is behind the back door about 140 ms (row 5.4 to 6 at 220 ms a square);
   under load the desktop drew 120 to 570 ms apart, so no frame showed him there (7 of 10 failed). The room's first frame came on time
   (the first carrier about 940 ms after it), so a player sees no pop-in, only a slow page. The hook now says when its figures were placed
   (`drawnAt`) and replays the set-up's clock at any moment (`__shopZebra(t)`): drawn first already through the door, he must have been
   behind it between that frame and the one before, and be drawn where the clock has him. The same test's "they turn and aim at you by
   the door" read once after the walk, which a loaded page finished after the crew lowered (about 4 s of aim): now every drawn frame of
   the beat is checked against where you stood in that frame (`youDrawn`), and the turn is excused only when you first stood west of a
   goon after his last aimed frame.
