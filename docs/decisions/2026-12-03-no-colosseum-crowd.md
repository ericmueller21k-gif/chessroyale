# No crowd noise in the Colosseum (Dec 3, 2026)

Eric: "we can just pull the Coliseum crowd noise out completely," so that every sound in HunChess is ours.

- Gone: the hour of arena ambience he supplied on Oct 31 (`sounds/colosseum/ambient.mp3`, its `CREDITS.md`, `scripts/crowd-sounds.py`),
  `colosseum/ambient.ts`, the gear's "Ambient crowd noise" row and its saved choice, `mediaGain` in `sound.ts`, the service worker's
  streaming exception and the Worker's Range answers (`packages/server/src/ranged.ts`, `run_worker_first`), which served only that file.
- The Colosseum keeps each floor move's piece sound. A saved `colosseum-ambient` choice in a browser is now unused and harmless.
