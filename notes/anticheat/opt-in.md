# Extra checks: a 1 v 1 turned on by choice

**State, Jan 1: a design, nothing built or shown to Eric yet.** Lane: claude/opt-in-checks. His words: the end of `../briefs/anticheat-actor.md`.
Recommended: one check a game. The board goes back, you play the last moves again, and that leads straight into two fast moves each. Only the waiting table is measured. Every second and count below is my pick until helper B's numbers and real tries.

## 1a. Play it back (Eric's second version)
- **When:** once a game, at a random time between each side's 10th and 30th move, drawn on the server and never sent ahead. Not in Bullet, which is fast already. Only in a calm spot: no check, no capture just made, no draw offer, over a minute on both clocks.
- **Never as a move lands.** It starts 2 to 4 s into a turn. Otherwise you'd be asked for an opponent's move you haven't seen. If a move is already on its way, it is played and the check waits.
- **Start:** both clocks stop. One line says what to do, with a 3, 2, 1. The board cuts to the old position. It never steps back move by move, since that would show the answer.
- **How far:** 3 to 5 moves, counting each side's move as one. Eric's words could also mean 3 to 5 by each side, which is twice the work. I drew the short one; the try-out can have both.
- **Time:** 3 s a move plus 2 s, as one bar (4 moves: 14 s).
- **Wrong move:** the piece goes back, the right move is played for you, and you go on. Time up: the rest play themselves. Nothing is taken from your clock or your game.
- **Hidden until it ends:** move list, last-move marks, arrows, looking back, a waiting premove, and new chat lines. Captured pieces show the old position's.
- **Done first:** your board is covered until the other player is done, so nobody studies the position with the clocks stopped. Castling and promotion work as in play. Resign stays on.

## 1b. Fast moves (right after it, or alone)
- 2 each after a playback, 4 each alone. 3 s a move, shown in your clock's place. The big clocks stay stopped.
- **Seconds run out:** the move stays yours. You lose 5% of your starting time once (Blitz 5+3: 15 s), never going under 10 s, and your clock runs again. Never a loss, never a move made for you.
- Premoves work. Draw offers wait. Half a second of slack for the line. If a player's connection drops, the check ends for both at no cost, and we note that it happened.
- Focus mode: the same, in its one line. Both players get the same number.
- **Leave out each rush's first move when reading it:** an engine may already have that position.

## 2. Who it applies to
Simulated arrivals through our real pairing code, 10% of players with it on, no practice bots, a player gives up after 3 min. On = players with it on.

| Searches a minute | Rule | On: median wait / gave up | On: games with checks | Off: gave up |
|---|---|---|---|---|
| 1 | on meets only on | 16 s* / 59% | 100% | 4% |
| 1 | on first, anyone after 20 s | 21 s / 3% | 15% | 3% |
| 4 | on meets only on | 15 s* / 17% | 100% | 0% |
| 4 | on first, anyone after 20 s | 20 s / 0% | 24% | 0% |
| 15 | on meets only on | 10 s / 1% | 100% | 0% |
| 15 | on first, anyone after 20 s | 20 s / 0% | 46% | 0% |

*Only those who got a game, so these medians flatter. With one switch counting for both, waits don't change, but 10% of games played by people who left it off would have checks they didn't ask for (31% when 30% turn it on).

**My pick:** your rule, both have it on. They look for each other for 20 s, then may get an ordinary game, and the versus screen says which one it is. It reuses the wait new accounts already have. Cost: while few people are online, most of their games have no checks. Leaving it off is never held against anybody. Eric's 2000 is about Sublime; I'd offer it to everyone.

## 3. Side by side, and other ideas
| Check | Bother for an honest player | Hard for somebody copying by hand |
|---|---|---|
| Play it back | Low: about 20 s, nothing at stake | Medium: they made every move once too; the time may tell |
| Fast moves | Medium: real mistakes, both sides alike | High |
| Quick question | Lowest | Low: one look at the board answers it |
| **Playback, then fast moves** | Medium | Highest: another board that was stepped back must come forward first |

1. **A dealt opening:** both start from a level position a few moves in. Asks: no opening of your own. Shows: your own play from the first move, with little room for preparation, our first known weak spot. My next pick.
2. **After the game, play three of your own moves again,** 5 s each. Asks: 15 s, nothing during the game. Shows: whether you remember your own decisions.
3. **Who's better?** Clocks stopped, tap White, level or Black in 4 s. Shows: a feel for the position. Always right, far above your level, is a sign as well.
4. **Empty board:** the pieces vanish, tap where your opponent's queen was. Shows: whether you're looking at the game.
5. **Two moves, pick one** in 4 s, then play what you like. Shows: first instinct against your level.
6. **A fast finish:** from move 30 both have 30 s plus 1 s a move. Shows the same as fast moves, but everybody sees it coming.
7. **A one-minute rematch,** offered to both for a few coins. An ordinary game. Shows one person at two speeds.

## What it can't do
It misses a cheater who pays attention and plays fast moves alone, a program that reads the page (it even has the move list), and anyone who leaves it off. Honest people will fail it too: beginners, a distraction, moves played by premove, hands that can't move fast. One bad check is never proof: log only.

**Needed from helper B:** how much worse honest moves get at 2, 3 and 5 s, and how many 2-move and 4-move rushes tell a 1400 from a 2200. For the playback nobody has numbers, so the try-out records right or wrong and the time per move on the device.
