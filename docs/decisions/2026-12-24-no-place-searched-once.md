# Words that fit nowhere aren't searched for again and again (Dec 24, 2026)

- **Why:** the ninja's words have no place by his head on a phone, and the game looked for one again every 100 ms while they were up, laying
  the page out dozens of times each time. Since #1670 (his place read from all his head reaches) that made a slowed phone's frames up to 267 ms long.
- **What changed:** a search that finds no place is remembered with everything it read (his head, the box's size, all it keeps off, the
  window's size). While all of that is the same the answer is too, so it isn't asked again. Any change searches at once, so room that
  opens without his head moving (a banner leaving, the bar changing rows) is seen at the next look, 100 ms at most. No slow retry is needed.
- **Where words stand is unchanged:** 1,848 skipped searches in 16 battles were run anyway in a test copy, and none would have answered differently.
- **Not chosen:** remembering places found too (a line already keeps its place), or making the first search cheaper, which would change how a place is picked.

## The story: the search that never stopped, and 636 poses for one checkmate

Three boss moments had grown several times slower on a weak phone over five weeks, each past its own limit, and nobody knew: those tests are
run by hand, because they measure the machine. The ninja's words fit nowhere on a phone, so the game searched for a place ten times a second
and found none each time. Chandy's checkmate shows 27 poses, but all 636, for every rifle and every reach, were being drawn during the
battle, under his beam and his Dodge. Both had been added to fix something else, and both looked right. Running the commit that set each
limit against main, in turn, showed how much had been lost and where.
