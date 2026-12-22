# Delta review: the reconnect fixes, #1630 (Opus, high, read-only)

Branch `claude/play-fixes-connection`. A first review at `f2915255` asked for three fixes. Read only what changed since then, without the
merges of main and of #1620: `git log --first-parent f2915255..dcb6794c`, and `notes/pr-body-play-fixes-connection.md` for what it claims.
You don't push, comment or change anything.
1. A failed account read answers 503 before the socket is taken, in the 50 v 50's, Squads', the parties' and the 1 v 1's rooms, and in
   Santa's prize and the Snowman's quest and wall. Can a real guest or a signed-out player now be locked out? Does each client try again at a
   calm pace, stop at some point, and never forget a seat or a party that is still open? Does a 503 storm (accounts down for five minutes,
   10,000 players) make it worse?
2. `pickHeard`: a pick the server has shown back never replaces another tab's. Two tabs, a reload, a pick changed twice while offline.
3. The 1 v 1's status: only a true or false `open` counts, 5 s timeout.
4. Could any of it lose a rank point, a seat, a prize or a coin, or give one twice?
Report to the director by send_message: MERGE, or FIX FIRST with each finding (file:line, how it goes wrong, the smallest fix), worst first.
