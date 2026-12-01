# The music as MIDI

Every song's notes as a Standard MIDI File (Eric, Dec 1: proof the music is ours beyond the MP3s). Made from each song's own
source on branch `claude/trailer-v2` (`scripts/reel/music/song_*.py`) by `scripts/reel/music/sheets/all_midi.py`, which records
every note as the song's synth makes it: when it starts, how long it rings, its pitch, how loud, and which part plays it. Nothing
is transcribed from the audio.

- One track per part (named: lead, bass, strings…), each with the General MIDI instrument nearest it; track 1 has the tempo
  (a tempo map where the song speeds up or slows down). The drums are on channel 10.
- Sounds with no pitch (a song's own knocks, shakers, crickets, splats, whooshes) are on channel 10 too, on their own track named
  "… (sound effects)", as the nearest drum. Mute those tracks for the notes alone.
- The Stranger's sampled parts (choir, voice, strings, violin, flute, oboe, bell) are the notes the song hands the sound bank.
- Played on a General MIDI synth these won't sound like the game (the game's voices are built in code); the notes, parts and
  timing are the song's. Checked against the audio (`sheets/check_midi.py`: the notes heard and where sounds start, tenth of a
  second by tenth): Big Boy, Chub & Chirp, Birdie, Smudgy and the Stranger against their game MP3s, Grex against its render;
  all line up at 0.0 s, notes alike 0.73 to 0.82 (unrelated music: 0.30 to 0.42).

Rebuild: `python3 scripts/reel/music/sheets/all_midi.py <folder>` (about 20 minutes; one song: add its name, e.g. `song_k`).

## In the game

| MIDI | Song file | Where it plays |
|---|---|---|
| `town-solo-a.mid` | `sheets/solo_midi.py (song_ad.py)` | The town's piano solo 1 (`town-solo-a`; sheets/solo_midi.py, the two hands) |
| `town-solo-b.mid` | `sheets/solo_midi.py (song_ad.py)` | The town's piano solo 2 (`town-solo-b`) |
| `song_k.mid` | `song_k.py` | Big Boy (`bigboy`) |
| `song_l.mid` | `song_l.py` | Hollow (`hollow`) |
| `song_m.mid` | `song_m.py` | Grex (`grex`) |
| `song_n.mid` | `song_n.py` | Don Dough (`zebra`) |
| `song_o.mid` | `song_o.py` | Folio (`folio`) |
| `song_p.mid` | `song_p.py` | Sawyer (`sawyer`) |
| `song_q.mid` | `song_q.py` | Timber (`timber`) |
| `song_r.mid` | `song_r.py` | Moo & Moon (`moo`) |
| `song_s.mid` | `song_s.py` | Boingo the Clown (`clown`) |
| `song_t.mid` | `song_t.py` | Ginger (`gingerbread`) |
| `song_u.mid` | `song_u.py` | Alfil (`alfil`) |
| `song_v.mid` | `song_v.py` | Hidden Boss: the score that phases 2, beaten and 3 are cut from (`recluse-phase2`, `recluse-beaten`, `recluse-phase3`; phases_v.py) |
| `song_v-loom.mid` | `song_v.py` | Hidden Boss: phase 2's long stare, as the game plays it (the start of `recluse-phase2-intro`) |
| `song_v-rage.mid` | `song_v.py` | Hidden Boss: his souring at the game's pace, to the drop (`recluse-phase3-intro`) |
| `song_w.mid` | `song_w.py` | Hidden Boss: his room and the fight with the child (`recluse-house`); also the loop while he talks (`recluse-beaten`) |
| `song_x.mid` | `song_x.py` | Chub & Chirp (`hopper`) |
| `song_y.mid` | `song_y.py` | Dash (`dash`) |
| `song_z.mid` | `song_z.py` | Puddles (`gardener`) |
| `song_ac.mid` | `song_ac.py` | Wrangler (`pig`) |
| `song_ad.mid` | `song_ad.py` | The town's theme (`town-loop`) |
| `song_af.mid` | `song_af.py` | Babur (`tiger`) |
| `song_ag.mid` | `song_ag.py` | Chandy (`chandy`) |
| `song_aj.mid` | `song_aj.py` | Birdie (`birdie`) |
| `song_aj-ult.mid` | `song_aj.py` | Birdie's ult, "the crossing" (`birdie-ult-intro`), then his theme |
| `song_an.mid` | `song_an.py` | The Battle Tower: its lobby and floor rooms (`tower`) |
| `song_ao.mid` | `song_ao.py` | Smudgy (`smudgy`) |
| `song_ap.mid` | `song_ap.py` | The Stranger (`stranger`, the choir version) |

