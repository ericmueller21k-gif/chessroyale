# Alfil: two Mammoth Slams and two Tusks casts a battle (Dec 8, 2026)

Eric, Dec 8, after playing him: "He used his ult 4 times in the match. It should be capped at 2. It was way too much. And then his pawn
fuse ... is 2 attempts max as well ... He tried 3 times, I think ... After he ults twice, it shows the ult meter gets grayed out."

- The Slam uses the shared cap, `maxUltimates.alfil: 2`, the same way as Timber's Gnaw: `ultimateMax`, `spentMeterShown`, and his
  `ultimateRunning` holds after his second, so the meter stays on the bar, empty and greyed, nothing charges and the trigger refuses. A
  Battle Tower floor of three still caps him at 1 (`ultMax`, the lower wins).
- Tusks: a new `tusksCastsMax: 2` counts casts (marked pairs) whether or not they fuse; `tusksMax` (elephants landed, 1) stays. The
  count is `tusksCasts` in his powers, so a restored battle keeps it.
