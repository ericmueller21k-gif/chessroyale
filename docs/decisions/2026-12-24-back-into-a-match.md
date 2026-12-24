# Back into a match: its own page from the first frame (Dec 24, 2026)

- The layout watch (findings 127 to 129): a reload in a 50 v 50 or a raid showed the queue for up to a second, then a page with only the
  players' list. Squads, 1 v 1, auto chess and the tower's floors did the same in their own ways.
- Now the device notes where the board and the panels stood. On the way back they are drawn there, the board empty, with "Connecting…"
  (`match-wait.tsx`), so nothing moves when the match arrives. The note also says the game had begun, so its queue never shows.
- My calls: boxes noted from the real page, not a drawn copy of each mode (one small file for six modes). The board is empty because the
  position may be old. In a window of another size the logo shows. After 2 minutes (`LEAVING.awayMs`, when the seat is lost) it's as before.
- Auto chess still shows its start page, with Back, after 4 seconds without an answer.
- A call answered by something that isn't ours says "Can't reach HunChess right now." with the rest of that line (`postFor`).