## Not in the game

The trailer's two tracks and the songs written along the way (drafts and earlier takes).

| MIDI | Song file | What it is |
|---|---|---|
| `song_c.mid` | `song_c.py` | Song C (Eric, Nov 11, in place of track B): a 30-second loop in the style of an 8-bit action game's stage theme. |
| `song_d.mid` | `song_d.py` | Song D (Eric, Nov 11): a 30-second loop in the style of a 16-bit console RPG's main theme: heroic and adventurous. |
| `song_e.mid` | `song_e.py` | Song E (Eric, Nov 11, on Song D: "too upbeat and happy", "more battle style, start from scratch"): a 30-second loop |
| `song_f.mid` | `song_f.py` | Song F (Eric, Nov 11, on Song E: "revert back to the NES quality", "way too upbeat sounding"): a 30-second loop |
| `song_g.mid` | `song_g.py` | Song G (Eric, Nov 11, on Song F: "much much better, the intro is perfect, it sorta goes a little too cliche in the |
| `song_h.mid` | `song_h.py` | Song H (Eric, Nov 11): a desert, pyramid-style boss theme, a 30-second sample. "A few dull low pitch notes that |
| `song_i.mid` | `song_i.py` | Song I (Eric, Nov 11): a Christmas-style boss theme, a 30-second sample, with the season's usual instruments. |
| `song_j.mid` | `song_j.py` | Song J (Eric, Nov 11): Big Boy's theme, a 30-second sample in Song I's busy style: "toy blocks, wooden sound", |
| `song_aa.mid` | `song_aa.py` | Song AA (Eric, Nov 13): Wrangler the cowboy pig's first theme, shelved the same day: "The Wrangler one is good, and |
| `song_ab.mid` | `song_ab.py` | Song AB (Eric, Nov 13): Wrangler the cowboy pig's theme, the second one; not used: "The second one, I'm going to be |
| `song_ae.mid` | `song_ae.py` | Song AE (Eric, Nov 15): Babur's theme (the circus tiger), a loop of 2:45. "Here is the construction idea for the |
| `song_ah.mid` | `song_ah.py` | Song AH (Eric, Nov 16): a new theme for Folio, a loop of 2:40. "This is the write-up for Folio. Again, about 2 |
| `song_ai.mid` | `song_ai.py` | Song AI (Eric, Nov 16): a second new theme for Folio, a loop of 2:42. He passed on the city-pop one (song_ah.py: "I |
| `song_ak.mid` | `song_ak.py` | Song AK (Eric, Nov 18): the battle tower's music, a loop of exactly one minute. His brief: "a simple 1 minute |
| `song_al.mid` | `song_al.py` | Song AL (Eric, Nov 18): the battle tower's music, second go: a loop of exactly one minute that builds like the |
| `song_am.mid` | `song_am.py` | Song AM (Eric, Nov 19): the battle tower's music, third go: two minutes, a loop. The second go (song_al.py, one |
| `track_a.mid` | `track_a.py` | Track A, the chiptune (Eric's pick, Nov 10), extended and rearranged for the trailer's cut (timeline.py): the same |
| `track_b.mid` | `track_b.py` | Track B: a new, different song over the same cut (timeline.py), in the sound of a 16-bit console's adventure |
