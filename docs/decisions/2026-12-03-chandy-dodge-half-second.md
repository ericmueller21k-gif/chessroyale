# Chandy's Dodge: half a second more to react (Dec 3, 2026)

Eric, Dec 3, on the bosses audit's finding that a mate followed by no input loses the Dodge 193 times in 200: "No you gotta dodge his
shit no matter what, but it's a bit tough now, we should just add half a second to the reaction".

- The Dodge stays mandatory after a mate (no input is still a random square).
- Each round's vote is 3.5 s (settings.ts, `chandy.dodgeVoteMs`; was 3 s). The teleports keep their times, so the last one now comes 1.7 s before the
  vote closes (was 1.2 s): the half second is all reaction time. The whole Dodge is about 1.5 s longer.
- Changed checks: `chandy.test.ts` "3000" → 3500 (two checks), the last teleport's "1.2 s" → 1.7 s (two checks) and the whole
  Dodge's 28,050 ms → 29,550 ms (lost in round 3: 31,550 → 33,050). Light lane.
