## What changed

`e2e/crate-banner.spec.ts:15` (phone) passed only on its retry on #1255's run 47483619249: "the item's rise begins in its box at 6582 ms",
with the item's middle at y 352 and the box at 416–566. #1255 didn't cause it (it only touched a comment in e2e/helpers.ts), and the
crate opening is right.

**Cause (from the traces):** `watchOpening` read the item's place on the first frame it showed. The rise starts at the box's lid line and
moves fast right away (eased `cubic-bezier(.2,.7,.3,1)`), so where that first frame catches it depends on how late the frame is. The
retry's trace had it at y 475 and 439. Locally it was 450–482 over 20 openings, from starts of 470 (Beta) and 485 (Winter). The failing CI
frame came about 120 px into the rise, above the box's top.

**Fix (e2e/helpers.ts only):** the first time the item shows, the sampler sets its rise animation to the animation's first moment, reads
the item's middle (`rise.start`), and sets it back, all in one task, so no frame is drawn between and its clock doesn't change.
`expectOpeningStart` checks `rise.start`. It's as strict as before: Dec 2's bug (the box measured 340 px up, so the item came from above)
still fails it, now every time.

Docs: `docs/areas/shop.md` (a lesson line), `docs/decisions/2026-12-05-flake-crate-rise.md`.

## Player-visible changes

None.

## Checks changed (old → new)

- `expectOpeningStart`, "the item's rise begins in its box": the item's middle on the first frame it shows → its middle at the rise's first
  moment, read from its animation. Every other check is unchanged.

## Proof

- `npx playwright test e2e/crate-banner.spec.ts:15 --project phone --repeat-each 10 --retries 0` under the e2e lock: **10 passed**
  (20 openings; the start was 470/485 each time, and the first frame drifted from 450 to 482).
- `npm run typecheck`: clean.

Lane: light (an e2e helper; no app code). CI's e2e run covers crate-banner, shop and the other `expectOpeningStart` users through helpers.ts.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtC2FffdnSXzraekfm
