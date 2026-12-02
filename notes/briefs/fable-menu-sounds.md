# Fable: our own menu and equip sounds (Fable, high)

**Eric, Dec 2:** "the sound that I've told you has been bothering me. Like when you click items and you equip things, it's still too
obnoxious and sharp and loud. Now we just need to make our own sound ... I don't think we made that sound, right? That was from the
pack." He's right: `menuSelect`, `menuOpen` and `menuClose` (`packages/app/src/sound.ts`: `/sounds/menu/*.mp3`, credits in
`packages/app/public/sounds/menu/CREDITS.md`) come from Juhani Junkala's CC0 8-bit pack (`sfx_menu_select2`, `sfx_menu_move2`,
`sfx_menu_move4`). `menuSelect` plays in 23 places: tapping or equipping an item in the locker, the shop, the crates page, choosing a
God King command. It was already turned down 30% on Nov 27 (`docs/decisions/2026-11-27-quieter-select.md`) and still grates.

**Make our own**, built from scratch in code the way the game's chess sounds are (see how `sound.ts` synthesizes them and
`packages/app/test/boss-sounds-own.test.ts`; the Handbook's credits say every chess sound is built in code and nothing is copied).
What it should feel like: soft, short and warm, a satisfying little "tick" or felt "tock" with a touch of body, never a sharp square-wave
beep; quieter than a chess move; pleasant the 50th time in a row; fits a cozy pixel-art chess game. Three sounds: **select / equip**
(the one Eric hears most), **open** and **close** (a soft pair, close a little lower). Make **three candidates** for select (A, B, C,
clearly different: e.g. a soft wooden tap, a muted felt click with a little pitch drop, a gentle two-note chime) and one each for open and
close. Render each to a short WAV and push them with a one-page `README.md` to branch `stills/menu-sounds` (no code on main yet), so the
director can send them to Eric to pick, the way he picked the castle sound ("B is good"). Then, on branch `claude/menu-sounds` from
origin/main, wire the candidates behind one setting (A/B/C) with the current default A, replace the three sample files' use (delete the
mp3s and their CREDITS.md once nothing plays them), keep every place that plays them unchanged, and keep the loudness under a move's.
Typecheck; the sound unit tests (extend `boss-sounds-own.test.ts` or the matching test so these are checked as built in code);
`e2e/piece-sounds.spec.ts`-style check if one covers the menu sounds. PR body to `notes/pr-body.md`. Don't open PRs or wait on CI.
Commits end with only `Claude-Session: <your session URL>`. American English. Report in 4 lines.
