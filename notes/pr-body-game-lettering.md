**The game screens draw in our own letters (Archivo) instead of the device's** (Eric, Dec 29: "1, 2, 3, and 4 are fine"). Battles, the 50 v 50, the 1 v 1, Squads, Auto Chess and every end page.

**What players see**
- Names, clocks, points and lines in the same letters as home and the menus, on every device. Digits keep one width, so clocks and points don't wobble.
- Boards, figures, columns and boxes stay where they were. The pixel font, the banners' face, characters' speech and subtitles, and the letters on the board's edge are unchanged.
- Points in the scoreboard beside the chat on a phone are 11 px. The Russian guest trial's sentence is shorter. In Russian, the 1 v 1 vote's line is as wide as its panel.
- The three vote cards' counts always share one line. (One blurb is a line shorter on a phone now, and its count would have sat 14 px higher.)

**How**
- One place: `--face` on `:root` in `styles.css`. The game rules that write a whole `font:` use `var(--face)`, and so do buttons with no face of their own.
- A new 33 KB file, `archivo-game.woff2`, built by `scripts/build-game-font.py` from `@fontsource-variable/archivo` 6.0.1 (no new dependency; `LICENSE.md` has it). It is Archivo fitted to the room these screens had: 800 and 900 draw as 700 (a device's one bold is no wider at 900, and Archivo's ran scores and long names out of their places), 1% narrower, Arial's line height, digits of one width. Home and the menus keep `archivo.woff2`.
- Taken back, now that the file fits: the smaller sizes and line heights of Squads' names and rules and of an end page's title.
- Scoreboard names ask for exact widths (`text-rendering`): their size is worked out from their width, and GitHub's browser rounds each letter to a whole pixel.
- `index.html` preloads it and `main.tsx` waits for it before the first screen, for 1.5 s at most (`LETTERS_WAIT_MS` in settings). On a slower download the screen shows in the device's letters, and Archivo takes over when it lands.
- Signs Archivo lacks (✓, ▶) still come from the device.

**Changed checks:** none changed or removed. One new, in `front-door.spec.ts` (phone): with the letters' file held back, home still comes, and Archivo takes over once the file lands. It fails without the limit.

**Tested here** (in GitHub's letters unless it says otherwise)
- Whole, on both projects, 141 passed: `crowd-scoring`, `desktop-board`, `crowd`, `votes`, `squads-clocks`, `ranked-1v1`, `board-layout`, `boss-dock`, `boss-result`. All six failures of the last full run are among them. Three CSS lines came after (11 px points, the vote's line, 3 px of side room for "Some moves in this match couldn't be checked"); then the scoreboard, long-name and letters' file tests ran again, 9 passed.
- The languages guard on the touched screens, in GitHub's letters (32) and plain ones (23). Three misses were fixed; the fourth, Squads knocked out in French, was timing and passed five more times. The four screens ran again: all pass in both.
- 16 game screens at nine sizes against main: boards, columns and vote cards are the same. In GitHub's letters one Squads row on the end page takes a second line at 360 and 430 px; with exact widths, as phones draw, it doesn't.
- The widest numbers in 9 live screens at 8 sizes: every column holds its own.
- Typecheck, and the unit tests that read the styles, the letters or the languages (1,158 passed).
- From the first version, not repeated: a 50 v 50's first 20 s has main's frame rate.
- Not run here: the other e2e specs. This PR changes `styles.css`, so its run is the full suite.

Targeted lane, `full-e2e`. Stills: branch `stills/game-lettering`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrWWC9BFZauxun14qF
