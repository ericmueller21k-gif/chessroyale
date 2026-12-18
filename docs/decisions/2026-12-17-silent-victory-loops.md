# A victory's sounds play once; the Hidden Boss's loss row on a small phone

Dec 17, found reviewing #1481. Fourteen bosses' `victory` animations were loops with cues, so their sounds and a haptic replayed every
cycle for as long as the result screen or the bar showed them winning. Each is now a one-shot with its cues (`cuedOnce`), and its kit rests
in `victoryLoop`, the same frames looping silent (`silentLoop`), the pattern Sawyer and Wrangler use. A unit test covers every kit (powered
and staged too). Calls: bar-fit leaves `victoryLoop` out of the rest frames as it does `victory`, so no boss changes size. The loop first picked
up by the clock, and the figure jumped from the victory's last frame to any frame of it (the review); a kit's own loop after its beat's
one-shot now counts from the one-shot's end, so it starts at frame 0 on every device. Idle and the other loops keep the clock's phase.

The Hidden Boss's loss row was 228 px tall at 360 × 640 (Ginger's 108): his box's 172 px floor didn't shrink with his capped scale. The
floor now scales with him (115 px there); every other size is unchanged.
