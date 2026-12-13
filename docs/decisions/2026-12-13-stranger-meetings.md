# The Stranger's lines change each meeting; Gravity Well dips the music (Dec 13)

**Eric, Dec 13:** "every time you see him, he needs to have new lines for his greeting and his exit for the battle tower… different things
for the first 5 times you see him." And: "fade the music to about 50% during it… we want it to be heard more" (Gravity Well).

**What changed:** `strangerMeeting(floor)` picks one of five pairs by meeting (floor / 10, so floor 10 is the 1st; from floor 60 he keeps
the 5th's). Greeting and farewell both have five pairs; the first pair of each is the Nov 27 line, unchanged. Gravity Well drops the
music's own gain to `wellMusicDip` (0.5) over 300 ms when its scene starts and brings it back over 600 ms when the scene unmounts.

**Calls made:**
- Eric's lines are used exactly as written, in character, so the 6th-and-later meeting repeats the 5th set (Eric's rule, "the 5th set").
- The dip is on the music's gain as a whole (`musicOut`), not on each piece, so one ramp covers every theme and a later piece starts at
  the dipped level until the dip ends.
- The dip lives in the scene's own mount (not in the boss's logic), so the music can't stay low if the moment is cut short.

**Open:** `test/tower-floor.test.ts` keeps a 48-character cap on his lines (two rows of the bubble at 320 px). Eric's second-meeting line,
"No matter. I learned a new trick since our last fight.", is 54 characters, so that guard fails. The line is kept as Eric wrote it; the
cap needs Eric's OK (raise it, or reword the line).
