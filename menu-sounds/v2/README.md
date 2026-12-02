# Our own menu sounds, round 2: synth cursor blips (Dec 2, 2026)

Eric, of round 1 (the wooden taps and the chime, one folder up): "No, those sounds are terrible. They should sound more synthy, like
more of the Final Fantasy style menu selection, just become our own." So these go the other way: a classic console role-playing
game's menu cursor, a short clean synth blip. Each is written from nothing in code. No game's sound was measured or copied.

**Easiest way to listen:** open `listen.html` (one page, a button per sound). Every file is as the game plays it.

## Pick one: select / equip

| | What it is | One tap | Five taps in a row |
|---|---|---|---|
| **D** | A two-note cursor blip: a soft square wave stepping up (G5 to D6). | `select-d.wav` | `select-d-x5.wav` |
| **E** | A pulse "ding": one bright note that rises a semitone as it starts. The brightest of the three. | `select-e.wav` | `select-e-x5.wav` |
| **F** | A short bell: one note with a shimmer at its start, the way an FM synth rings. The roundest. | `select-f.wav` | `select-f-x5.wav` |

`select-compare.wav`: a move's knock, the old select, then D, E, F, a second apart.

## Open and close (one each)

A soft square note sliding up an octave as a page or the God King's menu opens, and down one, a little lower, as it closes:
`open.wav`, `close.wav`, `open-then-close.wav`.

## What was kept from the old complaint ("too obnoxious and sharp and loud")

| Sound | Loudness against a move (as the ear weighs it) | Length | Where its energy sits |
|---|---|---|---|
| The old select | 4.6 dB louder | 283 ms | 4,400 Hz |
| Select D | 2.0 dB quieter | 63 ms | 1,200 Hz |
| Select E | 2.4 dB quieter | 62 ms | 1,700 Hz |
| Select F | 2.0 dB quieter | 63 ms | 1,100 Hz |
| Open, close | 3.5 dB quieter | 81 ms | 1,300 Hz, 900 Hz |

- **Short:** each select is over in about 60 ms (the old one rang for 283).
- **No fizz:** each wave is built from its harmonics and none above 6,000 Hz is made.
- **No click:** every note fades in over 3 ms.
- **A little under a move:** about 2 dB, not round 1's 6.

One number makes all three louder or softer afterwards (`MENU_SOUND.level` in the settings file); one picks D, E or F
(`MENU_SOUND.select`, D until Eric picks).
