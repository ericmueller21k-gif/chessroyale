## The town's controls: greyed zoom ends, 44 px on a phone, a pinch and a first-time hint

The town audit's S5, S6 and S7 (`review/fable-town`, `review.md`). Stills: branch `stills/town-controls` (the mockup Eric chose from, and `built-*.png` as built). Decision: `docs/decisions/2026-12-04-town-controls.md`.

**What changed**
- **The zoom pair.** − is greyed and can't be pressed at the farthest of the five steps, and + at the closest. The dark half, which only said which side of the opening step you were on, is gone. Inside a building, whose camera has two steps, one of the pair is always greyed.
- **Tap size.** On a touch screen the arrow keys, the zoom halves and the focus button are 44 px (they were 27 px), in the same layout and the same corner. A mouse's stay 27 px.
- **A pinch.** Two fingers on the map step the zoom, one step each time they spread or close by half again, through the same five steps as the buttons (`town/pinch.ts`).
- **A first-time hint.** A white bubble over your pawn says "Tap where you want to go." (a computer: "Click where you want to go."). It goes at your first walk and never comes back on that device (`town/hint.ts`). Eric picked the white bubble from two mockups ("the white's the way to go").

**Player-visible changes**
- The zoom buttons grey at their ends.
- A phone's controls are bigger, and a pinch zooms.
- The hint shows on a first visit.
- **The statue close-up's quote gets smaller on small phones (320 × 568: 10 → 7.5 px; 360 × 740: 12.5 → 10 px).** The close-up fits above or beside the controls, and the corner grew from 87 × 90 to 140 × 142 px. At 390 × 844 the letters stay 15 px and the statue is about 8% smaller. Still: `built-statue-360x740.png`.
- On a short phone screen a figure standing just right of and below your pawn can be under an arrow key. At 320 px wide on the closest zoom step your own pawn's right side is under the left key (accepted by the director).

**Lane:** targeted (a screen change with logic). No server, protocol or stored data.

**Checks changed, old → new** (none guards a rule in `docs/rules/eric.md`)
- `e2e/town.spec.ts`, "Chess Town…": the pair's `aria-pressed` (+ true, − false, swapping on a press) → both enabled at the opening step, after − and after +.
- `e2e/town.spec.ts`, "the bronze statue…" and "the marble statue…": the quote's letters at least 12 px → at least 10 px on the phone project, 12 px on the computer. **A weakened check**, for the statue change above.
- `e2e/town.spec.ts`, `openBotCard` (the bot card tests): one tap on the bot → if the bot is under an arrow key, the camera glides two squares east, settles, then the tap.
- `e2e/town-rows.spec.ts`, the zoom steps: a sixth press of − and `aria-pressed` true → − disabled at step 4; + `aria-pressed` true at step 1 → both enabled.
- `e2e/town-street.spec.ts`: + `aria-pressed` true and − false at the opening step → both enabled.
- `e2e/town-tags.spec.ts`: five presses of − and `aria-pressed` true → pressed until it greys, then disabled.
- `e2e/town-fixed.spec.ts`, the stills test: three presses of − → pressed until it greys.
- `e2e/shop.spec.ts`, Babur's Circus: − `aria-pressed` true inside, + `aria-pressed` true at Close → − disabled and + enabled inside, + disabled and − enabled at Close.
- `e2e/shop.spec.ts`, "Ginger Igloo…": a tap from (5, 7) to (6, 9) → by (6, 7), so the square isn't under a key.
- `e2e/town-desktop.spec.ts`, "phones and tablets: the town's boxes are main's…": the controls' pinned boxes 87 × 90, the pair 57 × 27, the focus button 27 × 27 → 140 × 142, 92 × 44, 44 × 44, the same right and bottom edges, at all four sizes.

**Checks added**
- `e2e/town-controls.spec.ts`, "the zoom pair greys at each end, a phone's controls are 44 px, a pinch steps the zoom, and the first-time hint goes at your first walk (Dec 4)…", phone and computer; the pinch with real two-finger touches.
- `packages/app/test/town-controls.test.ts`, "a pinch steps the zoom (Dec 4)", five cases.

**Local runs**
- Typecheck passes. `packages/app/test/town-controls.test.ts`: 36 of 36.
- The 15 town specs and `shop.spec.ts`, both projects, before the hint was built: 229 passed, 4 failed. Those four are the adjusted checks above; each passes run alone.
- The same 16 specs with everything built: 232 passed, 1 failed, 23 skipped. The one failure was `town.spec.ts` "a long name or line…": my new glide in `openBotCard` tapped while the camera was still easing, so the card moved between two reads of its box. The tap now waits for the camera to settle; that test passed 3 of 3 after. The whole set was not run again after that last fix.
- The app's unit tests: 3,392 of 3,392.
- The town's `@perf` specs, phone project, with everything built: 6 of 6. Our frame on the walk 9.6 ms (8.5 to 10.1); before the hint 9.0 ms (8.7 to 9.6), inside each other's spread. An earlier run had the busy town's ratio 3% over once; it passed 3 of 3 run again.

**The e2e run on this PR:** 21 of 136 spec files (`node e2e/ci-select.mjs`): the town's specs, the shop, the boss challenge and the smoke set.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrjy4tDpyrDjHxpz66
