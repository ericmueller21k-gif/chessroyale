# Town square audit (Dec 3–4, 2026)

A whole audit of Chess Town as a player meets it: phone first, then computer. Read-only: no code changed.

- **Base:** `main` at `ef6d2da8` (after #1220).
- **How:** the real app on a local `wrangler dev` (the e2e's settings: `TEST_SWITCHES:1`, the engine off), driven by Playwright on
  emulated phones (320 × 568, 360 × 640, 390 × 844), a tablet (820 × 1180, 1180 × 820) and a computer (1024 × 768 to 1920 × 1080),
  light and dark. Headless Chromium draws WebGL in software (SwiftShader), so GPU times here mean nothing: the lag section reads the
  script's own parts from the town's frame report instead.
- **Two read-only helpers** covered the server's routes and the dead code. I checked their main claims myself: on the local server
  for the server findings, in the code for the dead code. Each finding says which.
- **Scripts:** `review-scripts/` (Playwright; `lib.js` is the driver). **Stills:** `review-stills/`.
- **This branch is not an orphan.** The session's branch already existed on GitHub at main's commit, and replacing it would have
  needed a force-push, which I don't do unasked. The review is three paths on top of main: `review.md`, `review-stills/`,
  `review-scripts/`. Nothing else differs from main.

**Counts: 3 Must, 13 Should, 10 Nit.**

## The five that matter most

1. **M1** The chat filter reads only the first 256 UTF-16 units of a message, and a legal message can be about 480: 24 family emoji
   in front carry any link or slur past it.
2. **M2** One account can flood the town's chat with server lines ("Ann challenged Alfil!") that nobody can mute or report: 20 lines
   in 290 ms locally.
3. **M3** One scripted account can hold a place in the Hidden Boss's room forever, so three real challengers never reach four.
4. **S1** `/api/town/here` takes any square from 0 to 999 and any seat on the device's word, and shows the first 100 entries by age:
   about 100 accounts parked off the map empty the town for everyone.
5. **S5–S7** A phone's controls: the zoom pair is a two-state leftover on a five-step zoom, nothing is greyed at the ends, a pinch
   does nothing, every control is 27 px, and nothing in the town tells a first-time player how to move.

---

## Must

### M1. The chat filter stops reading at 256 units; a legal message is longer

- **Where:** `packages/server/src/text-filter.ts:225` (`CHAT_READ = 256`, and the slice that uses it at `:371`);
  `packages/server/src/town-chat.ts:251` allows 80 graphemes and 240 code points. `typed-chat.ts:30` calls the same function, so the
  global chat and a match's typed chat very likely share it (not tested here).
- **Reproduction (run, `review-scripts/s1.js`):** signed in, `POST /api/town/chat`:
  - `{"text":"visit example.com now"}` → 400, "No links or contact details in chat."
  - `{"text": "👨‍👩‍👧‍👦" × 24 + " visit example.com now"}` → 200, `ok: true`, the line is posted to everyone.
  Each family emoji is one grapheme and 11 UTF-16 units, so 24 of them (264 units) push the rest past what the filter reads.
- **Why it matters:** links, contact details and slurs all pass in a chat Eric called family-friendly.
- **Fix:** read the whole tidied message (make `CHAT_READ` at least the longest legal message in UTF-16 units), or refuse any message
  longer than `CHAT_READ`. Add the emoji-prefix case to `text-filter`'s tests.

### M2. One account can flood the town's chat with server lines

- **Where:** `packages/server/src/api.ts:1034-1062` (the solo battle's start and finish), `packages/server/src/town-chat.ts:276-286`
  (`challenge`), `boss-tokens.ts:179-189`. A start posts "X challenged Alfil!" unless one is open; a finish closes it and posts "X beat
  Alfil in 1 move!". The finish has no minimum time and takes the outcome and the move count from the device. `notice()` sets
  `from: ""`, so the line skips the typed chat's wait (`gapMs`, 12 s) and repeat rules, and a report can't name its sender.
- **Reproduction (run, `review-scripts/s1.js`):** in a loop, `POST /api/boss/solo/start {"town":"alfil"}`, then
  `POST /api/boss/solo/finish {"battle":<id>,"outcome":"won","moves":1}`. Ten pairs took 290 ms and put 20 lines in the town's chat.
  The finish answered `{"counted":false,"token":null}`: no token, but the line still went out.
- **Why it matters:** the room holds 300 lines and a device 100; the only bound is the per-account request limit (1,200 a minute), so
  one account can push every real line out of the box for as long as it likes, under a server voice that can't be muted.
- **Fix:** give challenge lines the typed lines' wait per account (or one start line every few minutes), require a plausible time
  between start and finish before a result line posts, and carry the account in `from` as the party lines do so a report reaches it.

### M3. One scripted account can hold a place in the Hidden Boss's room and block the fight

- **Where:** `packages/server/src/hidden-room.ts:175` (the door locks at `HIDDEN_ROOM.players`, 4), `:236-241` (a start needs 4 in the
  request), `:196-203` (`touch`: `m.idleSince = now - Math.max(0, beat.idleMs)`, the device's word), `:354-362` (the sweep puts out
  only the silent and those past the away limits, which read that same `idleSince`). `hidden-room-api.ts:77-83` passes the body's
  `idleMs` through.
- **Reproduction (the enter and the look run and answered 200 `in: true`; the long hold is read from the code, not waited out):**
  `POST /api/town/hidden {"action":"enter","c":1,"r":1,"idleMs":0,"hidden":false}` once, then the same with `"action":"look"` every
  10 s, never challenging.
- **Why it matters:** production has one room of four. With this account inside, three real challengers never reach four and get
  "Sorry, not enough players." every 5 minutes (`capSec` 300). Four such accounts lock the door for everyone.
- **Fix:** in the sweep, put out a member who isn't in the request after about `capSec`, and keep the room's idle clock on the server
  (time since the member's square last changed or since their challenge) instead of taking `idleMs` from the body.

---

## Should

### S1. `/api/town/here` trusts the device's square and seat, and shows the oldest 100

- **Where:** `packages/server/src/town-here-api.ts:60-66` (`int(b.c, 0, 999)`, `int(b.r, 0, 999)`, `readSeat`), 
  `packages/server/src/town-here.ts:147-158` (the view walks the map in insertion order and stops at `maxShown`, 100);
  `packages/app/src/town/here-net.ts:64` (the app drops anyone on a square it can't draw).
- **Reproduction (run, `s1.js`):** `POST /api/town/here {"c":999,"r":999,"idleMs":0,"hidden":false}` → 200. With
  `"seat":[3,0]` while standing at (22, 25) → 200.
- **Why it matters:** an entry off the map holds one of the 100 places sent to every device and is drawn by none, so about 100
  accounts beating once every few minutes empty the town for everyone. Any walkable square is accepted too (a pawn can jump across the
  map), and a seat claim isn't checked against the stool's square or who sits there. A ranked pair found from that "seat" is then
  seated at that table (`town-tables.ts:89-97`).
- **Fix:** bound `c` and `r` to the plan's size (move the map's size to core), refuse a seat whose stool isn't the body's square,
  and choose the 100 by the newest beat rather than the oldest entry.

### S2. `GET /api/live?town=0` gives players' typed lines to anyone, with no session

- **Where:** `packages/server/src/api.ts:402-415`. The comment says a guest may read ("they should be able to see the chat"), but
  since Dec 2 there is no town for guests where sign-in is set up, and `docs/areas/chat.md` says guests never get players' lines.
- **Reproduction (run, `s1.js`):** a plain `fetch("/api/live?town=0")` with no cookie returned `town.lines` with each line's account
  id, name and text. The age gate here is the `hc_age` cookie, which a script doesn't send.
- **Fix:** where `signInRequired(env)`, answer only the server's own lines (`enterOnly`) unless the request has a signed-in session.
  Then make the comment and chat.md say the same thing.

### S3. The town's chat ignores the chat opt-in

- **Where:** `packages/app/src/town/chat-net.ts:76-86` (`mayTownChat`, `mayReadTownChat`: signed in and not too young, nothing about
  `users.chat_on`); the global chat is off until "Turn on chat?" is accepted (`components/ChatOptIn.tsx`, chat.md:67).
- **Reproduction (run, `t7.js`, `t10.js`; still `07-computer-chat-consent-dark.png`):** a new signed-in account opens `/town` on a
  computer. The right column says "Chat is off." with **Turn on chat**, and its notice says chat is "at your own risk". The town's
  own box, top left of the same screen, already shows other players' typed lines, and typing in it sends.
- **Why it matters:** a player who never accepted the notice reads and writes typed chat. The two panels on one screen disagree.
- **Fix:** this is a policy call for the director: either the town's box honors `chat_on` (players' lines hidden and the typing line
  greyed with "Turn on chat" until accepted; the bosses' lines still show), or the notice's wording covers the town and shows once on
  a first town visit.

### S4. Body caps are checked after the whole body is read (not confirmed on Cloudflare)

- **Where:** `town-here-api.ts:91-93` and `hidden-room-api.ts:100-102` (both before the account is read), `town-chat-api.ts:183-185`:
  `await request.text()` and then the length check. `api.ts:818` (the claw), `:991` (a report) and `:1041` (solo start and finish)
  call `request.json()` with no cap.
- **Reproduction (not run):** a chunked POST of 50 MB to `/api/town/here` has no `content-length`, so the Worker buffers all of it
  before the check.
- **Fix:** `readCapped` (`problems.ts:145`) already stops at the cap; use it on these routes.

### S5. The zoom buttons are a two-state leftover on a five-step zoom, and nothing greys at the ends

- **Where:** `packages/app/src/town/Town.tsx:271` (`zoomedOut`), `:1613-1616` (`aria-pressed` from it), `:2336` and `:2917`
  (`onZoom(zoomTarget > f.streetZoomStart)`), `town.css:350` (the pressed half goes dark).
- **Reproduction (run, `t3.js`; stills `01-phone-320-street.png`, `02-phone-zoom-farthest.png`):** open `/town`. The town opens at
  step 2 of 0 to 4 with "+" dark. Tap "−": step 3, and now "−" is dark. Tap "−" again: step 4. A third tap does nothing, and "−" looks
  the same as before. Tap "+" four times to step 0: a fifth tap does nothing, and "+" isn't greyed.
- **Why it matters:** the dark half reads as "pressed" or "selected" but only says which side of the opening step you're on, and a
  button that does nothing looks live. Eric's rule is that an option that doesn't apply shows greyed.
- **Fix:** drop the pressed look in the town (keep it in a room, where the zoom really has two states), and set `disabled` with the
  greyed look on "−" at the last step and "+" at the first.

### S6. A phone's controls are 27 px, and a pinch does nothing

- **Where:** `town.css:284-300` (`.town-key`, 27 × 27), `:329-360` (`.town-zoom` 57 × 27 for both halves, `.town-recenter` 27 × 27);
  `Town.tsx:2795-2814` (`onDown` follows one pointer; zoom is the buttons and the wheel, `:2894`).
- **Reproduction (run, `t2.js`, `t13.js`):** at 320, 360, 390 and 820 px wide every arrow key measures 27 × 27, each zoom half about
  28 × 27, the focus button 27 × 27, with 3 px between them. A two-finger pinch on the map leaves the zoom at 2 (and the page's own
  zoom at 1).
- **Why it matters:** CLAUDE.md asks for big tap targets on a phone; the bar's buttons are 44 px and these are well under. Zoom on a
  phone is reachable only through the smallest target on the screen, and pinch is what a phone player tries first. On a tablet the
  cluster is tiny in the corner (`09-tablet-820.png`).
- **Fix:** on touch devices give the keys, the zoom halves and the focus button a 44 px hit area (padding or a larger box; the drawn
  size can stay), and make a pinch step the zoom in or out once per gesture, through `setZoom`.

### S7. Nothing in the town tells a first-time player how it works

- **Where:** `packages/app/src/tutorial.ts:26` is all there is ("Chess Town: Your town of chess games and rewards.", on home). No tip,
  coach mark or first-visit line exists under `packages/app/src/town/` (Squads has three coach marks; a first 50 v 50 has coach lines).
- **Reproduction:** a new account opens `/town`. Nothing says a tap walks, a held press runs, a drag looks round, what the round
  faces at the screen's edge are, that the small map opens large on a tap, or that a home, a boss and a table each open a card. The
  arrow pad has no label, and the chat's only hint is the faint "Tap here to type".
- **Fix:** three coach marks in Squads' style on a first visit (walk: tap, hold or the arrows; the edge faces and the map; the homes,
  bosses and tables), with "Don't show these again". Mockup to Eric first, as it's new.

### S8. Entering a room on a phone: your pawn is hidden by the doorway and the bottom quarter is blank

- **Where:** `packages/app/src/town/shops/ShopRoom.tsx` (the start camera, `:1481` `S.startZoom`; the near fade, `:2666`, `:4033`
  `nearGone` / `nearFull`). The area page says the front wall fades "as you stand at the door"; the doorway's frame and curtains don't.
- **Reproduction (run, `t4.js`, `stills.js`; still `05-phone-room-entry.png`):** 390 × 844, tap Babur's Circus, **Go in**. Your name
  tag shows over the doorway but the pawn is behind its curtains, and from about y = 640 down the screen is the page's plain color
  with the controls floating on it. Walking up a few squares fills the screen.
- **Why it matters:** the first frame of every room visit looks unfinished, and you can't see yourself.
- **Fix:** start the room's camera one or two squares further in (or clamp it so the floor's front edge sits at the box's foot), and
  fade the doorway piece the way the front wall fades.

### S9. Lag: night costs about 45% more script a frame than day

Measured with the town's own frame report (`/town?report=14`), a phone 390 × 844 at pixel ratio 2, the CPU slowed 4x, an arrow-key walk
down, left, up and right for 13 s (`review-scripts/perf1.js <rate> <query> walk <dpr>`). One run each, so read differences under about
10% as noise. "Our frame" is every part but "Outside our code"; the software renderer makes that last part meaningless here.

| Run | Our frame (ms) | Ground | Placing & sorting | Buildings | Props | Others | Lights & tint |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Day, no snow | 7.1 to 8.5 (two runs) | 2.0 to 2.4 | 1.7 to 2.2 | 1.0 | 0.7 to 0.8 | 0.1 to 0.2 | 0.01 |
| Day, snow | 9.4 | 2.5 | 2.0 | 1.0 | 0.9 | 0.2 | 0.6 |
| Night, no snow | 10.4 | 2.2 | 2.1 | **2.65** | 0.8 | 0.25 | 0.3 |
| Night, snow (tonight's town) | **12.1** | 2.5 | 2.3 | **2.7** | 1.1 | 0.2 | 0.9 |
| Night, snow, `?crowd=60` | 13.2 | 2.2 | 2.4 | 0.8 | 1.8 | **2.2** | 0.9 |
| Day, not slowed | 2.1 | 0.6 | 0.5 | 0.3 | 0.2 | 0.05 | 0 |

- **Night:** Buildings go from about 1.0 to 2.65 ms. The cost is the walls' and fronts' lit windows, one glow lookup and one `lightT`
  call a glow piece a wall strip: `render.ts:2313` (`wallGlowOf`), `:2235` (`glowOf` / `frontGlowOf`), `:2411-2416`. The software
  renderer's own time rose about 30% at night too (the additive light layer), which suggests more GPU work on a real phone.
- **Snow:** about 0.6 ms in "Lights & tint" (the flakes) and about 8% more rendering.
- **Night with snow** is 12.1 ms of a 16.7 ms frame on the slowed phone before the GPU and the browser do anything. That is the state
  every evening player has this winter.
- **By day** the ground and "placing and sorting" are more than half of our frame.
- **Small and certain:** `render.ts:3382-3391` fills `namesDrawn` every frame for the `__townNames` hook, which no test or script
  calls (S11).
- **Not measurable here:** the real GPU cost. Rendering time went from 19.5 to 61 ms between pixel ratio 1 and 2 in software, so
  fill is the larger share; on a phone that is 4x multisampling at ratio 2. Worth one `?report` screenshot from Eric's phone at night.
- **Fix (Eric's rule: cut the corner when it costs frames):** draw a wall's glow as one quad a wall instead of one a strip, or skip
  side-wall glows past a few squares from the camera; at night drop the flakes' count. Measure against this table.

### S10. The large map: 22 px faces, no names, no legend

- **Where:** `packages/app/src/town/TownMap.tsx`, `town.css:906-918` (`.tm-face`).
- **Reproduction (run, `t9.js`; still `03-phone-large-map.png`):** tap the small map. Sixteen boss faces at 22 × 22 px on a see-through
  plan, with no names and nothing saying a tap walks you there.
- **Fix:** a name under each face (or on a tap, before the walk), 44 px hit areas, and an opaque backing.

### S11. Dead code that ships or misleads (the dead-code helper's list; I checked the lines marked ✓)

Each is real weight in the bundle or a trap for the next reader. Line counts are estimates.

- **The old Colosseum picture's path, about 60 lines.** `render.ts:1721-1723` calls `drawHouse` only for a place without a box, and
  every place has one. Dead: `drawHouse` (`render.ts:3823-3856`), `drawStatues` (`:1332-1339`), `houseTop` (`:3858`), the fallbacks in
  `lens` (`:1262-1270`), then `houses/coliseum.ts:302 statueSpot` and `:66 STATUE_OFF`.
- **Canvas 2D fallbacks, about 66 lines.** The 2D painter is built only after a failure (`Town.tsx:1819-1830` ✓) and the loop checks
  `failed`. Dead: `fillRuns`' path branch (`render.ts:1626-1637`), `paintBoard`'s else (`:3094-3111`), `blitSoft`'s scratch path and
  `softs` (`:3793-3819`, `:744-751`), and the 14 optional `Painter` members kept for the stub.
- **The zoom-out factor, about 30 lines.** Every `setView` passes zoom 0 (`render.ts:1152` `const z = 0` ✓). `zoomOutHeight`,
  `zoomOutBack`, `zoomOutPitch` and `zoomOutRim` (`feel.ts:281-288`) are always multiplied by 0; one test passes 1 and keeps them alive.
  Someone tuning them will see nothing change.
- **The old boss roaming, about 25 lines.** `streetHome` always sets `wander` (`world.ts:364-370`), so `bossesRoam` past `streetRoam`
  (`world.ts:1336-1352`), `bossGround`'s else (`:535`) and the feel keys `bossRoam` and `bossWalkSquares` (`feel.ts:516-518`) never run.
- **`ALL_HOMES`' `cx` and `cy`** (`world.ts:301-357` ✓) are the old 46 × 46 town's squares; `streetHome` overwrites both, and the
  comment above still describes the old spread.
- **`TOWN_FEEL` keys nothing reads:** `mapBandPx` (`feel.ts:210`), `farHaze` (`feel.ts:630`).
- **CSS, about 40 lines:** `town.css:25-64`, every `.town-screen.in-frame .town-bar …` rule and `h1.town-shop-name` ✓: the bar renders
  only outside the frame (`Town.tsx:1269-1291`) and no code names `town-shop-name`.
- **`__townNames`** (`Town.tsx:3081-3082`) has no user; with it go `Renderer.namesList` (`render.ts:3395-3409`) and the per-frame
  `namesDrawn` bookkeeping (`:3382-3391` ✓).
- `picture-service.ts:167 dropAll` has no caller.

**Fix:** one cleanup PR per bullet, the targeted lane (they touch `render.ts`), frame rates measured since they're on the draw path.

### S12. Other players move late, and a lost tab's pawn can stand for five minutes

- **Where:** `packages/app/src/town/here-net.ts:325` (a beat on a change, else every `beatSec`, 5 s; the others come back only in a
  device's own beat's answer), `:351` (the leave goes out on `pagehide`); `town-here.ts:50-51` (`silentAfterSec` 20, then
  `hiddenBootAfterSec` 300).
- **Reproduction (run, `t12.js`, two signed-in phones in one `?townroom=`):** Bo walks three squares; Ann's screen has him on the new
  square 6.5 s later. Bo's browser is closed without its `pagehide` running; 70 s later Ann still sees him standing there (by the
  settings he stays up to 5 min 20 s).
- **Why it matters:** two players "standing together" see each other up to a beat behind, and an app killed on a phone (iOS often
  sends no `pagehide`) leaves a pawn others can tap.
- **Fix:** a faster beat while another player is within a few squares (say 1 to 2 s; the server's cost is the same call), and drop a
  silent device after about 30 to 60 s rather than treating silence as a hidden page.

### S13. The area page says things the code no longer does

`docs/areas/town-square.md` is 1,738 lines and its "How it works" still tells the old round town's story under a note that says so.
Outside that note, these are wrong today (the dead-code helper's list, spot-checked):

- `:1552-1557`: `town-camera.test.ts` "wrapping both ways" and the fourteen-home layout. The file has no layout test and the world
  wraps east–west only.
- `:1498`: "`houses/` (one file per home, fourteen in all". There are 21. `:79`: "fourteen homes spread evenly"; homes stand on the
  plan's lots, 16 in a player's town.
- `:290-291`: `boardCache` "Canvas 2D only since Nov 25". It isn't in the code. `:1299` `HOUSE_COLISEUM_STREET`, `:1363` `queueTags`,
  `:251-252` `farReach` / `drawFarColiseum`, `:82` `WALK_ROWS`, `:256` `PARK_PLAN`: none exist.
- `:1351`: the pill's "· 2D". No frame runs on Canvas 2D. `:73`: `startZoomedOut`; the key is `streetStartZoomedOut`, false.
- `camera.ts:8` and `paint.ts:4-7` say the same stale things in code comments ("wraps both ways", "Canvas 2D (the default)", `?gl=1`).

**Fix:** a docs-only pass (light lane) that cuts the old town's story down to a short history section and leaves "how it works now".

---

## Nit

- **N1. The chat's hint is unreadable over art.** "Tap here to type" (faint gray by design, `town-chat.css:149-160`, `--chat-hint`)
  lies over the Colosseum at 320 px (`01-phone-320-street.png`), over a tree on a computer (`07-…`, `08-computer-1024.png`) and is
  invisible on a room's floor (`05-phone-room-entry.png`). A slightly stronger gray, or the box's tint behind the hint alone.
- **N2. The Colosseum's card covers the small map on a phone** (`04-phone-colosseum-card.png`; the card at x 133 to 312, the map from
  279). `placeCard` keeps cards off nothing; keep it clear of `MAP_BOX` as the chips are.
- **N3. Back twice.** On `/town` opened directly (a bookmark, a reload), Back asks "Leave Chess Town?"; a second Back with the sheet
  open leaves to whatever came before, since the first Back already left the town's step (`App.tsx:1259-1263`). And Back during a
  table's ranked search asks to leave the town rather than cancelling the search (`10-phone-table-search-back.png`). Push the step back as the
  sheet opens, so a second Back is Stay.
- **N4. A resize after a start-up failure may draw a 2D frame under the message (from the code, not reproduced).** The
  `ResizeObserver` calls `draw()` with no `failed` check (`Town.tsx:2258-2260`, `:2304-2306`), while the comment at `:1823` says no
  frames run. Add the check.
- **N5. The farthest zoom on a phone** leaves the lower half of the screen empty ground, and faded name tags overlap ("Bishop Bo
  (bot)" over "Pin Pete (bot)", `02-phone-zoom-farthest.png`).
- **N6. Switches any player can use:** `?sky=`, `?snow=`, `?fps`, `?report`, `?crowd=N` (up to 100 local pawns) and `?back=2d` are
  read without the test-switch check (`test-switches.ts:114`, `Town.tsx:2064`, `ShopRoom.tsx:4297`). Deliberate while the site is
  behind Access; gate them before launch. `?introPreview` and `?back=2d` aren't in the area page.
- **N7. Unused exports, hooks and helpers** (Rollup drops the exports; they cost readers, not players): `boxes.ts:667 WORLD`,
  `buildings.ts:25 DESIGN_NAMES`, `camera.ts:171 fromCam`, `dressing.ts:16 sidewalkTile` and `:83 gardenFence`,
  `home-boxes.ts:263 HOME_DOOR_PX`, `kit/draw.ts:134 facingSouth` and `:206 anchorAt`, `shops/crumple.ts:147 crumpleMesh` and
  `:190 crumpleAt`, `shops/bakery-kit.ts:291 handWidth`; `__townGather` (`Town.tsx:2989-2998`); `e2e/helpers.ts:928 quickTap`;
  the drag-to-pan fields set at `Town.tsx:2805` and never read (`cx`, `cy`, `kx`, `ky`), with `rowSpan`; `paint-gl.ts`'s
  `quadraticCurveTo` and `arc` (`:1901-1918`), which nothing calls; the constant switches `rimLine` (false), `floatingNames` and
  `signNames` (true), `streetStartZoomedOut` (false), and `WRAP`'s north–south half.
- **N8. Ten sidekick pictures are built and never fetched** (`ShopRoom.tsx:443` globs all 27; rooms use 17; about 149 KB of files).
  And `houses/*.ts` (418 KB of source) is still bundled though devices paint none of it since Nov 28: a split job, not a deletion.
- **N9. Staging only:** `live-hub.ts:264-268` makes a `TownChat` for every `?townroom=` name and never deletes it. Cap it at 50 as
  `chatTest` is.
- **N10. Known and documented, still felt:** resizing a mouse window across 1,024 px restarts the town at its start square
  (`t10b.js`).

---

## What held

Checked and working as the area page and Eric's rules say:

- **Layout:** no overlap among the chat box, the map, the controls and the edge faces, and no page scroll, at 320, 360, 390, 820
  (both ways up), 1024, 1280, 1440 and 1920 px. A phone on its side shows "Turn your phone upright to play". Seven 40 px bar buttons
  fit at 320.
- **Walking:** a tap, a held press (a run), a drag (a look round that snaps to a quarter), the arrow pad, the arrows and WASD, the
  wheel; keys never walk while you type in the town's chat or the global chat, or under a page layer or a notice.
- **Cards:** a boss ("Challenge alone", then Fight / Stay), a home ("Go in"), a table (Ranked, Casual greyed), the Colosseum; a
  boss at his door takes the tap, as designed. A table's Ranked opens the search and Cancel leaves you seated.
- **Leaving asks first:** the bar's back, the back gesture, the side menu; Escape is Stay; Forward after Leave stays home. Quests,
  Shop and Friends open over the town and Back closes them with the town as it was.
- **The chat box:** tap to type, Enter sends, Escape closes, the three modes, the box's place and size the same in each; a refused
  send keeps your words and says how long to wait. A room sets the box's tone.
- **Away:** the zzz, the drop to home with its notice; typing counts as input.
- **A lost graphics context:** a short loss comes back; one that doesn't reloads once, then "The town didn't load. Please retry."
  with Retry, which works (`11-phone-town-didnt-load.png`). The old town never shows.
- **The server (the helper's list):** the account always comes from the session; names and looks from the database; bans gate every
  town route; the claw machine's roll, spend and prize are one batch keyed by the request; the Hidden Boss's room can't be overfilled;
  watching needs an account; the test switches are checked against the server's own setting; the chat renders as text, never HTML.

## Not covered

- A real phone's GPU, heat and memory (headless software rendering only).
- The claw machine, the rides, the Battle Tower's desk, the shop building and a boss's challenge intro, hands-on. The helper read the
  claw's server side; the rest got no more than a look.
- A real boss fight from the town and back, and a ranked table game between two players.
- Guests where sign-in is set up (the local server has none, so a guest walks in).
