# Checks that failed only under load (Dec 15, 2026)

The Dec 14 starved-runner study's leftovers, run 10 times each under far heavier load than CI's (a busy loop per CPU).

- **Don Dough's front room, "nobody pops in" (test; 7/10 → 0/10).** A carrier is behind the back door about 140 ms, and a loaded page drew
  frames up to 570 ms apart, so no frame showed him there. A player sees no pop-in. The hook now replays the set-up's clock
  (`__shopZebra(t)`, `drawnAt`), so the spec checks where he was between two frames.
- **The same test's aim (4/10 → 0/10):** each drawn frame is checked against where you stood in it (`youDrawn`), not one read after the walk.
- **Lost context's colors, town-street-render :597 (1/10 → 0/10):** waits for the loading card to lift (40 s, as the :261 guard does),
  then reads the colors.
- **recluse:592 (no change):** not reproduced in 16 runs. Under load his beaten theme can start late. The fix is to start a theme once its
  intro is decoded; it touches every boss's music player, so it's queued as its own job.
- Left: recluse :599, :622, :636 want #1432's frame-aware reads; dash:346 (a 360 ms shake can end before a late frame shows it).
