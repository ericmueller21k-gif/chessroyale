# Boss moments: the review's fixes (Nov 28, 2026)

The review of PR #1057 (`REVIEW.md` on `claude/boss-moments-review`), fixed at the cause:

- A strike is drawn as the figure is, in one place (`liveKingAttack`, kits.ts), for the board and the loss screen alike: Chandy's per
  rifle stage (`stages`: own frame and stand, muzzles 66/84/100 px), Armored Birdie's (`poweredAnim`). Call: Armored Birdie has only
  his idle drawn, so his strike is his idle with his front headlight blazing at the king (rays); Eric may want another.
- Birdie stands a square off (was 0.8) so his train rams the king and he sits back; the Stranger 0.8 (was 0.6), his fire blade swung
  out and his hand 3 px in. Both now pass the shared assault checks (`ASSAULTS`), which also caught Chandy's ten full shots louder
  than a move: now a shot, then its crackle, by turns.
- Birdie's ride out fits its 400 ms (every other frame, 60 to 70 ms each) with its toot only, heard out by the attack's end.
- Big Boy's defeat stays inside his rest reach (29 px): his tottering arm 4 px in (`totter`), the crash dust kept inside.
- No `kingAttack` lines for the three yet: Eric's call.
