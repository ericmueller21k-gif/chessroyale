## Every sound ours: the God King's sounds and START! in code, the Stranger's theme without the sound bank, no Colosseum crowd

**Lane: targeted** (sound.ts and the service worker are shared; the Worker loses a route; no stored data). Brief:
`notes/briefs/own-sounds-all.md`. Listening, every round and Eric's picks: `stills/own-sounds-all`, `own-sounds-all/index.md`.

**What changed**
- **The Colosseum's crowd is gone** (Eric: "we can just pull the Coliseum crowd noise out completely"): the hour of ambience, `ambient.ts`,
  the gear's "Ambient crowd noise" row and its setting, `mediaGain`, the service worker's streaming exception, the Worker's Range code
  (`packages/server/src/ranged.ts`, its route and `run_worker_first` entry: it served only that file), `scripts/crowd-sounds.py`, the credit.
- **The unused queen gasp is gone** (silent since Oct 11), with `queenGasp` and its credit.
- **The God King's 11 CC0 cuts and START! are made in code** (`characters/god-king-made.ts`): summon, appear, bolt, hit, cut-in, and the
  Last Stand's leap, crash, 25 slashes, two grunts and groan. Each copies its old file's measured timing, pitch path and balance up to
  18 kHz, and is leveled to the old file as the game played it (A-weighted loudest 30 ms, within 0.1 dB). START! took four rounds; its
  hit is smooth noise with a short click. They're made ahead in the sound worker where they can play: the boss dock, the crate page,
  a search while browsing, the town, the Hidden Boss. The files, their credits, `sounds/banner/` and
  `scripts/god-king-last-stand-sounds.py` are deleted.
- **The Stranger's theme no longer uses FluidR3_GM:** the same 160 s loop and notes, its strings, flute, oboe, violin and bell made in
  code (no breath or noise layers), its voice and choir from a real singer's recordings (private, never in the repo). Made on
  `claude/stranger-own` (`ours.py`, `sung.py`, `song_ap.py <out> ours`); -16.6 LUFS like the old file and within about 1 dB of it in every
  8 s section and every band. FluidR3's notice is gone from `/licenses/third-party.txt`, the FAQ and `LICENSES.md`.
- **The line, word for word** (Eric: "Keep my line as written"), under the Handbook's title and as its credits' music line: "Every sound
  and every note of music in HunChess was made for the game by us, built in code or recorded ourselves. None of it was made with AI."
  The landing footer's copy is in #1225. Every audio file the app serves was checked: all ours, and the demo videos have no sound.
- Decision notes: `2026-12-03-no-colosseum-crowd.md`, `2026-12-03-no-queen-gasp.md`, `2026-12-03-own-god-king-sounds.md`,
  `2026-12-04-every-sound-ours.md`. Area pages: colosseum, god-king, bosses, hub.

**What players see:** the Colosseum is silent but for the pieces, and its gear has no crowd row. The God King and START! sound as
before (Eric approved each by ear), and so does the Stranger's theme, with a real singer's voice. The Handbook says every sound is ours.

**Checks changed (old → new), none guards a rule in eric.md:**
- `colosseum-sounds.test.ts`: the hour's format and streaming → the crowd's file, code, gear row, streaming and credit are gone.
- `colosseum.test.ts`: the ambient levels test removed.
- `e2e/colosseum.spec.ts`: the crowd row's levels, gains and Range requests → no crowd row and nothing fetched from `sounds/colosseum/`.
  The piece sounds and the no-cheer checks are kept.
- `ranged.test.ts` removed with `ranged.ts`.
- `god-king.test.ts`: the "can't" check is scoped to "can't". New: no God King or START! file or credit left; each made sound wired
  and warmed; finite at 24, 44.1 and 48 kHz; its old file's length; never near clipping.
- `handbook.test.ts`: "Music and chess sounds … No AI music generators" → the line in the credits and the intro; FluidR3_GM expected →
  no FluidR3, CC0 or royalty-free text in the licenses file.

**Tests:** typecheck green; the app's unit tests, 236 files and 3,376 tests, green before the Stranger commit; the touched ones (9
files, 224 tests) green after it. Not run locally: e2e (the sound and Colosseum specs). This PR touches shared files, so CI should run
the whole suite.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRv7vk3BvGLAZWUtcXn
