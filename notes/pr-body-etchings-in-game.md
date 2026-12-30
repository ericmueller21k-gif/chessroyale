Etchings show where people see them: once a game in the 1 v 1, on a tap, on profiles and on the end page (Eric, Dec 30, part B). `TRACKERS.enabled` stays off, so only admins see any of it.

**What changes for players (admins until launch)**
- Each worn etching, the forged ones too, pops once a game by its player's clock, the first time a move adds to it. Passing 100, 500 or a thousand pops again in gold. Both players see it. Your own has a soft sound.
- A pop never covers a word. Short of room it is the icon and the number. Shorter still, the rank fades out for those 3 seconds.
- A tap on a player's pawn shows everything they wear with its counts now. Any tap, a move or a new turn closes it, and that tap still counts on the board.
- On a profile, a worn item with etchings has the Locker's mark, and a tap shows them.
- The end page names the game's best count ("Pieces taken 92 +2"), or the round number it reached.

**Fixed on the way:** on a phone, the end page's etching line was missing after the first game since the page loaded. The profile was read again with the new counts before the line compared them. `account.ts` now keeps the counts from before.

**Calls**
- The "In game" label is gone, since every etching shows in games.
- At most 3 pops wait; the rest are dropped, round numbers first. A Transcendent's moves never pop.
- Forged etchings travel in a new optional field, `forged`, so older apps and servers work as before.
- At 360 px, a 16-letter name fills the strip, so no pop is drawn beside it.

**Checks changed (old → new); none guards a rule in `eric.md`**
- core pops: a second capture pops again → pops once a game, then only at round numbers.
- server: only the crate's etching is sent → the crate's in `etchings`, forged in `forged`; the test ladder strips both. New: a full load stays under 3 KB.
- e2e, an etching's name: "In game" under it → no "In game" anywhere.
- e2e, 1 v 1: every capture pops → once each, then 100 in gold; a tap closing the card does nothing else → it still counts on the board, and a move closes the card too.
- New e2e: the full card at 360 x 640 (at least 11 px), a pop never over a word, the round-number end line, the profile. New unit test: the end line after the profile is read again.

**Lane:** full (`full-e2e`), with a fresh review. Ran here: every typecheck, 249 unit tests, the 11 changed e2e runs on phone and computer, `@perf` (95% of frames within 16.7 ms), and a real game with etched items on both sides, phone against computer. Stills: `stills/etchings-in-game` at 03e2ae23a.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuVL5LnwyGZCMpBaoF
