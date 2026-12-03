# Town square audit (work in progress)

Auditor's running notes; the ranked review replaces this file when done.

# Running notes (auditor) — keep updating

## Seen hands-on so far (mine, verified)
- ZOOM: `.town-zoom` buttons use aria-pressed from two-state `zoomedOut` (Town.tsx:271, 1613-1616; set at 2336/2917 as zoomTarget > streetZoomStart; css town.css:350). Five zoom steps (0..4, start 2): at 0 "+" does nothing and at 4 "−" does nothing, neither greyed/disabled; dark "pressed" button flips between 2 and 3 only. Leftover of the old two-state zoom. Should.
- TAP TARGETS: arrow keys 27x27, zoom halves ~28x27, recenter 27x27 on every phone size (town.css ~329-360). Under 44px. Should/Nit (docs say 27px by design, Eric Oct 28/Nov 4).
- Chat hint "Tap here to type" unreadable over the Colosseum by day at 320 px (x-p320.png). Nit.
- Layout geometry at 320/360/390/tablet/1024/1280/1440/1920: no overlaps among chat/map/controls/chips; no page scroll. Landscape phone shows "Turn your phone upright to play". (stills x-*.png)
- Boss card opens on tap (x-card-boss.png): "Challenge Babur? ... Fight / Stay" — note: docs say card is name + "Challenge alone" then a confirm; now single confirm. Check doc drift.
- Town ready in ~2 s locally (unthrottled, SwiftShader).

## Server helper's report (verify top ones before listing): see server-report.md

## Server claims I verified on the local server (script pw/s1.js)
- #2 filter bypass CONFIRMED: plain "visit example.com now" → 400 "No links or contact details in chat."; 24 family emoji + same text → 200 ok, line posted.
- #1 flood CONFIRMED: 10 start/finish pairs in 290 ms → 20 system lines ("Player challenged Alfil!", "Player beat Alfil in 1 move!", from:"" sys:"challenge"); finish answered {"counted":false,"token":null} but the line still posted.
- #4 CONFIRMED locally: fetch /api/live?town=0 with no cookie returns town.lines with players' text (local has no sign-in set up; check signInRequired path in api.ts:406-415).
- #5 CONFIRMED: POST /api/town/here {c:999,r:999} → 200; seat [3,0] at c22,r25 → 200.
- #3 hidden room: enter/look accepted (200, in:true, people:1); the long hold is from code only.

## More hands-on (driver note: __townAt gives canvas-box coords; add canvas rect offset — lib.js ptOf/tapThing does)
- Table card works: "Ranked | Casual(off) Coming soon"; Ranked opens 1v1 search overlay; phone Back during search → "Leave Chess Town?" sheet over the still-running search (x-table-ranked-back.png). OK by rule; note Back doesn't cancel search first. Nit at most.
- Colosseum card on phone covers the minimap (card @[133,60,312,214] vs map [279,60,382,146]) (x-card-col.png). Card has "Look inside (preview)" (Town.tsx:1466) shown to a normal player → check if intended for players.
- Room (Babur's Circus) at entry on phone 390x844: floor ends ~y=640; bottom ~200px is blank beige with the controls floating on it (x-room-tiger.png). After walking up it fills (x-room-walk-tiger-p.png). Should/Nit: room start view letterboxed.
- In room: canvas.town-canvas still display:block, rect [-273,-627,663,1274] (scaled by the go-in zoom), under .town-shop. Check it stops drawing (perf).
- Room chat tone: data-tone=night set; in t4 still text looked dark over dark tent — VERIFY computed color of .tc-line in room.
- Map button greyed inside a room (as doc says).
- A boss standing at his door takes the tap for the home (people picked first) — by design.

## Server helper report (top items verified locally, see above)

(Server helper's report, unverified by me unless marked)
MUST 1. Town chat flood via /api/boss/solo/start {town:"alfil"} + /finish {battle, outcome:"won", moves:1} loop: each posts a server notice line ("X challenged Alfil!", "X beat Alfil in 1 move!"), from "", skips gapMs/repeatMs, can't be muted/reported. api.ts:1040-1062, town-chat.ts:276-286, boss-tokens.ts:179-189. Fix: rate-limit challenge lines per account; carry account in from.
MUST 2. Chat filter reads only first 256 UTF-16 units (text-filter.ts:225 CHAT_READ=256, :371 slice, :395) but a legal message is 80 graphemes / 240 code points (town-chat.ts:251) ≈ 480+ units: 24 family emoji (11 units each) then " visit example.com now" passes. typed-chat.ts:30 shares it (global/match chat too). Fix: CHAT_READ >= max tidied length or refuse longer.
MUST 3. Hidden Boss room: one scripted account can hold a place forever: enter then "look" every 10 s with idleMs:0, never challenge. hidden-room.ts:175 (locks at 4), :240 (start needs 4 in request), :196-203 & :354-362 (idle = device's word), hidden-room-api.ts:77-83. 4 such accounts lock the door. Fix: sweep members not in the request after capSec; don't trust idleMs.
SHOULD 4. GET /api/live?town=0 gives town chat lines (from account id, name, text) with no session. api.ts:406-415. chat.md says guests never get players' lines.
SHOULD 5. /api/town/here accepts c,r 0..999 (town-here-api.ts:60-62); view is first 100 entries by insertion order (town-here.ts:151-158), client drops off-map squares (here-net.ts:64) → ~100 accounts at 999,999 empty the town for all; HOLD_MAX 5000. Teleport to any walkable square accepted. Each beat sweeps up to 5000 and returns up to 100 looks; limits only perUser 1200/min, perIp 10000/min per instance.
SHOULD 6. Body caps checked after whole body read: town-here-api.ts:91-93, hidden-room-api.ts:100-102 (before auth), town-chat-api.ts:183-185; api.ts:818 (claw), :991 (report), :1041 (solo) no cap. Fix: readCapped (problems.ts:145). (suspicion on platform)
NIT. Seats are device's word: town-here-api.ts:70-74 any table/stool; ranked pair with town=1 then seated there (town-tables.ts:89-97), clients stand the real sitter up (here-net.ts:137-143).
NIT (staging). live-hub.ts:264-268 townIn(room) makes a TownChat per test:<name>/alone:<uid>, never deleted, where TEST_SWITCHES on.
Checked fine: identity from session; bans gate; claw (server roll, one batch keyed by request, seed only with TEST_SWITCHES); hidden room capacity sync; tables/watch; test switches gated on env; chat rendering JSX no innerHTML; no emails/IPs leaked; caches capped.
