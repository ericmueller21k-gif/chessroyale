**Handbook: a "Back to top" button on phones** (Eric, Dec 2). Light/targeted lane, UI.

- On a phone, after scrolling more than a screen down and resting for 1 s, a small "↑ Back to top" pill fades in at the bottom center; a tap scrolls smoothly to the top. Touching or scrolling fades it out, and it stays hidden near the top and on a computer.
- Floats over the page (fixed), so nothing moves. Light and dark colors from the front door's panel tokens.
- Checks: one new test in `e2e/handbook.spec.ts` (phone): hidden at the top, shown after a scroll and 1 s rest, 44 px, centered, hidden while scrolling, tap goes to the top. No checks changed or removed.
- Decision: `docs/decisions/2026-12-02-handbook-back-to-top.md`.
