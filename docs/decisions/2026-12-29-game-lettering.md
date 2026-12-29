# The game screens draw in our own letters (Dec 29, 2026)

Eric, on the picture of the 50 v 50 and an end page: "1, 2, 3, and 4 are fine." Home and the menus already used Archivo; the game screens used
whatever letters the device has.

- **One place:** `--face` on `:root` (`styles.css`). The few game rules that write a whole `font:` use `var(--face)` too.
- **Its own file, `archivo-game.woff2`** (35 KB, `scripts/build-game-font.py`): Archivo's letters with the line height the game screens were
  laid out in, and digits of one width. With Archivo's own shorter lines every row would have shrunk and moved what's under it. It's in the
  file because Safari can't set a line height for a font in CSS. Home and the menus keep `archivo.woff2`, so nothing moves there.
- **Loaded first:** `index.html` preloads it, and `main.tsx` waits for it (and for Russian's letters in Russian) before the first screen, for
  1.5 s at most (`LETTERS_WAIT_MS`). Until it lands, the device's letters show.
- **Unchanged:** the pixel font, the banners' face, characters' speech and subtitles, and the letters on the board's edge. Signs Archivo
  lacks (✓, ▶) still come from the device.
- **Kept in place:** Squads' names and rules and an end page's title on a phone are up to 1.5 px smaller, so they take the lines they
  took. The Russian trial's sentence is shorter. The vote cards' counts share one line. Buttons use `--face` too: a
  browser gives them Arial.
