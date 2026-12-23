# Each boss's own level in Chess Town (part D of eric-dec23-easier.md): the plan. Nothing is built until Eric says yes.
Pictures: branch `stills/town-levels`. The mockup's code: `mockups/town-levels/` on `claude/town-levels` (laid over the running game; the app has none of it).

**Today**
- A town challenge plays at the difficulty last picked on that device, the same for every boss: Medium (1600) if none was ever picked; Very easy (600) once job A merges.
- This changes every boss challenged in town, Rolling Dough in his bakery too. The Hidden Boss's room, Boss Battle, the tower, raids and the dungeon stay as they are.
- Pay doesn't depend on the boss's level: 10 XP a minute, 50 XP a win (5 solo wins a day), at most 30 coins a day from all solo games, no boss tokens. The Boss Hunter quest takes any win. So losing on purpose pays nothing extra: it only makes the next win easier, and Boss Battle's Very easy already offers that.
- Stored now: that you've beaten a boss (for good), and the rating each win was at (`fairplay_bosses`, deleted after 90 days). `ribbonAt` reads both. Nothing is stored per boss about the town.

**What gets built, if yes**
1. A boss starts at 600 for you. A win adds 100, a loss takes 100 off, a draw changes nothing. Never under 600 or over 2500. All four numbers go in settings.
2. A finished game always counts. Leaving or resigning counts as a loss from your 10th move, as solo games do now.
3. A new table, one row per player and boss: the level now, the highest beaten in town, the hardest Boss Battle difficulty beaten. The server works out the new level from its own row, once per game; the device only says who won, as today. It joins the account download and deletion.
4. The boss's moves play at that rating. His powers' strength follows it, read between the five difficulties' own numbers.
5. The card shows the level and an ⓘ. The ⓘ opens the panel: level now, highest beaten, and the five Boss Battle difficulties with a check beside each one beaten (a harder win checks the easier ones, as the ribbon does).
6. In Boss Battle the ⓘ sits beside the picked boss's name. On the tiles it would be too small to tap: a tile is about 65 px wide on Eric's phone, and a tap there already picks the boss.
7. The end page of a town fight says the new level in one line. It isn't in the mockup yet.
8. A town win at exactly 600, 1600 or 2500 must not check a Boss Battle difficulty, so the server marks town fights.
Lane: full (stored data), one independent review. The tutorial's fight must not move a level.

**Two problems found in the ribbon (read in the code, not run)**
- Job A's change from 700 to 600 makes old Very easy wins match no difficulty, and such a win shows the ribbon on all five. Fix in job A: read 700 as Very easy too.
- The 90-day deletion does the same to every win from about Feb 28. Step 3 fixes it by keeping the hardest difficulty for good.

**The other way: the level follows your hidden rating, a little above it**
- For: a real fight from the first try with no climb, and nothing new to store.
- Against: at 100 above you, chess ratings alone give you about 36%, before his powers. Eric's note asks for the opposite.
- Beating a boss would change nothing you can see, and the number on the card would give away the hidden rating.
- A new player has no real rating yet, so they'd need a fixed start anyway.
- Up 100 and down 100 settles by itself where you win about half your fights, so I'd keep Eric's flat 100.

**Questions for Eric**
1. Which number? A: the level his bar shows (600 is 21, 2500 is 89; a win adds 3 or 4). The bar also adds up to 10 either way at random, which would have to stop in town. B: levels 1 to 20, one per win, on the bar in town too. I'd pick B.
2. Where does a strong player start? From 600 it takes 10 wins to reach Medium, for each boss. I'd start anyone with enough rated games about 300 under their rating, and everyone else at 600.
