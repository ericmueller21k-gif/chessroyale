# Menu open/close, round 3: G, H, I

Eric, Dec 2: "I'm asking for different variations I can try that are closer to the original one that we had in there from the other
author." Select stays D. These are three open/close pairs, made in code (`packages/app/src/menu-sounds.ts`, branch
`claude/menu-sounds`), written from nothing but shaped like the pack's pair, and softer.

The pack's pair, measured: **open** is three square notes stepping up (about 800, 940 and 1,470 Hz, 15 ms each) held at full level
and cut off hard at 50 ms. **Close** is two notes an octave apart, low then high (about 420 and 835 Hz), dying by 45 ms.

| Pair | Open | Close |
|---|---|---|
| **G** | the pack's shape in a soft square wave: G5, B5, E6 (16 ms each) | A4 then A5, an octave up like the pack's |
| **H** | thinner and quicker, a pulse wave: A5, C#6, E6, A6 (11 ms each) | E5 then A4, stepping down |
| **I** | the steps slurred: one square note gliding from G5 up to E6 | one note gliding from A5 down to A4 |

All six are 45 to 56 ms long (the pack's about 50), fade in over 3 ms and out over 8 ms (the pack's stopped dead), have no harmonic
above 6 kHz, and are leveled alike, about 3 dB under a move's knock (the pack's open and close peaked at 0.74, near full scale).

Files (48 kHz mono):
- `compare.wav`: the pack's open, then its close, then G's open and close, H's, I's, a second apart.
- `G/`, `H/`, `I/`: `open.wav`, `close.wav` and `open-then-close.wav` (open, then close 0.6 s later).

The setting is `MENU_SOUND.openClose` in `packages/core/src/settings.ts`: "G" until Eric picks.
