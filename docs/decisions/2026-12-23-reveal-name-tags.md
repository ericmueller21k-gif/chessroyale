# Names on the reveal and the 50 v 50's ghosts (Dec 23)

The same fault as the final's name tags (`2026-12-23-final-name-tags.md`) was on two more boards.

- **The reveal** (the final, Pairs, Classic): each move keeps its own tag, so it can light up and fade alone. The tags are placed by the
  final's code, now `components/NameTags.tsx`. They're measured only when names, squares or the board's size change, so none moves as the
  reel steps. Names are whole up to 16 letters at 11 px (they were cut at 10 letters, at 10 px). "You" is the name that lights up as
  yours; before, it was the first name in the tag.
- **The 50 v 50 and raids:** moves to one square share one name and one "+N", because a square has no room for two. The vote box still
  counts each move. Once the winner lands, the square shows that move's own voters.
