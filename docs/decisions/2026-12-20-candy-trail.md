# The candy-cane trail to the dungeon gate (Dec 20, 2026)

**Eric:** "a little festival trail ... 10-15 squares that has like little Christmas candy canes, and then like lights that ... dangle
between the poles ... start there, move to the left, and then go straight up ... like an entrance you'd see at like a amusement park."

**What changed:** while the Holiday Dungeon is open, an L of 15 squares runs from (22, 36) on Colosseum Row west to the gate's column,
then north to the square before the gate's arch. Small candy canes stand on both edges about two squares apart, with lights dipping
between each two that blink in two turns every 0.9 s (`town/candy-trail.ts`, `world-town.ts trailWorld`).

**Calls:**
- It starts where Eric stood in his screenshot (22, 36). The town's start (22, 25) is 11 rows south in the park, which would make the
  trail about 25 squares long.
- Poles on both sides, because two lines read as a queue and one reads as a fence.
- The poles are sprites, and each string is a picture standing between its two poles, so it holds its place as the view turns. Three
  pictures are added to the bake (3,014 to 3,017, still 1.69 MB).
- The bulbs have no engine glow, like the gate's own string. They still read at night on the lit plaza.
- The poles stand on the lines between squares and are never solid, so walking is unchanged.
