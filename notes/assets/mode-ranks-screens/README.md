# Mode ranks on screen (R2): mockup stills (Dec 5)

Built on `claude/mode-ranks-screens` and shot from the real app; the server's answers are faked to show a ranked player
(`scripts/screen-stills/mode-ranks.spec.ts`). Phone 390 × 844 and laptop 1366 × 768 per screen.

- `home-crowd--*`: 50 v 50 picked. The line under your name reads "50 v 50 · Gold II – 45"; six leaves: "2 more leaves lock 50 v 50 for 24 h" above PLAY.
- `home-crowd-note--*`: the same with home's note ("Finish 50 v 50 matches to clear your leaves."), as 1 v 1 warns.
- `home-squads--*`: Squads picked, locked for leaving: "Too many leaves: Squads opens in 5:00:00", PLAY greyed.
- `profile-crowd--*`: the profile card on 50 v 50: tier, RP, peak, matches, 1st places, win rate; Recent rows with their RP.
- `ladder-crowd--*`: the ladder with 50 v 50 picked (`/ladder?mode=50v50`): 1st places of matches in W – L's place.
- `podium--*`: the 50 v 50 podium's rank box in your row: "−6 RP" over "Gold II – 45" (the box was "— RP · ranks soon").
