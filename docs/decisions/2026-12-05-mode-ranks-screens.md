# 50 v 50's and Squads' ranks on screen (R2, Dec 5, 2026)

The design's PR 5 ([docs/ideas/mode-ranks.md](../ideas/mode-ranks.md), section 4), after #1252 put both ranks live (Eric: "Everything's
just ranked by default"). How it works: [hub.md](../areas/hub.md) and [ranked.md](../areas/ranked.md), "Mode ranks".

**Calls (the director or Eric can reverse any):**
1. **Home's "RANKED row's line"** is the line under your name: with 50 v 50 or Squads picked it reads that mode's rank, its name first
   ("50 v 50 · Gold II – 45"); with nothing or 1 v 1 picked, 1 v 1's as before. The panel under the row keeps its options. `/api/me` now
   carries `crowdRank`, `squadsRank` and `modeLeaves` (read beside the rest: the round-trip test still holds).
2. **The leave lock's warning** works as 1 v 1's: from `LEAVES.noteAt` marks in a mode, home's note says "Finish 50 v 50 matches to
   clear your leaves." and the line above PLAY says how many more leaves lock it ("2 more leaves lock 50 v 50 for 24 h"); locked, the line
   counts down and PLAY greys. 50 v 50 with bots is never locked. These modes have no delayed queue (#1252's call 3).
3. ~~**The in-match Leave and Resign confirms** are unchanged: the app doesn't know whether a lobby counts for the rank, and a wrong cost
   line is worse than none.~~ Replaced the same day by the follow-up: the lobby now says so, and Resign's confirm adds the cost
   ([2026-12-05-mode-ranks-screens-2.md](2026-12-05-mode-ranks-screens-2.md)).
4. **The podium's box** shows the change over the rank ("−6 RP" over "Gold II – 45"; "Placement" over "1 of 3"; "No change" over
   "Only bots"), one fixed width (100 px; 84 px to 400 px wide, where your row also tightens so "You · out at move N" stays whole from 360 px).
5. **Squads' line** sits under your squad's place on the knocked-out card and the results, there from the first frame. While the other
   squads are still being placed the server says `waiting`; the screen asks again every `MODE_RANK_WAIT.waitAskMs` (5 s) for at most
   its `waitMinutes` (15).
6. **The profile card's mode entries** use 1 v 1's layer: tier, RP, peak, then Matches, 1st places and Win rate (the share of 1st places).
   A mode whose rank isn't on the profile (resting, an older server) says "Not ranked right now" where "Coming soon" was.
7. **The ladder** has all three tabs live. It opens on the address's `?mode=` (kept on /ladder), else home's pick, else 1 v 1; Back from a
   profile returns to the tab it came from. A mode's columns are 1st places of matches in W – L's place, and Matches and 1st % on a computer.
8. **The players' Handbook** gains a rank line and a leaving line in each mode's section, every number from `MODE_RANKS` and `LEAVES`.
