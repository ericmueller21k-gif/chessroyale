# Party test: Boss Battle (Dec 30)

Branch `claude/party-boss`, `f183e2b08`. Stills: `stills/party-boss`.
Only solo's party of two bots can be reached: friends play together in the Battle Tower. As you said, the live route wasn't tested.
All on a local server in a computer's browser, with wide items and a 16-letter name.

| Played | How it went |
|---|---|
| All 22 bosses with two bots | No page errors, nothing outside the window; powers and ults clear of the three pawns. 17 on phone and laptop with the picks fix, Folio on four sizes; Ginger, Boingo, Grex and Hollow only before the fixes, in a shorter run |
| 8 sizes: select, battle (light and dark, 0 to 2 bots), end page (light) | One look fixed (the sliders), the rest listed below |
| A win by mate (phone, 47 turns), a loss by mate (laptop, 30 turns) | To the end page |
| A win, a loss, a draw and a loss on time by the test hook, then Play again twice | The bots come back, a fresh 10:00 |
| Pay | A win with bots after 3 minutes: +30 XP, 5 coins, 2 "finish games" quests, no boss win counted. A 1-minute win alone: +10 XP, 2 coins, no quests. Both as the rules say |
| Reloads at 9 moments | Kept from the first finished move on; Resume shows the same two bot picks |
| START twice, three picks at once, offline for two turns, page hidden 8 s | One battle, one move, play goes on |
| Frame rate, phone size | The same with 0 and 2 bots: 60 a second |

## Found and fixed
1. **The bots' picks didn't show until you moved.** "2/3 picked" sat next to two "…" marks. Now each check and arrow shows as it's made.
2. **Teammates on the same move: only the last color showed.** Now one arrow holds every color, in the tower's party too (2, 3 and 4 looked at).
   The inner colors are solid, because see-through ones mixed into one purple.
3. **The other door to the engine's best move: yes, there was one.** After the God King's Last Stand each bot has power-ups, and a bot's
   power-up plays the best move, so its arrow would have shown it. That pick now shows its check alone, and its arrow once you've picked; a
   reload is the same. The bots keep their power-ups (Eric, Oct 7). The draw's re-check only touches your pick.
4. **The bots' rating sliders on a small phone** were 57 px wide, and 23 px with the admins' fourth row of bosses, the two ratings touching.
   Now 65 px. The small window's went from 51 to 65.

## Looks left as they are (on the director's list)
- The end page says "2nd of 3 in the crowd" for you and two bots, and doesn't show the bots. On a small phone the line wraps, so the figures shrink.
- The header's "P3/3" ranks you against your own bots.
- Chub & Chirp's carrot count covers the "PTS / ELO" header of the players box on a phone.
- With a wide weapon, the bot on your right is mostly hidden. In the small window the left bot covers part of the h1 and h2 pieces; taps pass through.
- On a small phone the left bot's "…" sits partly behind your head.

## Not played
- A real phone, or one going to sleep. A draw by play: the draw was the test hook's.
- The Last Stand in a whole battle with bots since fix 3. A unit test and a browser check give a bot a power-up by hand.
- The same-move stills are real battles with the picks set by hand.
- **CI hasn't run:** it needs the PR.
