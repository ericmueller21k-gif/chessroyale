# The move's level as a fixed reference (Dec 1, 2026)

Main's full run went red after our own knocks merged (#1122): two e2e checks compared against the live move file.

- **Cause:** our move knock is as loud as PyChess's was (mean -21.3 dBFS, loudest 30 ms -19.98 dB against -19.95) but less
  spiky: its peak is 1.3 dB lower (0.49 in the game against 0.57). `xp.spec.ts` checked the level-up's peak against half of
  *today's* move's peak, and `piece-sounds.spec.ts` told the picker's options apart by their peaks, which leveling makes alike.
- **Call: no sound was re-leveled.** Beside a move, by loudness, every synthesized sound is where Eric heard it. Lowering
  them 1.3 dB to follow the peak would have made them all quieter against the same-loudness knock. The reference stays what
  the unit tests already use: `MOVE_PEAK` / `MOVE_MEAN_DB` in `characters/synth.ts`, now described as a fixed reference.
- **Checks:** the level-up's peak is checked against half that reference; the picker test tells sounds apart by length and
  pitch (`__measureSound` now also returns `ms` and `hz`), never by peak.
