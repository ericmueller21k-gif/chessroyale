# Checks that failed only under load (Dec 15, 2026)

Brief: notes/briefs/load-flakes-dec15.md (the Dec 14 starved-runner study's leftovers). Load: one nice-0 busy loop per CPU beside the spec,
2 workers on 4 CPUs (the browsers at nice +10, so they get about a tenth of the CPU: far past CI). Counts are runs under that load.

1. **The Hidden Boss's phase-3 theme, `music:start:recluse-phase3:late` (no change).** Not reproduced: 0 of 16 loaded runs on main, 0 of 5
   on a trial branch. #1371's schedule holds: the switch reached the theme 1.81 to 1.87 s before its intro (probe, not committed). What
   load does delay is his beaten theme: at his fall it decodes beside the transformation's (`next`), its loop took 3.4 s, and 2 of 10 runs
   missed `music:start:recluse-beaten` within 5 s. Decoding `next` only after the theme starting now (tried) started the beaten theme
   about 1 s sooner but the transformation's about 1 s later (its lead 1.08 to 1.82 s), so it moved the lateness onto the theme this check
   is about, and was dropped. The fix for both is starting a theme once its intro is decoded, its loop scheduled when it arrives (the loop
   is due 1.8 s and 17.4 s later); that changes every boss's player (handOver, loopPlace, endings), so it's the director's call.
2. **Don Dough's front room, "nobody pops in" (test; 7 of 10 failed, 0 of 10 after).** A carrier is behind the back door about 140 ms
   (row 5.4 to 6 at 220 ms a square); the loaded desktop drew 120 to 570 ms apart, so no frame showed him there, and the spec's read could
   come a frame early. The room's first frame came on time (the first carrier about 940 ms after it): a player sees no pop-in. The hook now
   says when its figures were placed (`drawnAt`) and replays the set-up's clock at any moment (`__shopZebra(t)`): drawn first already
   through the door, he must have been behind it between that frame and the one before, and be drawn where the clock has him.
   The same test's "they turn and aim at you by the door" (2 of 10, then 4 of 10 once the pop-in passed; 0 of 10 after) read once after
   the walk, which a loaded page finished after the crew had lowered (the aim lasts about 4 s). Every drawn frame of the beat is now
   checked against where you stood in that frame (`youDrawn`); the turn is excused only when you first stood west of a goon after his
   last aimed frame.
3. **The world engine's lost context, :597 (test; 1 of 10 failed, 0 of 10 after).** Since Nov 28 a context back is a load under the
   loading card with no time cap; the spec polled the colors 15 s from the restore, and a starved page drew nothing for 11.8 s while it
   uploaded. It now waits for the card to lift with the first load's 40 s, as the context-lost test (:261, Eric's rule's guard, unchanged)
   does. :604 (the tap walk) didn't fail in 20 loaded runs; not changed.
4. **dash.spec:346 (not run).** Read only: the shake is a 360 ms CSS animation started in the tap's handler; with a frame more than 360 ms
   late its `animationend` can clear the class before any frame shows it.

Left, found on the way (not in the brief): recluse.spec:622 and :636 and :599 (a beat's first frame read against its time, 4 of 5 under
this load) want the same frame-aware reading as #1432's; zebra-home's Don theme poll (`music:splash`, `music:carry` within 5 s, 1 of 10).
