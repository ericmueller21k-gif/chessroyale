# The token maze, Eric's playtest, part 2 (Dec 19, 2026)

Eric, Dec 19, on his phone: "Need to be able to tap mini map to see where you've already been otherwise could get lost, also I think if
you have pawn selected keep it selected after you tap, some may wanna exhaust pawns and not keep tapping the token, another rule, pawns
can move 2 spaces if it's in a direction you didn't just move in."

- **The big map:** a tap on the minimap opens the whole maze you've seen (the same fog), you, your trail (every tile walked, kept with the
  run as `Run.trail`), the minions (beaten ones grey) and the presents (opened ones an outline), with a key. A tap anywhere or Close shuts it.
- **The pawn stays picked** after its move while it has a tile to go to; a move a minion stops clears it. Other pieces as before (the
  director's call).
- **The two-step:** a pawn goes one tile, or two in a line any of its ways but the way your last move's last step went (`Run.last`; a
  won fight's move counts, a lost one doesn't, since you go back). No move yet: two every way. Both tiles must be open, so it jumps nothing.
- Calls made here: the trail marks every tile walked (not only where moves ended), so the way you came reads as a line; a candy-cane trap
  doesn't change your last way. Old saves load with a trail where you stand and no last way. The server save (claude/dungeon-save) keeps
  only the fields it knows, so it should add `trail` and `last` when it lands.
