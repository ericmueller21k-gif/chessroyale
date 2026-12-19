# Santa's boss theme (Dec 18)

`santa-loop.mp3` / `.ogg` (stereo, 192 kbps, 48 kHz), and its entry in this folder's `themes.json`, key `santa`: one
loop of **170.1 s** (2:50), no intro piece (`introSeconds` 0), pad 0.5 as every theme, bpm 141.09, -16.7 LUFS, peak
-1.1 dBFS. Built by `python3 handoff.py --stereo --kbps 192 <folder> santa` from `scripts/reel/music/song_aq.py` on
`claude/trailer-v2` at 2cea05307. Eric, of this version: "this is for Santa within the dungeon. He's the boss in the
dungeon ... this one's good to go, but it's for Santa, who's the boss in this dungeon."

- The loop opens on a crash and about fourteen quiet seconds (a pad, wind, far sleigh bells, chimes) before the beat,
  and that comes round each time the loop does: it is the song as he passed it, and he called that opening "the best
  part".
- Nothing to credit: every sample is computed (no sound bank in this one).
- The game's music has been 128 kbps since the Stranger's theme: re-encode as you did then.
- The Holiday Dungeon's own walking music is not this: it is the second section below.
- Checked on the built files: the audio is the version Eric approved (correlation 1.00000); the loop point is clean on
  the MP3 and the OGG.

# The Holiday Dungeon's walking music (Dec 19)

`dungeon-holiday-loop.mp3` / `.ogg` (stereo, 192 kbps, 48 kHz), and its entry in `themes.json`, key `dungeon-holiday`:
one loop of **169.344 s** (2:49), no intro piece (`introSeconds` 0), pad 0.5, bpm 136.05, -16.0 LUFS, peak -1.6 dBFS.
Built by `python3 handoff.py --stereo --kbps 192 <folder> dungeon-holiday` from `scripts/reel/music/song_ar.py` on
`claude/trailer-v2` at d2ae2469d. Eric, of this version (Dec 19): "It's good now, Santa and the dungeon music are both good
send to director".

- What it is for: the music while a player walks the Holiday Dungeon (not a boss fight; Santa's fight has his own
  theme above). The key `dungeon-holiday` is my guess after the code's `dungeon/holiday`: rename it to whatever the
  dungeon's music is called in the game. "boss" in its entry is just the manifest's name field.
- The tune is Eric's own (he played it on a piano); the lead is a music box, his pick. Calm, to walk to: a soft beat,
  no crash. It opens on about fourteen quiet seconds (pad, a low cello, a soft beat) before the tune, each time round.
- Nothing to credit: every sample is computed (no sound bank).
- 128 kbps for the game, as the others.
- Checked on the built files: the audio is the version Eric approved (correlation 1.00000); the pads are the loop's
  own ends; the loop point is clean on the MP3 and the OGG (0.016 and 0.014 across it, against 0.061 beside it).

(This branch was `stills/trailer-v2` before; the repo's branch cleanup removed it, and the earlier themes it held are
in the game already. It holds Santa's and the dungeon's files only.)
