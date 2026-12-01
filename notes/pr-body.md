# Our own move, capture and castling sounds: no PyChess audio left

**Eric, Dec 1** (after six rounds of listening, ours beside the old): "Yep, you got it now. Do letter A over B. A is the way to go. Good work."

## What changed (player-visible)
- **Move and capture defaults** are ours: `scripts/make-sounds.py` makes them from nothing. Byte for byte the files Eric picked on `stills/own-sounds` (sha256 `30caafa3…`, `c6e89b31…`); same length, loudness and byte size as before.
- **Castling** is the new move knock twice, at the old sound's timing (298 ms apart, the first 2.7 dB under) and loudness. **Eric has not heard it**: the old one was a deeper thud (mostly 200–500 Hz); ours is the brighter move knock.
- **The six "classic" variations** are regenerated from our defaults by `scripts/piece-sounds.py` (same pitch, EQ and decay steps). Picker ids and labels unchanged, so stored picks still work.
- **Removed:** `pychess-sounds-source.tar.gz`, `scripts/sounds-source.py`, PyChess's rows in `SOURCES.md`, its section in `licenses/third-party.txt`, the FAQ credit (now "made by HunChess"), code comments. `LICENSES.md`, `docs/areas/hub.md`, `ops.md`, `packages/chess/data/SOURCES.md` updated. Decision: `docs/decisions/2026-12-01-own-sounds.md`.

## Checked in the game's sound path (Chromium decode, then the 6 kHz low-pass)
Below 6 kHz the filter changes every band by 1 dB or less. Highs after the filter, dB against each sound's total (old → new): move 3–4 kHz −16 → −13, 4–6 kHz −22 → −17, 6–9 kHz −26 → −24; capture 3–4 kHz 5 → 6, 4–6 kHz 0 → 1, 6–9 kHz −13 → −14. The crispness and texture survive; nothing is dulled.

## Lane and tests
Targeted (sounds, credits, license notices; no logic). Ran: typecheck; all `packages/app` unit tests (224 files, 3,259 passed); `e2e/piece-sounds.spec.ts` and `e2e/sound.spec.ts` on phone (7 passed).

**Changed checks (old → new):**
- `piece-sounds.test.ts`: "the classics are PyChess's (GPL-3.0), credited" (5 tests: PyChess rows, GPL rows, notice, FAQ link, Oct 12 decision) → "the classics are ours" (4 tests: made by `make-sounds.py`, same byte sizes, variation rows, and no GPL or PyChess row, notice, credit or archive). The license regex no longer allows `GPL-3.0`.
- `sounds-source.test.ts`: removed with the archive it checked (3 tests).
- `piece-sounds.spec.ts`: "credited to PyChess (GPL-3.0), with the license served" → "credited as ours, and no PyChess credit or file is served".

## For the director
- **Handbook PR #1118** moves the FAQ credit to `packages/app/internal/faq-content.ts:1346` and repeats it in `docs/internal/handbook.md:767` and a comment at `src/handbook/content.ts:381`; whichever merges second needs those three lines changed, and `piece-sounds.test.ts` reads `src/faq/content.ts`.
- **Kenney's options were not re-leveled** (no pack here): the new defaults measure −19.98 / −20.61 dB by the script against the old −19.95 / −20.57. On this machine Kenney's files read about 0.4 dB under the defaults, as they did before this PR.
- `SOURCES.md` still says, once, that the replaced knocks were PyChess's and were only measured: history, not a credit.
