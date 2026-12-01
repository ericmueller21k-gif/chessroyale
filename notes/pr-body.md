# Every chess sound is ours: our own move, capture and castling knocks; no PyChess, no Kenney; and no Colosseum cheer

**Eric, Dec 1**, on our knocks beside the old: "Yep, you got it now. Do letter A over B. A is the way to go. Good work." On the cheer: "I actually don't even want that cheering sound in the Coliseum anyway. It's just obnoxious after testing it."

## What changed (player-visible)
- **Move and capture defaults** are ours, made from nothing by `scripts/make-sounds.py`: byte for byte the files Eric picked on `stills/own-sounds` (sha256 `30caafa3…`, `c6e89b31…`); same length, loudness and byte size as before.
- **Castling** is two brighter, harder knocks at the old sound's timing (298 ms apart, the first 2.7 dB under) and loudness: **Eric's pick of three** beside the old one ("B is good"), after the move knock twice sounded "like a muffled knock". Byte for byte `castle-b.mp3` on `stills/own-sounds`.
- **The six "classic" variations** are regenerated from our defaults (`scripts/piece-sounds.py`, same pitch, EQ and decay steps).
- **The picker is 5 moves and 4 captures** (was 9 and 9): Kenney's nine CC0 options are removed, not remade (Eric hasn't heard remakes). A saved pick of a removed option plays the default. Kept ids and labels are unchanged.
- **The Colosseum:** a queen taken plays no cheer. The crowd's jump, the capture sound and the ambient crowd are as before.
- **Credits:** PyChess (GPL-3.0) and Gregor Quendel (CC BY 4.0) are gone from the FAQ, `licenses/third-party.txt`, `SOURCES.md` / `CREDITS.md` and `LICENSES.md`, with `pychess-sounds-source.tar.gz`, `cheer.mp3` and `scripts/sounds-source.py`. Decisions: `docs/decisions/2026-12-01-own-sounds.md`, `…-no-colosseum-cheer.md`.

## The chess sound files left (9), each ours
`sounds/move.mp3`, `capture.mp3`, `castle.mp3` (`make-sounds.py`); `sounds/pieces/move-classic-{light,deep,soft}.mp3`, `capture-classic-{light,deep,soft}.mp3`, `move-wood-tap.mp3` (`piece-sounds.py`). All synthesized in code; no samples or recordings.

## Checked in the game's sound path (Chromium decode, then the 6 kHz low-pass)
Below 6 kHz the filter moves every band 1 dB or less. Highs after it, dB against each sound's total (old → new): move 3–4 kHz −16 → −13, 4–6 kHz −22 → −17, 6–9 kHz −26 → −24; capture 5 → 6, 0 → 1, −13 → −14. Nothing is dulled. (A measured spectrum, not a recording of a match.)

## Lane and tests
Targeted. Ran: typecheck; all `packages/app` and `packages/server` unit tests (337 files, 5,018 passed); on phone `e2e/piece-sounds.spec.ts` (5), `e2e/sound.spec.ts` (2), and `colosseum.spec.ts`'s sound test (1): all passed.

**Changed checks (old → new):**
- `piece-sounds.test.ts`: "the classics are PyChess's (GPL-3.0), credited" (5 tests) → "the classics are ours" (4: made by `make-sounds.py`, same byte sizes, variation rows, and no GPL, PyChess, Kenney or CC0 row, notice, credit or archive). Options: 9 each → 5 and 4; allowed licenses `CC0 | Ours | GPL-3.0` → `Ours` only; "every wood pick since is kept" → ours kept, the nine removed ids read as the default.
- `sounds-source.test.ts`: removed with the archive (3 tests).
- `colosseum-sounds.test.ts`: "the cheer (CC BY 4.0) is credited…" → "no cheer: its file, sound and credit are gone; the ambience's source stays".
- `piece-sounds.spec.ts`: "credited to PyChess (GPL-3.0), with the license served" → "credited as ours, and no PyChess credit or file is served"; picks use Classic deep / Classic soft double / Classic deep double instead of Ringing wood / Double knock / Big wood; counts 9, 9, 18 → 5, 4, 9.
- `colosseum.spec.ts`: `jump()` logs `colosseumCheer:running` → logs no cheer and fetches no cheer file.

## After merging main (#1118 the Handbook, #1119 our own pieces)
- **The Handbook's credits line** is now: "**Music and chess sounds:** all original, made for HunChess. Every theme is written note by note, and every chess sound is built from scratch in code. No AI music generators, and nothing copied from anyone else's music." (`handbook.test.ts`: "No AI music or sound generators were used." → that line's two halves; its notice list no longer expects "PyChess", the tarball path, "Gregor Quendel", "CC BY 4.0"; #1119's no-Burnett checks kept.)
- The internal handbook (`internal/faq-content.ts`, `docs/internal/handbook.md`): pieces ours (#1119's line), sounds ours, no cheer. The two sound tests read the moved file; `piece-sounds.spec.ts`'s credit test reads `/handbook#hb-credits`.
- Re-ran on the merged tree: typecheck; `packages/app` unit tests (225 files, 3,280 passed); on phone `piece-sounds.spec.ts` and `handbook.spec.ts` (8 passed).

## For the director
- `npm run handbook:internal` rewrites four unrelated list lines of `docs/internal/handbook.md` on main (its committed copy is slightly stale); I changed only the two credit lines by hand.
- `SOURCES.md` still says, as history, that the replaced knocks were PyChess's (only measured) and that Kenney's nine were removed.
