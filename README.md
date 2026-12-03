# Weekly Cup mockups (phase 1, Dec 3, 2026)

Drawn in the real app from made-up data (branch `claude/weekly-tournament`, `?events=` / `?evbtn=`). The design:
`docs/ideas/weekly-tournament.md` on that branch. Phone 390 × 844 at 2x, computer 1440 × 900, light unless it says dark.

- 01 Home (phone): Boss Battle, Auto chess and Events side by side; Events shows the time left.
- 02 The pop-up (Eric's spec, Dec 3): the countdown to the millisecond, 1st prize as a pile of gold and the secret chest, Sign up, View all payouts.
- 03 The event's page before it starts: countdown, Register, prizes, how it works.
- 04 Who's in (the same page scrolled down; signed up).
- 05 The last 15 minutes: Check in.
- 06 Live: round 4 of 7, your game ready, the standings, your row pinned at the foot.
- 07 Live: between your games, the round's games with Watch.
- 08 The end: podium, your place, prizes (Checking until fair play's checks), final standings.
- 09 The pop-up while it runs (LIVE), dark.
- 10 Computer home: the live window features the event's final game; the Events card says LIVE.
- 11 Computer: the pop-up (signed up: "✓ You're in").
- 12 Computer: the event's page (signed up), who's in on the right.
- 13 Computer: live, the round's games and the standings side by side.
- 14 Computer: the end.
- 15 The Events card in each state (before, signed up, under an hour, check-in, live, nothing scheduled), 390 and 320 px, light and dark.
- 16 The pop-up, dark (phone).
- 17 Live, dark (phone).
- 18 Home on a 320 × 568 phone (under an hour to go).
- 19 The pop-up after View all payouts: the 8 places in the same box (the button reads Back).
- 20 The pop-up on a 320 × 568 phone.
- 21 Computer: the pop-up's payouts.

Measured: home's boxes (PLAY, Chess Town, the row, your card) are the same to the pixel as today's at 390 × 844, 360 × 640,
320 × 568, 1440 × 900 and 1280 × 720, in every state of the Events card.

## built/ (Phase 2, Dec 3: the real screens on the local server)

`phone-*` at 390 × 844, `desktop-*` at 1280 × 800, a test event with 10 players (the times read in UTC, the test browser's zone):
01 home's row, 02 the pop-up, 03 its payouts, 04 the event's page, 05 registered, 06 your game (Round 1 · Board 5, the first-move
countdown), 07 the end of a forfeit win (no rank slot), 08 the live page (standings, Round 1's games), 09 home with the card LIVE
(a computer's live window on board 1). The live page's "After round 0" in 08 now reads "Live, round 1", and its line says when the
next round comes (fixed after these stills).
