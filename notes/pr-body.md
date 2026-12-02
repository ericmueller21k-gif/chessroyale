Our own menu sounds: select, open and close made in code

Eric, Dec 2: "it's still too obnoxious and sharp and loud. Now we just need to make our own sound ... That was from the pack."

## What changed for players
- Tapping or equipping an item (the locker, the shop, the crates page) and choosing a God King command plays a short synth cursor
  blip, two notes stepping up, instead of the pack's 8-bit beep. A page or his menu opening and closing plays a soft square note
  sliding up an octave, and down one a little lower.
- Eric, of a first round of wooden taps and a chime: "those sounds are terrible. They should sound more synthy, like more of the Final
  Fantasy style menu selection, just become our own." These are in that style and written from nothing: no game's sound was copied.
- Against his first complaint: the select lasts about 60 ms (the old one 283), has no harmonic above 6 kHz, and by the ear's weighting
  is about 2 dB under a move's knock (the old one was 4.6 dB over). Open and close are about 3.5 dB under.
- Every place that plays the three sounds is unchanged (`menuSelect`, `menuOpen`, `menuClose` keep their names).

## How
- `packages/app/src/menu-sounds.ts`: three select candidates (D a two-note square blip, E a pulse ding, F a short FM bell), open and
  close, built from band-limited waves and played through the bosses' sound table and cache.
- One setting, `MENU_SOUND` in settings.ts: `select: "D"` (D until Eric picks: the candidates are on `stills/menu-sounds`, folder
  `menu-sounds/v2/`, with `listen.html`) and `level: 1` (all three louder or softer with one number).
- The three pack files and `sounds/menu/CREDITS.md` are deleted; LICENSES.md, `sounds/SOURCES.md`, the God King area page and
  `e2e/areas.json` (the new file joins "sounds") follow. Decision: `docs/decisions/2026-12-02-own-menu-sounds.md`.

## Checks
- New, in `packages/app/test/boss-sounds-own.test.ts` ("the menu sounds are made in code"): the three names play no file and are made
  by `menu-sounds.ts`; the pack's folder is gone; the setting picks D, E or F; each sound's peak is under a third of a move's, its
  loudest 30 ms and mean level under a move's, its pitch between 600 and 2,400 Hz, its length at most 100 ms.
- `boss-sounds-finite.test.ts` now covers the three (it reads the MAKE table). No check changed or removed.
- Run here: `npm run typecheck` green; the unit tests for sounds, the handbook and the CI selection green. No e2e spec
  covers the menu sounds, and none was run locally: CI runs the "sounds" area's specs.

Lane: targeted (a new synth module wired into `sound.ts`; no rules, no stored data).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvns3shJxetj2ad4jh
