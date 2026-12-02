The God King's Last Stand warning is now ours, made in code, at half the old alarm's loudness (Eric, Dec 2: "turn it to about half of
the volume it is now"; then "W4 is good"). Samples: branch `stills/gk-warn-sound`, `gk-warn-sound/`.

**What changed**
- `gkWarn` plays `godKingSound("warn")` (`characters/god-king-sounds.ts`), made ahead in the sound worker's table like his "can't". It
  copies the old CC0 alarm (four beeps warbling 1,000/880 Hz over an impact) with nothing above 6 kHz, 6 dB quieter by A-weighted
  loudness and by LUFS, a little under a move's knock.
- `warn.mp3`, its `CREDITS.md` row and its step in `scripts/god-king-last-stand-sounds.py` are removed.
- New setting `GOD_KING_WARN` (`sound: "W4"`, `level: 1`) in settings.ts.
- `docs/areas/god-king.md` and `docs/decisions/2026-12-02-own-god-king-warning.md`.

**Player-visible:** the Last Stand warning sounds like before but softer and less shrill.

**Checks changed (old → new)**
- `god-king.test.ts`, his "can't" test: looped over every God King sound → loops over every one but `warn` (the warning is 0.43 s, past
  the "can't" test's 0.35 s, and has its own checks).
- `god-king.test.ts`, new "his Last Stand warning is made in code" (4 tests): no file or credit left and the same table as the bosses';
  the old alarm's shape (four beeps, 1,000/880/1,000 Hz); nothing above 6 kHz (50 dB under the tone); peak under half a move's,
  loudest 30 ms and mean under a move's.
- No guard test in `docs/rules/eric.md` touched.

**Lane:** targeted. Unit: `god-king.test.ts`, `boss-sounds-own`, `boss-sounds-finite`, `colosseum-sounds`, `handbook` pass; typecheck
passes. The e2e run picks the sound and boss specs (`sound.spec.ts`, `recluse.spec.ts`, the boss smoke and others) from the changed
paths.
