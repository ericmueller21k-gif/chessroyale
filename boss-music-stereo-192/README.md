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
- The Holiday Dungeon's own walking music is not this. Eric: "We're gonna start from scratch and we'll make a song
  that covers the dungeon song." It will come as its own handover.
- Checked on the built files: the audio is the version Eric approved (correlation 1.00000); the loop point is clean on
  the MP3 and the OGG.

(This branch was `stills/trailer-v2` before; the repo's branch cleanup removed it, and the earlier themes it held are
in the game already. It holds Santa's files only.)
