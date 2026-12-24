# Back into a match: its own page from the first frame (Dec 24, 2026)

- The layout watch (127 to 129, 136): a reload in a match showed the queue for up to a second, then a page with parts missing. A 1 v 1
  had no way back once the app opened at its front page.
- Now the device notes where the board, the panels and the side menu stood, and draws them on the way back, the board empty, with
  "Connecting…" (`match-wait.tsx`). Once a game has been on screen, this page never shows for it again.
- The device keeps a 1 v 1's code from its start to its end, a resign or a leave (`keptDuel`), and goes back into it from the front page (the account not loading: home).
  Of several games kept, the newest. If it ended meanwhile: plain home, no note.
- My calls: boxes noted from the real page, not a copy of each mode. Another window size or theme: the logo.
  Resigned, or away 2 minutes (`LEAVING.awayMs`): no such page.
- Nothing heard for 4 seconds (`LEAVING.wayOutMs`): a card says "Can't reach HunChess right now." with Home, which works as closing the
  app does: nothing is resigned.
- A 50 v 50 miss on a computer has the short words, "Missed: a safe pick (1 of 3)". The long ones ran under the chat.
- A call answered by something not ours says "Can't reach HunChess right now." (`postFor`).
