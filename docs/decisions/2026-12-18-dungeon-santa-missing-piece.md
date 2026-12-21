# Santa's missing piece is a scene in his intro, and he keeps no roster powers yet

Dec 18, 2026. Step 9 of the holiday dungeon (docs/briefs/holiday-dungeon.md); the director's order, Dec 18: each power its own PR.

**Decided.**

- The rules pick the pawn, the piece and the square before the first move, from the battle's seed. The app only shows them, so
  the server and a solo match agree.
- The scene plays in the intro, after his card and before "START!", where Big Boy's snack plays. A power on move 1 gets no held
  time after the intro, so a scene there would run under your first move.
- He keeps `powers: null` on the roster. A boss's opening already runs without roster powers, so this step adds no power ids and
  changes no list. What the screen needs travels as `NetBoss.missing`.
- The square passes `landRefused` and `hoopsGuard`: no check on either king, no mate in one, a position the engine plays.
  `landCheck` was not used: it refuses squares you attack, and Eric asked for random ("it'll be funnier that way").
- The piece that flies is the board's own art.

**Left for later.** Naughty and nice gives him roster powers and his own flag. His sounds are their own change.
