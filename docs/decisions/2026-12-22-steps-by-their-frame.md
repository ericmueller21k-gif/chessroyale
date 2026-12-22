# A scene's step is timed by the frame that drew it (Dec 22, 2026)

Main's run on e01112c05 went red on a retry: Soul Blade's "skewer never drawn", with a 739 ms stall over that 560 ms stage. The test looks
in the frame's own callback, before the scene draws in it. The frame that ended the stall therefore still said "lift", so the time between
the two stages came out as one frame, and the stall didn't count. The game was right.

- Soul Blade's test reads the stage once the frame is drawn, and uses `stepsDrawn` with `SOUL_SCENE`'s lengths in place of its own rule.
- Don Dough's challenge test already used `stepsDrawn` and had the same hole. It takes the scene's own `drawnAt` now.
- Smudgy's drip has no step times, only a stall's length after your move, so it stays as it is.

Shown by stalling the page over the skewer and over "Relax": both old checks fail, both new ones pass. With the step hidden and no stall,
both new ones fail.
