# 50 v 50's party, tested hard (Dec 30, 2026)

Branch `claude/party-crowd` at `0c674abbc` (from main `9484bd02`). Real browsers, each its own account, on the local server, with 16-letter
names and the widest items. Stills: branch `stills/party-crowd`.

## What I played

| Party | Others | Screens | How it went |
|---|---|---|---|
| 8 | bots | all 8 key sizes, light and dark | Whole game, won by checkmate at move 57: places 1, 3, 61, 89, 91, 92, 96, 100. The build before my fixes. |
| 5 | 2 strangers and bots | 7 key sizes | Whole game. One friend resigned, one closed the tab, one was cut 40th, two went out 12th and 13th. |
| 2 | bots | 2 phones | Whole game to the move limit. Both cut at move 14, both watched to the end. |
| 8 | - | all 8 key sizes, light and dark | The party's screen on the new build: full, and with the connection down. |
| 2 to 8 | bots | phone and computer | The people cases below, each its own short run. |

Every whole game: the party on one team, every screen with the same standings, no console errors, no errors in the server's log.

**People, all clean after the fixes:** a reload in the party, the search, the vote and the game; the connection lost for 5 s and 60 s, by a
member and by the leader, idle and searching; two going for the last place; leaving and coming back mid-search; find, cancel, find pressed
fast; everyone leaving at once; an invite taken from another page; play again twice.

**Pay, read from the database:** XP, crates, keys and quests were written for each member, the resigned one (none, before move 10) and the
one who closed the tab included. Friends in one party are not counted against each other for rank.

**Smoothness:** the leader's page does the same work a second with a full party as alone (158 and 156 ms), measured in the queue. In the
game with a full party it ran at 58 to 60 frames a second. I have no in-game number for a player alone: that run never reached a game.

## Found and fixed

1. With the leader's connection down the party's screen said nothing, and a tap on Find match was lost. It says "Connecting…" and greys it.
2. A party you had left could come back as your current one: the server's last word arrived after you left. Every kind of party had this.
3. Coming back from a match showed "1 / 8" and "the leader starts the search" for a moment. Your party is there at once.
4. A full party was told to tap + when there was no + left.
5. `/sizes` drew the queue and the 50 v 50 party without home's frame, so a computer's looked broken there. Players never saw it.
6. The ring on friends' seats in the cut (the director's yes) is the last commit. The decision note is in it too.

**The party remembered on the device** never pulls anyone back: it is only drawn until the server answers, and leaving, or finding the party
closed, forgets it. Unit tests hold both.

## For the director or Eric (not changed)

1. **The end page says your ranking didn't change when it did.** Any 50 v 50 with fewer than 30 real players, party or not. In the party of
   5's game the 50 v 50 rank moved by -16, +23, +32, 0 and -6, while the queue and the end page said "Unranked: fewer than 30 real players" and
   the end page showed no rank. The 30-player rule (`ranked()`, lobby.ts) and the rank's own rule (`countsForRanks`) disagree.
2. **No XP for people cut at the first cut.** XP needs 10 of your own turns. After a Random opening the first cut comes at 10, so one missed
   turn means none, and the page says "No XP: the game ended before move 10." to someone cut at move 14 of a 57-move game. Four of eight got it
   (some of their missed turns were my script's).
3. If the leader is cut early and finds a new match, friends still playing are left out of it, with nothing said. As designed.
4. Someone accepting an invite in the instant the search starts reads "That invite has lapsed." As designed.

## Not covered

- Real phones, and a match with 30 or more real people.
- The party of 8's whole game was not replayed on the new build; the party of 5 and of 2 were.
- The lead fix on `claude/party-tower`: at `caae92c11` the lead never passed when the leader didn't come back (`setAlarm(0)`). The leader
  coming back last worked. To be tried again on the tower helper's next version.
