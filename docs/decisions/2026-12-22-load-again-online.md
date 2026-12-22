# A screen that didn't load tries again once you're back online (Dec 22, 2026)

- Found while fixing #1630's test: opened into a live match and cut off before the match screen had loaded, the app said "This screen didn't
  load" and stayed there after the connection was back, until a tap. The match went on, so votes and moves were missed.
- Now the browser's "online" event does what the tap does (`lazy.tsx`). If the file still won't load, the page loads again, as a tap's does.
- Also, in the admin's coins grant (#1640's review): a count that can't be read again after a grant no longer shows as an error, and the
  button's number comes from `BOSS_TOKENS.coinsGrantMax`.
