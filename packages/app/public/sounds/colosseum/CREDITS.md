# Colosseum sounds

Made by `scripts/crowd-sounds.py` (in the repository, not the app), leveled the way the game levels its piece sounds
(the loudest 30 ms through a phone speaker's 200 Hz high-pass and the game's 6 kHz low-pass, against `move.mp3`).

| File | When | Source | License |
| --- | --- | --- | --- |
| `ambient.mp3` | The arena's crowd, while the gear's "Ambient crowd noise" is on: streamed, from a random point in the hour, looping | Gladiator arena ambience, royalty free, supplied by Eric (Oct 31, 2026) | Royalty free |

The crowd's cheer for a queen taken (`cheer.mp3`, from Oct 31) was removed on Dec 1, 2026 (Eric: "I actually don't even want
that cheering sound in the Coliseum anyway. It's just obnoxious after testing it"), and its credit with it.

## What was done

- **`ambient.mp3`**: Eric's hour (stereo, 44.1 kHz, about 118 kb/s, 53 MB, with a cover image) made fit for the game.
  Eric, Oct 31: "some of the clanging sounds … the highs need to come down … so they don't get as loud".
  - Mixed to mono at 22.05 kHz. A 60 Hz high-pass removes rumble no phone plays.
  - Above 2 kHz, where the clangs ring, a fast compressor works on 1 ms blocks: from 6 dB over that band's median, at
    6 : 1, recovering over 0.15 s. Below 2 kHz, where most of the crowd's voices are, nothing changes. This pulls the
    clangs' loudest moments (the top 0.1% of 10 ms windows) from about 9 dB over the voices' median to about level
    with it.
  - A gentle high shelf (-5 dB above about 3 kHz) makes the clangs duller and farther.
  - A broadband compressor works on 5 ms blocks: from 8 dB over the median, at 3 : 1, recovering over 0.3 s.
  - Leveled as an ambient bed: its average is 15 dB under a move, quiet enough to talk over.
  - Encoded at 40 kb/s CBR, about 18 MB for the hour. The bitrate is constant so a Range request can start it
    anywhere. Tags and the cover image are stripped.
