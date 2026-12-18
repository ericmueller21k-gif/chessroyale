# The walkthrough comes first; Daily Quests waits for it (Dec 9, 2026)

**Eric (Dec 8):** "It just should take priority. So if you're still on the tutorial, the quest shouldn't pop up at all until you fully click through it or turned it off."

- **What changed:** home knows the walkthrough is due from its first draw (`walkthroughDue`); `useQuests`'s new `wait` holds the
  quests' one decision until it closes, then opens the pop-up if it's still due, in the same visit. Home's one-time account notices
  wait under it too, so every pop-up on home follows one rule, and the walkthrough never opens over a pop-up already up.
- **The sideways scroll in Eric's still:** not the page. At 1920 × 1080, 2000 × 1090 and his window's real size (about 2440 × 1300),
  every slide and the quests pop-up leave `scrollLeft` 0 with nothing past either edge; in the still the overlays sit about 20 px
  left of the screen's middle with no scrollbar, so the browser window itself ran past the screen's left edge.
- **Guard:** `e2e/walkthrough.spec.ts`, "Eric's window, 2000 × 1090 …" (fails before the change: both opened).
