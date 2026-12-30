Etchings show where people see them: once a game in the 1 v 1, on a tap, on profiles and on the end page (Eric, Dec 30, part B). `TRACKERS.enabled` stays off, so for now admins see it, and so does anyone playing an admin or opening an admin's profile.

**What changes for players (admins until launch)**
- Each worn etching, the forged ones too, pops once a game by its player's clock, the first time a move adds to it. Passing 100, 500 or a thousand pops again in gold. Both players see it. Your own has a soft sound.
- A pop never covers a word. It sits between the name and the pieces taken (#1939). Short of room, the rank fades out so the pop keeps its words. Shorter still, it is the icon and the number, and last it lies over the pieces, by the clock. The rank is gone while pops show: 3.2 seconds for one, about 6.4 for two in a row and 9.6 for three.
- A tap on a player's pawn shows everything they wear with its counts now. Any tap, a move or a new turn closes it, and that tap still counts on the board, but never moves a piece picked up before the card opened. A double tap on the card does nothing to the board under it.
- On a profile, a worn item with etchings has the Inventory's mark, and a tap shows them.
- The end page names the game's best count ("Pieces taken 92 +2"), or the round number it reached. A game too short for XP shows it too, if it added to an etching. The line is as wide as the quest box in every language, and never under 11 px.
- A player in Focus mode sees no pop and no card, and their moves still count. The other player sees them as usual.

**Fixed on the way:** the end page compared your counts with ones kept on the page, so on a phone the line could be missing, and an earlier game's counts could be credited to this one. `GET /api/scoresheets?game=CODE` now answers what the server recorded for that game, for your own games only. No schema change.

**Calls**
- The "In game" label is gone, since every etching shows in games.
- At most 3 pops wait; the rest are dropped, round numbers first. A Transcendent's moves never pop.
- Forged etchings travel in a new optional field, `forged`, so older apps and servers work as before.

**Checks changed (old → new); none guards a rule in `eric.md`**
- core pops: a second capture pops again → pops once a game, then only at round numbers.
- server: only the crate's etching is sent → the crate's in `etchings`, forged in `forged`; the test ladder strips both. New: a full load stays under 3 KB.
- e2e, an etching's name: "In game" under it → no "In game" anywhere. The crate's reveal card (`crate-banner.spec.ts`): "In game" beside the longest name at every key size → that check is gone with the label; every name is still checked whole.
- From #1938, closed in favor of this one: the held bonus crate's test runs at 320 x 568 → 360 x 640, the smallest real size. Its "+2" check is in the 1 v 1 test here.
- e2e, 1 v 1: every capture pops → once each, then 100 in gold; a tap closing the card does nothing else → it still counts on the board, and a move closes the card too. Focus mode switched on in the middle of a game hides the pops → it changes nothing until the next game, as #1906 has it. Its end: a game of 8 more moves with counts raised by a stand-in answer, then Back → a win too short for XP, the server's own "+2", then Back. From #1949, merged in: its 8 extra moves and raised counts before Back on the end page → the short win above, with its own `historyGo` for every Back. The Focus mode game checks the same after the card is switched between the two players.
- e2e, Focus mode's "nothing extra on screen" list: looked for `.ss-pop`, which is the end page's window → the pop itself and the card.
- New e2e: a whole game in Focus mode, the full card at 360 x 640 (at least 11 px), a pop never over a word, the round-number end line, the profile. New: the card switched between players, and taps on it and beside it with a piece picked up or a premove waiting.
- New e2e: a pop up before its Russian letters are in is measured again as they land. They are wider (142 px, then 177) and covered the end of the rank by 29 px.
- e2e from #1939, a pop at every key size: also covers no word, the rank and its emblem included. Its scene with every piece taken starts its counts so the last captures pass 2,000, since a late capture no longer pops by itself.
- The profile test here also checks that the mark is in the picture's bottom left corner: #1945 moved the Inventory's own mark, which would have moved this one too.
- New e2e: Back closes a worn item's etchings on a profile, on the profile's own page and over a game, and what's under them stays.
- New unit tests: what one game added, by its code and only to its player; the end line shows that alone. Permissions table: `/api/scoresheets` → with its `?game=`.

**Lane:** full (`full-e2e`); reviewed twice with no blockers, before #1939, #1945 and #1949 were merged in. Ran here on 67cb95d4d, with main (d4974d79d) in: every typecheck, every unit test (13,098 pass, 6 skipped), the scoresheets e2e on phone and computer (20 of 20) and the languages guard on the end page's etchings, both with GitHub's letters and with the container's. Before #1945: Focus mode (17 of 17) and the 1 v 1's rank and strip tests (33). Before #1949: `@perf` for the pops, 5 runs, 16.8 ms at the 95th percentile, longest frame 100 to 150 ms. Looked at by eye in every key size, light and dark. Stills: `stills/etchings-in-game` at cda44fd00, before the end line's new width.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuVL5LnwyGZCMpBaoF
