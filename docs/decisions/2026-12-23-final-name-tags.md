# The final's name tags never cover each other (Dec 23)

Finding 93 of the layout audit: in the Squads final, two moves to one square put both tags in one spot, and long tags covered their
neighbors.

- One tag a landing square, with a pill for each name and yours green. The panel still says who picked which move.
- `placePickTags` moves a tag to the nearest free place beside, above or below the ones before it. Below counts double, because it
  covers the square. Tags keep the order they came up in, so a new pick doesn't move the others.
- Names are whole up to 16 letters (they were cut at 10), still 11 px. Rows are 14 px tall (16 before).
- Tags stay inside the board. On the top rank they hung about 8 px over its edge.
- They're measured only when a pick or the board's size changes.
