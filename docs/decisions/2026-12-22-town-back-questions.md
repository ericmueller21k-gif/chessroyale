# Back closes what's on top, in Chess Town and the dungeon (Dec 22, 2026)

- The director: one shared rule for every question on top, where back is its Cancel, instead of one line for each question.
- **Before:** back over "Cancel your game request?", "End your run?", a board's "Buy?", "Start over?", Town settings or a map asked "Leave
  Chess Town?" (or "Leave the dungeon?") as well. A second back over "Leave Chess Town?" left the site, which broke Eric's rule ("back
  never leaves the site unasked", `docs/rules/eric.md`).
- **Now:** a question or window over the town or the dungeon draws an `OnTop` (`back-steps.ts`), and back closes the topmost one only.
- **My call:** the gesture's history step goes back at once, before anything is asked, so back over "Leave Chess Town?" is its Stay.
- **A new window:** over the town or the dungeon it draws `OnTop`, which adds no history step. On a front-door page (home, the shop,
  friends) or as a page layer over the town it uses `BackStep` or `useBackStep`, which has its own step.
- Cards that aren't windows (a shopkeeper's, a boss's) don't take the gesture: back asks to leave, as before.
