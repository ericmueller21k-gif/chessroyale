# The maze's one-off messages pop up in the middle of the screen (Dec 20, 2026)

Eric, Dec 20: "these kind of pop-ups where like when you open a present and stuff needs to be just like in the center of the screen. I
think the format can stay the same is fine, but yeah, it should be in the center. Maybe a bit boxier."

**What changed.** One-off news now shows as a card in the middle of the screen (`.dt-pop`): the line's dark see-through look, with more
padding, a 6 px corner, 16 px text. It fades in, stays and fades out over `DUNGEON_TOKENS.popMs` (2.3 s) and never takes a tap.

**Which messages are events** (the calls): a present opened (tokens, coal, a trick, the candy-cane trap), a piece picked up, a minion
beaten (with any tokens it gave), and the free roll when no lit piece could move. These stay in the line, because they explain where you
stand and you may need longer than 2.3 s: a lost fight, a run starting over, a meeting called off, and the golden present (its own card
already sits in the middle).

**The line under the title** keeps its place and shows its standing words ("Tap a token...") while the card shows, so the news isn't said
twice. A newer event replaces the card.

**Placement.** The true center clears your pawn (the camera keeps it at 72% down) in every key size, so there's no nudge.
