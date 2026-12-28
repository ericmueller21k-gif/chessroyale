# The champion's finisher in 1 v 1: a video first

Eric (Dec 28): "definitely we can start with the 1v1 and the lose one … whatever you think. Something good, something cool." The Boss Battle's part is #1875 (read `docs/decisions/2026-12-28-champion-finisher.md` and `Finisher.tsx` on that branch). This job is a **mockup in the real screens, for a video to Eric**. It never merges.

**Why not the same as a boss's page:** a played 1 v 1's end page (`screens/Duel.tsx`, `DuelEndPage`; scenes `duel-win`, `duel-loss`) has no figures and no free room: words, RP, XP, coins, quests, buttons, then the board. Nothing may cover words, numbers or buttons, and nothing may move.

**The idea to film:** the winner's champion does it on the final board, to the losing king.
- He drops in from above onto the board beside the losing king, hits him three times with his own attack, the king tips over on the third, he cheers and leaves by the top. About 3 to 4 s. His size: about 1.6 squares wide, whole on the board at any corner; he stands on the side with more room.
- **Computer:** the board is beside the end page's words already, so it plays there as the page shows. Nothing waits.
- **Phone:** the board is under the fold on the end page. Film the way that reads best and say why, out of: (a) on the board where the game ended, before the end page, any tap going straight to the page; (b) on the end page's own board without moving the page. Find out first how long the phone holds the final position today, and count what (a) adds.
- Both players see the winner's champion, so film the loser's side too.
- Ends without a mate: a resignation or lost on time plays the same (the king tips over). A draw or a called-off game: nothing.

**Mock only:** made-up champion and color by the scene's address (`&who=&chroma=`), as #1875's scenes do. No protocol, no server.

**Send the director:** three clips with no sound: phone win (Ninja), phone loss (the other player's Pearl Turtle), computer win (Inferno God Queen; 1886x959, the whole page). Stills of a king in a corner and on the edge. The seconds each adds before the end page. Then a list, by file and line, of what the real build needs: how the winner's champion, color and primary/secondary choice reach the other player and a town watcher (read on the server from the account, never from the device's word; an optional field, so an older page is fine), bots' games, a champion's file not loaded, reduced motion, a rematch or leaving mid-way, the review arrows on the board.

Branch `claude/finisher-1v1-mock`, started from `claude/champion-finisher`. Pictures and clips on `stills/finisher-1v1`. About an hour.
