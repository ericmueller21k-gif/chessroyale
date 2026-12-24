# Words that fit nowhere aren't searched for again and again (Dec 24, 2026)

- **Why:** the ninja's words have no place by his head on a phone, and the game looked for one again every 100 ms while they were up, laying
  the page out dozens of times each time. Since #1670 (his place read from all his head reaches) that made a slowed phone's frames up to 267 ms long.
- **What changed:** a search that finds no place is remembered with everything it read (his head, the box's size, all it keeps off, the
  window's size). While all of that is the same the answer is too, so it isn't asked again. Any change searches at once, so room that
  opens without his head moving (a banner leaving, the bar changing rows) is seen at the next look, 100 ms at most. No slow retry is needed.
- **Where words stand is unchanged:** 1,848 skipped searches in 16 battles were run anyway in a test copy, and none would have answered differently.
- **Not chosen:** remembering places found too (a line already keeps its place), or making the first search cheaper, which would change how a place is picked.
