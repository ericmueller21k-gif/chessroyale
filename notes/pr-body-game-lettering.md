**The game screens draw in our own letters (Archivo) instead of the device's** (Eric, Dec 29: "1, 2, 3, and 4 are fine"). Battles, the 50 v 50, the 1 v 1, Squads, Auto Chess and every end page.

**What players see**
- Names, clocks, points and lines in the same letters as home and the menus, on every device. Digits keep one width, so clocks and points don't wobble.
- Boards, figures, columns and boxes stay where they were. The pixel font, the banners' face, characters' speech and subtitles, and the letters on the board's edge are unchanged.
- Three texts are a little smaller so they take the lines they took: Squads' names (12 to 11.5 px), a Squads round's rules (12 to 11.5 px) and an end page's title on a phone (24 to 22.5 px).
- The Russian guest trial's sentence is shorter. In Russian, the 1 v 1 vote's line is as wide as its panel.
- The three vote cards' counts always share one line. (One blurb is a line shorter on a phone now, and its count would have sat 14 px higher.)

**How**
- One place: `--face` on `:root` in `styles.css`. The game rules that write a whole `font:` use `var(--face)`, and so do buttons with no face of their own.
- A new 35 KB file, `archivo-game.woff2`, built by `scripts/build-game-font.py`: Archivo's letters with the line height the game screens were laid out in. Home and the menus keep `archivo.woff2`.
- `index.html` preloads it and `main.tsx` waits for it before the first screen, for 1.5 s at most (`LETTERS_WAIT_MS` in settings). On a slower download the screen shows in the device's letters, and Archivo takes over when it lands.
- Signs Archivo lacks (✓, ▶) still come from the device.

**Changed checks:** none changed or removed. One new, in `front-door.spec.ts` (phone): with the letters' file held back, home still comes, and Archivo takes over once the file lands. It fails without the limit.

**Tested here**
- 26 game screens at the eight key sizes and 1536 x 730, measured on main and on this branch, 234 pages each. The boss battle's and the 50 v 50's boards match to the pixel. What still differs is under 3 px (the Tower's climb-over icons, the Squads end page on a tablet).
- The languages guard, all 86 tests, in GitHub's letters and in plain ones. Each miss was fixed or wasn't about letters. After the fixes the touched screens ran again: 19 passed in GitHub's letters, 17 of 18 in plain ones. The miss, the Weekly Cup, passed on its own: home's chat box had its "turn on chat" button in English and was still blank in German, where the account hadn't loaded yet.
- A 50 v 50's first 20 s, two runs each: main and this branch both have a 16.7 ms median frame and one frame over 34 ms.
- Typecheck and the unit tests that read the styles, the page and the languages (34 files, 492 tests, before the last CSS line, the wait's limit and the last merge of main; typecheck again after them).
- On a phone, `votes.spec.ts` (5 tests) and `squads-clocks.spec.ts` passed, before those too. Three `front-door.spec.ts` tests passed on the final build.
- Not run here: the other e2e specs. This PR changes `styles.css`, so its run is the full suite.

Targeted lane, `full-e2e`. Stills: branch `stills/game-lettering`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrWWC9BFZauxun14qF
