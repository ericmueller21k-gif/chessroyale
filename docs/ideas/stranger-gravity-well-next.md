# Gravity Well: what is left after round 2 (Dec 10)

Round 1 built the rules, round 2 the look. How it works now: `docs/areas/bosses.md` ("Gravity Well's scene"); the calls:
`docs/decisions/2026-12-10-stranger-gravity-well.md` and `2026-12-10-stranger-gravity-well-look.md`.

- **Eric's look at it.** The stills and GIFs are on branch `claude/director-notes`, `notes/assets/gravity-well/round2/`, with a sheet
  beside his storm. To change the art: `scripts/well-art/render.py` (the dome's lines, wisps and palette are numbers at its top),
  then pack; the beats are `WELL_SCENE`, the pull's feel `WELL_PULL`.
- **His line** for it is a placeholder (`STRANGER_WELL_LINES`).
- **Its sounds** are synthesized pulses (`stranger-sounds.ts`, the `well*` names) that nobody has listened to yet. Eric said he may
  make one himself; a recording of them at the scene's beats is with the stills (`gravity-well-sounds.wav`).
- **Not simulated:** how the well changes his floors' win rates. One raid sim at one setting if the director wants it.
- **The e2e has no seed switch,** so a run can meet a well that moves nothing; its pulled-piece checks then have nothing to look at.
  A `seed=` test switch for a solo boss battle would make it check a pull every run.
