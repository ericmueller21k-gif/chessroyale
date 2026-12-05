## What changed

`e2e/profile.spec.ts:452` (phone) passed only on its retry on #1257's run 47484413809: at :475 the town's `__townRide().you` stayed
`{ ride: null, coming: null, ready: false }` for 20 s (from the job log; the artifact's trace is the passing retry's). **#1257 didn't cause
it**, so the fix is on its own branch from main. It doesn't touch the town, the banner font or FightBanner.

**Cause:** since Nov 30 a locker tap shows Worn and the preview at once and saves after ("Updating your look…" until the server answers;
`equipLockerItem` in account.ts). The test waited for Worn and the preview, then went straight to `page.goto("/town")`. That page load
cancelled the `POST /api/locker/equip` while it was in flight, so the town read your old look (no ride) from `/api/me` and never read it
again. In the passing retry the save finished 150 ms before the `goto`. Holding the equip's answer 1.5 s reproduces the exact failure every
time on main's test, and the fixed test passes with the same hold.

**Fix (the test):** wait for `.locker-saving` to empty (the look saved) before leaving the page. No other spec taps the locker and then
leaves the page: profile.spec:129 polls the server, and shop.spec and welcome-crate.spec stay on the page. The shop's area page now says a
test waits for the save before it leaves.

Docs: `docs/areas/shop.md` (one line), `docs/decisions/2026-12-05-flake-town-ride.md`.

## Player-visible changes

None.

## Checks changed (old → new)

- profile.spec "rides for an admin": adds `await expect(page.locator(".locker-saving")).toHaveText("")` before `goto("/town")`. Nothing was
  removed or loosened.

## Proof

- `npx playwright test e2e/profile.spec.ts:452 --project phone --repeat-each 10 --retries 0 --workers 1` under the e2e lock: **10 passed**.
  (With 2 workers, 3 of 10 failed earlier in the test because parallel copies share `asServerAdmin`'s fixed email per spec. That only
  happens when repeats run at the same time. CI runs the test once.)
- Equip held 1.5 s: main's test failed exactly as on CI (`ride: null`); this branch passed.

Lane: light (one e2e wait and docs).

## A note for the director (not done here)

A player who taps a ride and then reloads or closes the tab within the save's round trip loses the pick without a message, though Worn
showed. If that matters, `keepalive: true` on the equip's fetch would let it finish after the page goes. It's an account.ts change, so it
belongs in its own lane.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtC2FffdnSXzraekfm
