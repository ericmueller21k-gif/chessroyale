# Our own menu sounds: candidates (Dec 2, 2026)

Eric, Dec 2: "it's still too obnoxious and sharp and loud. Now we just need to make our own sound." The three menu sounds came from a
CC0 8-bit pack. These are made from nothing in code, the way the bosses' sounds are. Every file here is as the game plays it (its
level and its soft 6 kHz filter).

**Easiest way to listen:** open `listen.html` (one page, a button per sound).

## Pick one: select / equip

The sound for tapping or equipping an item (the locker, the shop, the crates page) and choosing a God King command.

| | What it is | One tap | Five taps in a row |
|---|---|---|---|
| **A** | A soft wooden tap, like a small block struck with a felt mallet. Shortest. | `select-a.wav` | `select-a-x5.wav` |
| **B** | A muted felt click that drops in pitch, a soft "tock". | `select-b.wav` | `select-b-x5.wav` |
| **C** | A gentle two-note chime, the second note higher. Longest (0.3 s). | `select-c.wav` | `select-c-x5.wav` |

`select-compare.wav`: a move's knock, the old select, then A, B, C, a second apart.

## Open and close (one each)

A soft note that slides up as a page or the God King's menu opens, and down, a little lower, as it closes: `open.wav`, `close.wav`,
and `open-then-close.wav`.

## How loud

Measured over each sound's loudest 30 ms, weighted the way the ear hears (A-weighting), against a move's knock:

| Sound | Against a move | Where its energy sits |
|---|---|---|
| The old select (today) | 4.6 dB louder | 4,400 Hz |
| The old open, close | 0.5 dB quieter, 1.5 dB louder | 3,300 Hz, 930 Hz |
| Select A | 6.2 dB quieter | 550 Hz |
| Select B | 6.4 dB quieter | 480 Hz |
| Select C | 5.6 dB quieter | 1,000 Hz |
| Open, close | 7.4 and 7.7 dB quieter | 620 Hz, 450 Hz |

So each new select is about 11 dB under today's, and none has anything sharp in it: next to nothing above 3,000 Hz.

One number makes all three louder or softer afterwards (`MENU_SOUND.level` in the settings file), and one picks A, B or C
(`MENU_SOUND.select`, A until Eric picks). The code is on branch `claude/menu-sounds`.
