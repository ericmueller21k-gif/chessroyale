# Fix main's red after our own sounds (#1122): two e2e checks leaned on the move's peak

Main's full run on a6c70319 failed `piece-sounds.spec.ts:100` (desktop) and `xp.spec.ts:153` (phone and desktop), both real.

## Cause
Our move knock is as loud as the PyChess one it replaced (mean −21.3 dBFS; loudest 30 ms −19.98 dB against −19.95) but less spiky: in the game it peaks at 0.49 where the old one peaked at 0.57 (1.3 dB lower). Two checks read a live peak:
- `xp.spec.ts` held the level-up's peak under half of *today's* move's peak (0.246; the level-up is 0.2465 to 0.2502).
- `piece-sounds.spec.ts` told the picker's options apart by peak, which leveling makes alike (Wooden tap 0.458, Classic deep 0.453).

## The call: no sound was re-leveled (no setting changed)
Beside a move, by loudness, the level-up and every other synthesized sound is where Eric heard it. Following the peak down (`END_SCREEN.levelUp.gain` 0.4 → 0.34, and the same for every boss's sounds) would have made them all 1.3 dB quieter against a knock that is no quieter. The reference the unit tests already use for "under half a move's" is fixed: `MOVE_PEAK` / `MOVE_MEAN_DB` in `characters/synth.ts`. Its comment now says so. `docs/decisions/2026-12-01-sound-reference.md`. **If you'd rather re-level, it is one number per sound; say so.**

## What changed
- `sound.ts`: the debug hook `measureSound` also returns `ms` (first to last audible sample) and `hz` (half the zero crossings per second). Debug only; nothing a player hears.
- No sound file and no setting changed.

## Changed checks (old → new)
- `xp.spec.ts:153`: level-up peak `< move.peak / 2` (live) → `< (MOVE_PEAK * 0.9) / 2` (the fixed reference, through the hook's 0.9 gain: 0.288). The loudness check beside it (`levelUp.rms < move.rms`, live) is unchanged.
- `piece-sounds.spec.ts`, "pick a move and a capture sound…":
  - Wooden tap picked: `|peak − classic.peak| > 0.02` → it is over 10 ms longer than the classic (56 ms against 38).
  - Castling with the tap: `|castle.peak − classicCastle.peak| > 0.01` → its span is over 50 ms longer than one tap and over 100 ms shorter than the classic castle (165 ms against 337); "the first tap's peak" (`< 0.01`) kept. New: the classic castle spans over 300 ms.
  - Classic deep picked: `|peak − tap.peak| > 0.01` → over 10 ms shorter than the tap, within 8 ms of the classic, and its `hz` under 0.9 of the classic's (667 against 852).

## Tests
`piece-sounds.spec.ts`, `sound.spec.ts`, `xp.spec.ts` on phone and desktop: 28 passed, 1 skipped (a phone-only or desktop-only test). Typecheck. `packages/app` unit tests: 225 files, 3,280 passed.
