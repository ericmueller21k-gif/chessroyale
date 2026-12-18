# The queue and chat fit, and 40 px taps on touch (Dec 17, 2026)

From the Crowd playtest (findings 1, 2, 6, 13); nothing shifts (docs/rules/eric.md).
- A page's chat keeps its height while its options, a name's menu or "chat off" show.
- The queue's chat on a phone is the room left (124 px under 800 px tall); its quick lines open and scroll inside it. Short
  screens: 8 px gaps, the grid no wider than the height left.
- "View profile ›" has its own line in the queue's small card.
- Touch (`hover: none`): chat and scoreboard headers and the type bar 40 px; power-ups and Team / All in 40 px tap boxes;
  a phone's gear a 44 px tap box around its 36 px box. The box under the board gives the room; the board doesn't move.
- Dec 18 (#1490's e2e: panel.spec's 50 v 50 box held 3 rows, not 4): that box is one fixed size under the result line, and its
  40 px header took 12 px, so with a "⋯" gap or the cut line the fourth row no longer fit. There the headers stay 28 px and each
  button's 40 px tap box reaches 12 px up over the line above (clip-path rounds the box in place of overflow: hidden).
