# Layout fixes 4: podium names, the Last Stand line, the tower's line, shop cards, the ended trial

Findings 38 and 51 to 54 of the layout watch. Light lane; the PR runs every spec because `EndScreen.tsx` and `end-screen.css` are shared foundations.

**What players see**
- **50 v 50 end page (51):** a long name on the podium gets a smaller font (11 px at the least) in place of "…". Every bot's name fits on one row at 360 and 390 px.
  The widest name a player can have, sixteen W's, doesn't fit at 11 px (186 px in 102), so it takes two rows of 11 px in the same box.
  The best player's line and the chart shrink the same way on one row; there, a name that wide still ends in "…".
- **After a Last Stand (52):** "Move 1: f3??" and "your chances 62% → 20%" get a row each. The "·" between them is dropped when they're on two rows. A short line stays on one.
- **Battle Tower's end page (53):** on a phone, a line long enough to reach under the gear stands 8 px lower, and the page under it moves down 8 px.
  This includes the 390 px phone, where it cleared the gear by 1 px.
- **Shop (38):** each crate's picture, name and price are in the middle of their card at every width measured.
- **Tablet across (54):** "Your guest trial has ended." is in the middle of the frame.
- **Same cause, not in the audit:** on a tablet across the ladder was 256 px too tall, so its "Your place" row was below the frame. It's now in view.
  The ban screen had the same line and the same fix (changed by the code; no picture taken).

**Changed checks:** none changed or removed. One test added to `e2e/sizes.spec.ts` with a check for each finding and the ladder.
A scene option for the sheets: `?scene=crowd-ranked&third=<name>` names the 3rd player.

**Ran here, all green:** typecheck; the new test; `god-king.test.ts` and `scenes.test.ts`; the Last Stand test in `formats.spec.ts` (guards the card's width; unedited) on
desktop; the full 50 v 50 match in `crowd.spec.ts` on phone. **Not run:** the rest of the e2e suite, and CI, which starts when the PR opens.

**Pictures:** branch `stills/layout-ends` (8d02cb2a), folder `stills/`: before and after for each finding, and a key-sizes sheet of each of the six screens, light and dark.
Decision: `docs/decisions/2026-12-22-layout-ends.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsTWseNUfqRizYjYjE
