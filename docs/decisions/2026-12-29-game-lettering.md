# The game screens draw in our own letters (Dec 29, 2026)

Eric, on the picture of the 50 v 50 and an end page: "1, 2, 3, and 4 are fine." Home and the menus already used Archivo; the game screens used
whatever letters the device has.

- **One place:** `--face` on `:root` (`styles.css`). The few rules that write a whole `font:` use `var(--face)`, and so do buttons, which a
  browser gives Arial.
- **Its own file, `archivo-game.woff2`** (`scripts/build-game-font.py`), so words keep the room they had. Archivo's 800 and 900 are up to 12%
  wider than a device's one bold, and scores and long names ran out of their places: here they draw as 700. It is 1% narrower, its line
  height is Arial's, and its digits have one width. Home and the menus keep `archivo.woff2`.
- **Loaded first:** `main.tsx` waits for it before the first screen, for 1.5 s at most (`LETTERS_WAIT_MS`), then shows the device's letters
  until it lands.
- **Scoreboard names** are drawn exactly as wide as worked out (`text-rendering`): some computers round each letter to a whole pixel.
- **Small fits:** the vote cards' counts share one line, points beside the chat are 11 px, and the Russian trial's sentence is shorter.
- **Unchanged:** the pixel font, the banners' face, characters' speech and subtitles, and the letters on the board's edge. Signs Archivo
  lacks (✓, ▶) still come from the device.
