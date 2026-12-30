Etchings show where people see them: once a game in the 1 v 1, on a tap, on profiles and on the end page (Eric, Dec 30, part B). `TRACKERS.enabled` stays off, so for now admins see it, and so does anyone playing an admin or opening an admin's profile.

**What changes for players (admins until launch)**
- Each worn etching, the forged ones too, pops once a game by its player's clock, the first time a move adds to it. Passing 100, 500 or a thousand pops again in gold. Both players see it. Your own has a soft sound.
- A pop never covers a word. Short of room it is the icon and the number. Shorter still, the rank fades out while pops show: 3.2 seconds for one, about 6.4 for two in a row and 9.6 for three.
- A tap on a player's pawn shows everything they wear with its counts now. Any tap, a move or a new turn closes it, and that tap still counts on the board, but never moves a piece picked up before the card opened. A double tap on the card does nothing to the board under it.
- On a profile, a worn item with etchings has the Locker's mark, and a tap shows them.
- The end page names the game's best count ("Pieces taken 92 +2"), or the round number it reached. A game too short for XP shows it too, if it added to an etching.
- A player in Focus mode sees no pop and no card, and their moves still count. The other player sees them as usual.

**Fixed on the way:** the end page compared your counts with ones kept on the page, so on a phone the line could be missing, and an earlier game's counts could be credited to this one. `GET /api/scoresheets?game=CODE` now answers what the server recorded for that game, for your own games only. No schema change.

**Calls**
- The "In game" label is gone, since every etching shows in games.
- At most 3 pops wait; the rest are dropped, round numbers first. A Transcendent's moves never pop.
- Forged etchings travel in a new optional field, `forged`, so older apps and servers work as before.
- At 360 px, no pop is drawn beside a 16-letter name, or a 12-letter one with a count like 123,457.

**Checks changed (old → new); none guards a rule in `eric.md`**
- core pops: a second capture pops again → pops once a game, then only at round numbers.
- server: only the crate's etching is sent → the crate's in `etchings`, forged in `forged`; the test ladder strips both. New: a full load stays under 3 KB.
- e2e, an etching's name: "In game" under it → no "In game" anywhere.
- e2e, 1 v 1: every capture pops → once each, then 100 in gold; a tap closing the card does nothing else → it still counts on the board, and a move closes the card too. Focus mode switched on in the middle of a game hides the pops → it changes nothing until the next game, as #1906 has it. New at its end: a win too short for XP shows the etching line.
- e2e, Focus mode's "nothing extra on screen" list: looked for `.ss-pop`, which is the end page's window → the pop itself and the card.
- New e2e: a whole game in Focus mode, the full card at 360 x 640 (at least 11 px), a pop never over a word, the round-number end line, the profile. New: the card switched between players, and taps on it and beside it with a piece picked up or a premove waiting.
- New unit tests: what one game added, by its code and only to its player; the end line shows that alone. Permissions table: `/api/scoresheets` → with its `?game=`.

**Lane:** full (`full-e2e`); reviewed twice, no blockers. Ran here with main (f9a924c1d) merged in: every typecheck, every unit test, the scoresheets and Focus mode e2e on phone and computer (19 of 19), and `@perf`: the pops hold 16.7 ms at the 95th percentile. One `@perf` test fails, "Chandy on a slow phone", at the same line on plain main too. Stills: `stills/etchings-in-game` at 03e2ae23a.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuVL5LnwyGZCMpBaoF
