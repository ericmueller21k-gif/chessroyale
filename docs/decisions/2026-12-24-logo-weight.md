# The front page's logo without the browser's fake bold (Dec 24, 2026)

- **The fault:** "Archivo Black" has one weight, 400. On the landing the logo sits in an `h1`, so it took 700 and the browser smeared the letters
  thicker: they touched, and the "e" nearly closed.
- **Now** `.fd-logo` asks for 400 itself, wherever it sits. Its ™ keeps its own 700. Home's logo was already right.
- Nothing moves: every box on the landing and on home is the same in all eight key sizes, light and dark.
- Other text with the same fault was listed for the director, and none of it was changed.
