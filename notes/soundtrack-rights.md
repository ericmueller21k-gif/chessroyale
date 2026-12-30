# The soundtrack: whose music each song is (Dec 30, 2026)

**How this was checked.** Every song's own script and its header (`scripts/reel/music/song_*.py`, `claude/trailer-v2`; the Stranger's on
`claude/stranger-own`), `SOUNDS.md`, `packages/app/public/music/README.md` and the decision notes. Then a small comparison: every written
line in every script against the openings of about 40 well-known tunes (carols, hymns, classical, film and game themes), by the steps
between notes, so a changed key doesn't hide a match. Two lines share seven steps in a row with a tune on
the list: a turn round a G chord in Folio's ("Up on the Housetop", 1864, public domain; the rhythm is another), and a bell run
down the scale in Ginger's ("Joy to the World", public domain). Neither is a quote. **What it can't show:** a tune not on that list, or
one that only feels like another. Nobody has run the audio through a music-matching service, and I can't hear it.

**For every song:** the notes were arranged and the sound built in code with an AI assistant's help, so a distributor's question about AI
must be answered yes. No outside samples, loops or AI-made audio are in any track.

| # | Song | Script | The tune | Quotes an existing tune? | Recordings in it | Spotify set |
|---|---|---|---|---|---|---|
| 1 | Chess Town | `song_ad` | Original; the two piano solos are built from Eric's own playing | No. A write-up of another game's tune gave the style only; its chords, key and tune were left out | None | Clear |
| 2 | Grex | `song_m` | Original | No | None | Clear |
| 3 | Big Boy | `song_k` | Original | No | None | Clear |
| 4 | Hollow | `song_l` | Original | No. Its music box and lead lines match nothing on the list | None | Clear |
| 5 | Folio | `song_o` | Original | No | None | Clear |
| 6 | Sawyer | `song_p` | Original | No | None | Clear |
| 7 | Moo & Moon | `song_r` | Original | No | None | Clear |
| 8 | Boingo the Clown | `song_s` | Original | No | None | Clear |
| 9 | Ginger | `song_t` | Original, its "hymn" and round too | No carol or hymn (the script says so, and the lines match none) | None | Clear |
| 10 | Alfil | `song_u` | Original, on a traditional scale | No | None | Clear |
| 11 | Puddles | `song_z` | Original | No. Style only from a write-up of another game's track | None | Clear |
| 12 | **Wrangler** | `song_ac` | **The call and the whistle's answer are not shown to be ours** | See below | None | **Held** |
| 13 | Babur | `song_af` | Eric's plan ("I came up with this one"), the tunes written here | No | None | Clear |
| 14 | Chub & Chirp | `song_x` | Original | No | None | Clear |
| 15 | Smudgy | `song_ao` | Original | No | None | Clear |
| 16 | The Battle Tower | `song_an` | Eric's plan names a four-note riff and the chords; the rest written here | No | None | Clear once Eric answers the question below |
| 17 | Santa | `song_aq` | Original, its "carol" too | No carol. The plan was drawn from someone else's track, so its key, chords and notes were left out | None | Clear; not out yet (the dungeon isn't open) |
| 18 | The Holiday Dungeon | `song_ar` | **Eric's own tune**, played on his piano, note for note | No | None (his playing was written out as notes) | Clear; not out yet |
| 19 | Timber | `song_q` | Original | No | None | Clear; not out yet (admins first) |
| 20 | Dash | `song_y` | Original | No. Style only from a write-up; the track's own chord loop was left out | None | Clear; not out yet |
| 21 | Don Dough | `song_n` | Original | No | None | Clear; not out yet |
| 22 | Chandy | `song_ag` | Eric's plan names the chords and the lead's first four notes; the rest written here | No | None | Not out yet; the question below |
| 23 | Birdie | `song_aj` | Eric's plan names the riff's notes; every melody written here | No | None | Not out yet; the question below |
| 24 | Bramble | `song_aw` | Eric's plan names the whole main tune; the second half written here | None found | None | Not out yet; the question below |
| 25 | **The Stranger** | `song_ap` | Original. The plan was drawn from someone else's track, so its notes were left out | No | **A real singer's voice** (nine notes, sung for the game) | **Held**, and a spoiler |
| 26 | Hidden Boss (Prelude) | `song_w` | Original | No | None | Clear, but a spoiler |
| 27 | Hidden Boss | `song_v` | Original. A film cue was named for its feel; it wasn't listened to or copied | No | None | Clear, but a spoiler |

## Held, and why

- **Wrangler.** The "wah" call (D, G, D held, then C, B flat, A) and the whistle's answer came from an assistant's notes describing "the
  cliche Western wah-wah-wah". They were used on Eric's word (Nov 13) as the one exception to the rule against imitating a tune. The notes are
  not the same as the main theme of *The Good, the Bad and the Ugly* (1966, in copyright), but the idea is close: two notes a fourth apart, a
  three-note reply, a "wah" voice traded with a whistle, in a minor key. A listener or a matching service could take it for that theme, and
  nothing on file shows where the assistant got the line. **The way out:** the script still has the call and answers written for the song's
  first go (`OWN` in `song_ac.py`). A Spotify version with those would clear. The same resemblance is in the game today.
- **The Stranger.** The singer is Eric's girlfriend, recorded for the game. Nothing on file says she agrees to a release for sale or how she
  should be credited. **The way out:** her written yes (selling and streaming, worldwide, for good; credited or not; paid or not).

## One question for Eric

Were any of the plans he sent for the Battle Tower, Chandy, Birdie or Bramble started from someone else's song? They name no source, and the
notes took that to mean they're his own. If all four are his, they clear.
