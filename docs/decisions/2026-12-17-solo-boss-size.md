# The boss keeps his size with teammates (Dec 17, 2026)

- **Eric:** "the boss size should not be changing on this screen. It should stay the same. It's based on the screen size." With two
  bots on his team, Folio was about half his size.
- **Cause:** `bossAlone` means a raid of one, so a Boss Battle party's battle took a crowd raid's screen: the scoreboard column instead of
  the boss's, and the dock's `dk-party` corner with fixed sizes (the boss 2x, your pawn and the God King 1x; on a phone, no stacking).
- **Fix:** `aloneFrame` (game.ts) gives that battle Boss alone's frame and sizes. The teammates stand behind your pawn, one each side at
  half its size, as on the stage's back platforms (`dk-team`). A tower party's floor and the Hidden Boss's room are unchanged.
- **Call:** a computer drops the party's scoreboard column, as Boss alone has none. The team's checks show over their pawns, and a
  phone keeps its Players tab. Details: [bosses.md](../areas/bosses.md).
