# Babur's balloon flight starts on time (Dec 22, 2026)

**Why:** `e2e/tiger.spec.ts:228` missed the flight once on a phone (PR #1655's run).

**Found:** his board layer woke at the flight's start but drew by its parent's older `now`, so the flight waited for the your-turn screen's
next draw (every 200 ms). It came about 180 ms late on a healthy page, and never on one whose timer ran late while frames went on.

**The call:** the layer reads its own clock (`TigerLayer`). A page that draws nothing for a whole beat still skips it, as every screen
would, so his spec's short beats follow the Dec 13 rule (`2026-12-13-scene-stalls.md`): a missed beat passes only when one stretch with
no frame covers all of it. A beat missed on a drawing page fails.

**Puddles too:** his garden layer had the same bug (a plant that left was cleared up to 200 ms late) and the same fix. No other boss layer
wakes itself and draws by its parent's `now` (read through on Dec 22).
