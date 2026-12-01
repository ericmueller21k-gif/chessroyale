# MIDI for every theme (Opus, medium; music tooling only, no game code)

**Eric, Dec 1:** wants proof the music is ours beyond the MP3s ("some special file, like a MIDI ... that nobody could recreate easily by
just downloading the MP3"); he got an archive with every song's source and the town solos' MIDI, and said yes to MIDI for every theme.

Branch `claude/trailer-v2` holds the music: `scripts/reel/music/` (each song's `song_*.py`, `town.py`, `phases_v.py`, the shared
`synth.py`, `handoff.py`), and `sheets/solo_midi.py`, which already writes the town piano solos as MIDI from `song_ad.py`'s notes.
Which song is in the game for which boss: `packages/app/public/music/README.md` and `themes.json` on main, and the handoff's notes.

**The job:** a script `scripts/reel/music/sheets/all_midi.py` that writes one Standard MIDI File per theme the game ships (and every other
finished song in the folder), from the songs' own note data, not by transcribing audio. The simplest way that works for all of them is
best (e.g. record each note as the song's synth renders it: start, length, pitch, loudness, which part), one track per part, named,
with the tempo; percussion on channel 10; synthesized effects (crickets, thumps, whooshes) left out or on their own track, as you judge.
Check a few by ear against their MP3s (render the MIDI with a General MIDI sound font if one is at hand, or compare note onsets with the
audio's), and say which ones you checked. Don't change how any song sounds.

**Deliver:** the script on `claude/trailer-v2`; the `.mid` files and a short `README.md` (song file → MIDI → boss/where it plays) on
`stills/trailer-v2` under `midi/`; then a zip `music-midi.zip` of that folder on the same branch. Push at each real step. Report in 6 lines
(how many themes, any that couldn't be exported and why). Don't open PRs. Commits end with only `Claude-Session: <your session URL>`.
American English.
