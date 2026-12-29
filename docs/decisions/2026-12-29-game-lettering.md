# The game screens draw in our own letters (Dec 29, 2026)

Eric, on the picture of the 50 v 50 and an end page: "1, 2, 3, and 4 are fine." Home and the menus already used Archivo; the game screens used
whatever letters the device has.

- **One place:** `--face` on `:root` (`styles.css`). The few rules that write a whole `font:` use `var(--face)`, and so do buttons, which a
  browser gives Arial.
- **Its own file, `archivo-game.woff2`** (`scripts/build-game-font.py`), so words keep the room they had. Archivo's 800 and 900 are up to 12%
  wider than a device's one bold, and scores and long names ran out of their places: here they draw as 700. It is 1% narrower, its line
  height is Arial's, and its digits have one width. (Width 96 was tried. The 1 v 1's rank and a long name then both fit where a test expects
  the rank to give way.) Home and the menus keep `archivo.woff2`.
- **Loaded first:** `index.html` preloads it, and `main.tsx` waits for it before the first screen, for 1.5 s at most (`LETTERS_WAIT_MS`).
  Until it lands, the device's letters show.
- **Scoreboard names** are drawn exactly as wide as worked out (`text-rendering`): some computers round each letter to a whole pixel.
- **The vote cards' counts** share one line.
- **Unchanged:** the pixel font, the banners' face, characters' speech and subtitles, and the letters on the board's edge. Signs Archivo
  lacks (✓, ▶) still come from the device.
