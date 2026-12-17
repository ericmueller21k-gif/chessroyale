# The crate page, redesigned as a crate room (Dec 2, 2026)

Eric, on the director's mockup v2: "I really like this version ... a really good design." He asked to drop the description line and
"You have 8" (the Crates tab shows it), bring everything up into the space that frees, and "always reset when you get out of the page".

What changed: every crate's page (series, Mythic, boss, the Welcome Crate's) is a dark room in the crate's color with the crate on a lit
stage, a gold Open, a row per tier that opens to item tiles, and Colors and purity closed by default with nothing stored (this replaces
Nov 27's "opens by default, remembers closing").

Calls made:
- When Open is greyed, its reason sits under its label in the button, which keeps one height, so nothing moves.
- The bonus count ("(1 bonus)") moved to the crate's row in the Crates tab, since the page no longer says how many you hold.
- A Transcendent spin's tiles each show their chance, because those items aren't equally likely; a box's row says "each".
- Each boss crate's tint is chosen here (`BOSS_ROOM_TINT`); a new boss crate without one gets the series blue.
- The Welcome Crate's page gets the room and stage but keeps its rides list, since it has a single kind of prize.
- The bonus crate's odds paragraph sits in its own closed row, "Bonus crates · 25%", under the tiers (the director, on the stills:
  five lines of small print mid-page pushed Colors and purity to the screen's edge). The words are unchanged.
- At 360 × 740 the page fits closed with a smaller stage, Open and rows (only for windows under 760 px tall).
