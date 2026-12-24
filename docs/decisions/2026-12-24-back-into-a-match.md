# Back into a match: its own page from the first frame (Dec 24, 2026)

- The layout watch (findings 127 to 129): a reload in a 50 v 50 or a raid showed the queue for up to a second, then a page with only the
  players' list. Squads, 1 v 1, auto chess and the tower's floors did much the same.
- Now the device notes where the board, the panels and the side menu stood. On the way back they are drawn there, the board empty, with
  "Connecting…" (`match-wait.tsx`), so nothing moves as the match arrives. The note says the game had begun, so its queue never shows.
- My calls: boxes noted from the real page, not a copy of each mode. The board is empty, as the position may be old. In a window of another
  size, or gone from light to dark, the logo shows. Resigned, or away 2 minutes (`LEAVING.awayMs`, the seat lost): no such page.
- No answer for 4 seconds (`LEAVING.wayOutMs`, as auto chess's Back): a card on the board says "Can't reach HunChess right now." with
  Home, which works as closing the app does. Nothing is resigned, and opening the app again comes back while the seat lasts.
- A 50 v 50 miss on a computer has the short words, "Missed: a safe pick (1 of 3)". The long ones ran under the chat.
- A call answered by something not ours says "Can't reach HunChess right now." too (`postFor`).
