# Coming back to a match, and playing on

A fresh play-through of the 50 v 50 and Squads (Dec 21) found these. The director's calls:

- **Back in a round:** the server sends it again with your own pick and who has moved (`round.back`), then your own judged moves (`myMoves`), never anyone else's. A pick, vote or Squads choice made as the connection dropped goes again.
- **"Reconnecting…" in every match:** the 1 v 1's reconnect and heartbeat are one module now (`link.ts`). The words take a line that's already there. It tries at once when the browser is back online, and its waits differ by chance, so a restarted server isn't met by everyone in the same moment.
- **Play again** in a public 50 v 50 queues again, or goes back to your party, as Squads' does.
- **A cut says who's really left:** "21 v 15 next". Who goes through is the same.
- **Your turn says "Your move."**, and after your third miss "Your move. Miss this one and you're out."
- **"Play on or start over?"** and the time vote close once everyone who can vote has. A turn of bots alone shows its 5 seconds, not "0 s".
