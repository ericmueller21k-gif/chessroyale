# Inventory: a tap answers at once (Opus, high, about 1 hour; the `item-builder` / `hub` lanes; targeted)

**Eric, Nov 30:** "when you tap an item in inventory it lags because it's loading, I'd rather the tap is immediate, ideally I'd love to
know why it's so slow to load, but it's not a big deal, make the tap immediate then maybe a quick 'updating loadout' or appearance or
something."

Read `CLAUDE.md` (Simple beats flashy; Nothing hidden, nothing shifts), `.claude/LESSONS.md`, `docs/rules/eric.md`, the shop/locker
area pages in `docs/areas/`, and the inventory UI (`packages/app/src/components/Items.tsx` and whatever it calls to wear an item:
the server request, the look's pictures being made, the town's atlas).

**1. Why it's slow (measure, don't guess):** on a phone profile (Playwright, iPhone, CPU slowed 4×, as the perf specs do), time a tap
on an item from the tap to the item shown as worn: the server round trip, the picture making (the look's sprites / atlas), any
re-render of the whole grid, anything waiting on something it needn't. A table of the parts, in ms. Fix whatever is plainly wasted
(e.g. waiting for the save before showing it, remaking every picture for one change) if it's small and safe; otherwise say what it
would take.

**2. The tap answers at once:** the tapped item shows as picked the same frame (its outline / check, the preview), with a small
"Updating your look…" line in a fixed place (Eric's words: "updating loadout" or appearance; pick plain words, nothing shifts: the line's
space is always there, empty when idle) until the look is saved and drawn; a failed save puts the old pick back and says so. A second
tap while one is saving: the last tap wins. No new spinner art: reuse what the app has.

**Prove it:** one focused check added to the existing inventory e2e spec (the pick shows before the save answers: hold the request,
see the pick and the line, let it go, the line clears); the touched area's specs; typecheck and the app's unit tests. A still for
Eric (phone) of the line showing; the timing table in the PR body.

**Finish:** push to `claude/inventory-tap-instant`; decision note (about five lines); PR body to `notes/pr-body.md` on your branch
(under 30 lines). Don't open the PR or wait on CI. Commits end with only `Claude-Session: <your session URL>`, no model name. American English.
