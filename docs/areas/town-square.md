# The town square (/town)

Boss raid's coming home: a small round world where players walk around and meet the bosses at their homes (the plan:
`ROADMAP.md`, "Boss raid: the town square"). **Slices 1 to 3** are the world alone, on a hidden address: the sky by
the time of day, the curved ground, all fourteen boss homes with their bosses roaming near them, the bots (twenty since Oct
28: six pawns and the bosses' fourteen sidekicks) and you; slice 4
added the press, the trail and the cards; **slice 5 the Colosseum** in the middle; **slice 6** made the Colosseum about
twice its size, the map bigger, and put **the park** with its ten chess tables in front of its gate; **the lights** (Oct 27) light the park's lamps and the homes' windows at dusk and night; **the chat log** (Oct 28; v2, v3 and v4 the same day) is one box in the top left corner, with a chat icon and a gear in the header, where the bosses and their kids say a line now and then and signed-in players type (tap the box to type); **name tags** (Oct 28) show only near you by default, a boss's sidekick's in blue. Home's **Chess Town** button (Oct 26, Eric, as the Boss Arena card; since Nov 1 a little town scene under PLAY)
opens it, and the computer's side menu's Chess Town item; the address `/town` opens it directly too (`hunchess.com/town`,
behind Cloudflare Access like the rest of the site). Phone and computer; **on a computer it sits in the front door's frame** (Oct 29, below).


**Since Nov 13 the street town (below, "The street town") is everyone's town, players' and guests' alike, and the old Canvas 2D town's
code is gone** ([2026-11-13-street-town-for-everyone.md](../decisions/2026-11-13-street-town-for-everyone.md)): its 46 × 46 map, park,
lamps, start (22, 17), zoom-out camera, drag-to-pan and Colosseum picture. Much of "How it works" below tells the old town's story (its
layout, its camera); where it and "The street town" differ, the street town is how it works now. `ADMIN_TOWN` (`town/admin-town.ts`) still
gates the admin-first bosses' homes (core's `BOSS_ADMIN_FIRST`: Timber's, Dash's, Rolling Dough): in a player's town their lots are left out
before the rows are laid (`street.ts lotHere`), so each row fills the place with look-alike fronts. Test: `packages/app/test/town-player.test.ts`.
## How it works

- **The page.** `App.tsx` mounts it at `/town` the way it mounts `/autochess`; `town/TownPage.tsx` loads the rest with a
  dynamic `import()`, so none of its code, art or styles are in the main bundle. The back button goes home (and the
  address back to `/`). Stockfish isn't warmed on this page, and nothing of Maia's loads
  while you walk round it (Eric's frame-rate rule, `docs/rules/eric.md`); a game with a bot loads it when it opens.
- **Layout.** A slim bar, then the world fills the rest of the screen. **A phone's bar (Nov 22, Eric: "I don't think we need the word
  Chesstown here ... we should be adding more icons ... they should be the same as the main menu, so it's not confusing on mobile"):**
  the back button, then the map, the chat icon ("The chat log"), home's **Quests, Shop & crates and Friends** and the gear (Town
  settings), all in home's top bar's buttons (`.fd-icon-btn`, home's outline icons; `PageButtons` in `TownChatTools.tsx`, town.css); the
  title ("Town square", a room's name) for screen readers only. Quests, Shop & crates and Friends (Play with friends' sheet) open over
  the town as page layers (below), never leaving it. Home's sizes: 44 px buttons, 18 px margins, 10 px gaps (6 px below 430 px); seven
  fit every phone, never under 40 px: 4 px gaps below 390 px, 40 px buttons below 375 px, 4 px gaps and 8 px margins below 352 px (320 px
  exactly). The same bar inside the rooms. **On a computer (Oct 29, Eric) the town sits in the front door's frame:** the side
  menu on the left (Chess Town marked as where you are) and the live panel with the global chat on the right, as on home, and the
  town filling the center column's box, edge to edge (`.fd-center`, which is home's middle box: the same left, top, width and
  height at every size from 1024 px up; the box is as high as the window, so at 1024 to 1279 px, where home's own box grows
  taller than the window and scrolls, it's the window's height). No bar there since Nov 7 (Eric's mockup): the map, chat and gear
  buttons are in the right column's top slot under "TOWN" (portaled from `Town.tsx`), in the town and its rooms. The buttons, the chips,
  the cards and the chat box are all inside the box. A computer is a window 1024 px wide or more **with a mouse** (`(hover: hover)
  and (pointer: fine)`, `COMPUTER` in `TownPage.tsx`, the same test the desktop board uses): phones, tablets (a tablet on its side
  included: touch) and a mouse window narrower than 1024 px have the whole screen and both icons at the right, as before.
  `TownPage` wraps the town in `FrontFrame page="town"` there (`fd-on-town`, 1080 px at most, as home's), and the town adds
  `in-frame` to its screen (`town.css`: in the page's flow, the window's height, not fixed). On a computer **the chat icon sits right
  after the "Town square" title and the gear alone at the right end** (`town-chat.css`: the tools' box `display: contents`, the gear
  `margin-left: auto`): the chat's place was hard to see at the far right. **The side menu's Play with friends, Daily Quests, Shop & crates and Profile open
  over the town** (Nov 22, Eric: "you should be able to just click play with friends, daily quests, shop in crates, and profile without
  exiting out of Chesttown"; [decision](../decisions/2026-11-22-town-desktop-layers.md)): a page layer (`components/PageLayer.tsx`
  `inColumn`, App.tsx `townLayer`) over the town's middle column only, the town mounted under it as it was (your pawn, the chat, a party,
  the server's presence; since Nov 30 it draws no frames and doesn't re-dress your pawn while a layer covers it: `covered`, the `squeeze` pause), the side menu and the right column as they are and usable. The shop and your profile are their own screens in
  the page's 920 px column; Daily Quests and Play with friends are home's cards over the town dimmed. The open page's item is lit; another
  of the four switches the layer in place; Back, Escape, the back gesture (one history step of its own) and Chess Town close it; no key
  reaches the town under it (typing in the right column's chat goes on). What leaves from inside it (a lobby made or joined, Settings,
  your friends) asks first. Main menu (it was Play until Nov 22), Boss Battle, Settings and your friends leave the town (`goHome` in `App.tsx`
  closes it), Chess Town opens it again. On a phone (and any window without the frame) the bar's Quests, Shop & crates and Friends open
  the same layers over the whole screen (the shop in its page's own frame, as the inventory layer). Leaving asks "Leave Chess Town?" first (`town/LeaveTown.tsx`; Stay focused,
  Escape is Stay; both set in layout effects so a key in the sheet's first frame isn't lost, Nov 10), from the street and inside any building
  (Nov 13): the side menu, back, the back gesture, an invite's Join (`setInviteHost` in `App.tsx`: Stay keeps the invite) and a profile's
  Challenge over the town (Stay makes no game). The town pushes a step of its own into the history as it shows (`TOWN_STEP`, App.tsx), so
  the back gesture always has a step to take and asks, even with nothing of the app's before the town; the town left another way leaves
  that step behind, and a back onto it just puts the address back to `/`. Known limit: resizing a mouse window across 1024 px adds or takes away the
  frame, which starts the town again at its start square. The world never assumes a screen size: it fills its box and works its camera out
  from the box's shape, so the panels Eric designs around it can change without touching it. The back button, the chat icon, the
  gear and the buttons stay put. **The buttons** (Eric, Oct 28: "remove the 'Back to me' button … replace with circular focus
  icon … zoom button on left, focus button to right but are in the bottom right corner") are one row in the map's bottom right
  corner, 14 px in: the arrow keys on top (see "Arrow keys" below), and under them, together as wide as the keys (87 px, right-aligned),
  the −/+ pair (57 × 27) and then the **focus button**, a round white button as high as the keys (27 px) with a ring, four
  ticks and a dot (a map's locate-me, our own inline SVG) and no words; its accessible name is still "Back to me" and it does what
  "Back to me" did (the camera comes back to you). `.town-controls` is the row's box: the edge chips, the statue close-up and the
  chat box (`clampBox`) keep clear of it (`keepClear`, `buttons()`), so they follow it to its new place; the town card has never
  been kept clear of them (the buttons draw over a card), and a row 36 px high covers less of it than the stack did.
  **Since Dec 4 (the town audit's S5 and S6; [decision](../decisions/2026-12-04-town-controls.md)):** on a touch screen (`pointer: coarse`)
  every control is 44 px, 4 px apart (the keys 140 px across, the −/+ pair 92 × 44, the focus button 44 × 44; the corner 140 × 142), in
  the same layout and the same corner; a mouse's stay 27 px. One size lays the corner out (`--key`, `--key-gap`, `--key-icon` on
  `.town-controls`, town.css). **Inside a shop they stay 27 px for now** (`.town-inside`; [decision](../decisions/2026-12-04-shop-keys-stay.md)): the rooms' cards and taps were laid out for that size. **− and + each grey at their end** (`disabled`): − at the farthest of the five steps, + at the closest,
  both live in between; the dark "pressed" half is gone. Inside a building, whose camera has two steps, one of the pair is always greyed.
  The cost on a phone: the statue close-up fits above or beside a bigger corner, so it is a size smaller on short or narrow screens (its
  quote's letters 10 px at 390 × 664, 7.5 px at 320 × 568), and a figure standing just right of and below your pawn can be under a key.
  **The first-time hint (Dec 4, the audit's S7; Eric: "the white's the way to go"; `town/hint.ts`):** a white bubble over your pawn,
  "Tap where you want to go." (a computer: "Click where you want to go."), on a first visit. Your first walk takes it away and it never
  comes back on that device (`brc.townMoved`). `.town-hint` is in the page only if you hadn't walked before this visit; the town's loop
  places it over your pawn's head (`Renderer.headOf`) while it shows; `pointer-events: none`, so a tap goes through it. Test:
  `e2e/town-controls.spec.ts`, the Dec 4 check.
- **The camera** (`town/camera.ts`, pure math): a pitched pinhole camera over a ground that drops away from the focus
  point (a small round world), cut at a rim that forms the horizon. Two tuned sets, the phone's and the computer's,
  blended by the box's width / height (0.6 = all phone, 1.4 = all computer). Zooming out raises the camera, moves it back,
  pitches it down and lets the rim reach further; the page opens zoomed out (`startZoomedOut`). The world is 46 × 46 squares (40 × 40 until slice 6) and wraps both ways. A tap picks the
  nearest drawn square under it (`pickSquare`). The far band of ground dissolves into the sky; things in it fade, haze
  and blur, and are drawn whole, never cut by the rim. (Each is softened through a scratch canvas of its own that frame,
  cleared only where it's used: `blitSoft`. Oct 28: one shared canvas, the size of the biggest picture it ever held,
  cleared and copied whole for each thing, cost the frames south of the park, where the whole park and the Colosseum
  are in the far band. docs/decisions/2026-10-28-bots-rotation.md.)
- **The layout** (`town/world.ts`, `HOMES`): fourteen homes spread evenly round the middle over the world that wraps, so
  neighbors stand 8 to 10 squares apart (and in an admin's town a fifteenth and sixteenth, **Timber's Lumber Lodge** and **Dash's Kicks**, Nov 3, below); the Colosseum on its 12 × 12 ground (`COLISEUM`, columns 17 to 28, rows 28 to 39),
  its gate facing south onto its apron (`APRON`: columns 17 to 28, rows 25 to 27, paved, kept open for people to gather),
  then a walk of 4 rows (`WALK_ROWS`, the promenade paved across it), the park south of that (`PARK`, below; it stands back
  from the Colosseum since Oct 26: `docs/decisions/2026-10-26-town-square-park-stands-back.md`), and your start (`START`,
  22, 17) in the park on its promenade, between its two rows of tables nearest the Colosseum, facing it. Ginger Igloo and Grex's Fireworks stand side by side, and so do Hollow Peak and Moo &
  Moon Meadow. Folio's Folded House (Oct 27, the 14th: `docs/decisions/2026-10-27-folio-wired.md`) stands east of the
  Colosseum (35, 30 since Oct 28; it was 33, 30, only 3 squares from the Colosseum's ground: `docs/decisions/2026-10-28-town-chat-v2.md`),
  the one gap on the ring round the middle where its nearest neighbors (Big Boy's Crib 8.1, Sawyer's Woodshed 8.6, Smudgy's
  Gallery 10 squares) keep the 8 to 10 the homes keep, 5 open squares from the Colosseum's ground (as Smudgy's Gallery is) and its
  roaming ground clear of the Colosseum and the park; its ring the
  vermilion of its seal; at dusk and night its doorway's lamplight, its paper front wall glowing faintly like a paper
  lantern's, and a pool of light before the door. Placement is free to change while the town is a prototype (Eric, Oct 26: "where things are on the map is
  not an issue. If we need to move buildings around… It's all prototype"). The map: `docs/decisions/2026-10-26-town-square-slice-6.md` (slice 3's smaller one:
  `docs/decisions/2026-10-26-town-square-slice-3.md`).
- **The world** (`town/world.ts`): the homes (3 × 3 plots) and the Colosseum (`COLISEUM_PLACE`; homes and the Colosseum
  are `Place`s: a name, a chip color, a middle, a half-size and where the picture's foot stands), the walk (square to
  square, around the homes and the Colosseum, by breadth-first search), the bosses' roaming and their lines (their `SELECT_LINES`, one at a time, only from a boss on
  screen, each once a visit and then quiet: `characters/said.ts`, [bosses.md](bosses.md) "Lines said once a visit"), and the bots. **Everyone in the square is a `Person`** (`{ id, name, look, you, walker }`) in one list,
  `town.people`; the bots are one source that moves its people. The drawing and the taps read only that list, so real
  players (rooms of up to about 75 to 100, fed by a server, later) can replace the bots without touching either.
- **No town for guests where sign-in is set up** (Dec 2, [2026-12-02-guest-limits.md](../decisions/2026-12-02-guest-limits.md)): Chess Town shows greyed and opens the sign-up
  prompt, `/town` and `/tower` go home, and `/api/town/here` refuses a guest (`guestsOut`). What follows about guests holds locally only.
- **Away and guests (Nov 7, #542; [2026-11-07-town-afk.md](../decisions/2026-11-07-town-afk.md)).** No input for 1 min (`TOWN_AFK`): a pixel "zzz" by your pawn (`zzz.ts`), town and shops; 5 min idle or hidden: home, "You've been dropped from the town" (`afk.ts`, `here-net.ts`, `AwayNote.tsx`). A challenge and the claw machine hold the clock. The loading screen holds only the idle clock: in the background as the town loads still counts (Nov 14, `AwayClock.setLoading`; [2026-11-14-flaky-round5.md](../decisions/2026-11-14-flaky-round5.md)).
  Signed-in devices beat `POST /api/town/here`: real players walk in each other's town in their outfits; the server drops away ones itself (`server/src/town-here.ts`). Since Dec 4 (the town audit, S1) a beat's square must be one of the map's (core's `TOWN_MAP`: 54 × 54; twice as wide for the doubled test town where the test switches are on; else 400 "Not a beat."), and each device is sent at most 100 others (`TOWN_AFK.maxShown`). When the town holds more, they are the 100 nearest the device's own pawn, by the larger of the columns and the rows apart (the review of #1231, S-5; [decision](../decisions/2026-12-04-town-audit-review-fixes.md)): another account takes a place in your view only by standing nearer to you than the player it hides. It was the first 100 to have come in, then for a day the 100 whose beat was newest, which 100 accounts beating once a second filled for everyone. A guest watching has no pawn and gets the newest beats. Guests watch (outfits, no names), read the chat (typing greyed: "Make a free account to chat."), and after 30 s get "Make an account to keep exploring" (their clock starts once the town is drawn, not under its loading screen, Nov 13). Switches `?townafk=`, `?townroom=`, `?townguest=`; hook `__townHere()`.
- **The drawing** (`town/render.ts`): one canvas, one `requestAnimationFrame` loop (in `Town.tsx`), stopped when the screen
  closes or the tab is hidden; device pixel ratio capped at 2; nothing allocated per frame on the hot path (square colors,
  fonts, gradients, clouds, pawns and every boss and home frame are made once, the frames the first time they show).
  **V8's shapes (Dec 6, [decision](../decisions/2026-12-06-town-stutter.md)):** a scratch point the frame writes into is made by
  `newPt` / `newXY` (camera.ts) or `newPose` (world.ts), classes, never an object literal: every `{ x, y, … }` literal shares V8's shape
  with the app's JSX (`<rect x="4" …/>`), whose strings make `x` and `y` box every fraction stored. And public class fields are built
  as written (vite.config.ts `esbuild.supported`): lowered for es2020, the Renderer and the WebGL painter were slow dictionaries.
  Measure with `scripts/town-stutter.mjs` (Eric's walk at 1360 x 948, the CPU slowed: GC, allocation, our JS a frame, the report).
  **The ground on the GPU (Dec 6, round 2, [decision](../decisions/2026-12-06-town-stutter-round2.md)):** with WebGL the ground's
  squares are one mesh made once (`ground-gl.ts`: a square of the grid round the focus, `groundGridR`, its seam and its face), and its
  vertex shader does what `turnedSquares` and `drawSquare` do on the CPU (the projection, what's left out, the haze's step, the kind of
  ground, `groundKindAt`, and the seam's inset); a frame sets the camera's numbers, and each square's kind and sight (a byte a square)
  are uploaded only when they change. The 2D canvas still works the squares out itself, and so does WebGL with `?ground=cpu` (anyone's)
  or the hook `__townGround(true)`. Any change to the ground's look (its colors, which squares show, the seams) is made in both.
  **Nothing in the page moves in a frame (Dec 6, round 3, [decision](../decisions/2026-12-06-town-stutter-round3.md)):** every frame an
  element moved made Chromium rework the page's composited layers (its Layerize), whatever the CSS. So the edge chips are drawn on one
  canvas the box's size, first in `.town-overlay`, made once and never moved (`.town-chips`; `drawChips`, again only in a frame where a
  chip moves, turns, comes or goes; each place's chip drawn once, `chipArtFor`; the look in `CHIP_LOOK`), and your dot on the small map is
  drawn on the map's own canvas over its picture (drawn once a size), on the large map on a see-through canvas over its portraits
  (`MapDot`, its look in `DOT_LOOK`). A tap on a chip is hit-tested by the town's canvas (`chipAt`: the ring's circle; a press there is
  the chip's, no look round or walk; a mouse over one shows a hand); for the keyboard and screen readers each chip shown has a button
  ("Go to …") in `.town-chip-list`, out of sight and never moved. Tests read the chips and the dot through `__townChips().shown` and
  `__townMapDot(big)`. A new thing over the world that follows it each frame is drawn too, never an element moved
  (`scripts/town-overlay-stills.mjs replica=1`: the drawing beside the old elements, pixel by pixel).
  Since Nov 10 (phone load 3) a picture's pixels are painted the first time it's drawn too (`houses/kit.ts` `paint`: so a paint
  function must not lean on anything that changes after the call; `test/town-paint-lazy.test.ts` checks every picture), and each
  statue's world-scale picture is made when first drawn: opening took 5.8 s to its first frame on a slowed phone, now 2.1 s
  (`e2e/perf.spec.ts`, "Chess Town on a slow phone").
  The buildings' plans (where each one's walls and roof fall on screen) are worked out only when the camera or the sight lines change;
  at rest, with the camera still, each frame keeps the last one's (Dec 3, [decision](../decisions/2026-12-03-town-still-plans.md):
  2.6 ms of a slowed phone's frame; `__townGrid()`'s `planned` counts the frames that worked them out).
  It draws through a **drawing layer** (`town/paint.ts`, Oct 30) with two backends: Canvas 2D (the old town's, gone since Nov 13; it stays
  only as the blank canvas under the failure message) and
  WebGL 2 (the street town's only drawing since Nov 6, `town/paint-gl.ts`; below, "WebGL").
- **WebGL (Oct 30; docs/decisions/2026-10-30-town-webgl.md; the street town's only drawing since Nov 6,
  docs/decisions/2026-11-06-street-webgl-only.md).** It draws the same picture with WebGL 2 in a few draw calls a frame instead of hundreds of canvas calls. `paint-gl.ts` stands in for the part of the 2D
  context render.ts uses (state, transforms, save and restore, paths, clips, strokes, shadows, text, images) and batches the
  frame into textured and solid triangles: textures from the pictures it's handed (`keep`), packed into 2048 px atlas
  pages (layers of one array texture) and uploaded between frames only (`kept`): nothing is uploaded as it's drawn, and a picture not on the GPU is left out (Nov 28, phase 2: "The picture service", below); clips that are upright
  rectangles cut on the CPU, other shapes a stencil bit each; a stroke's shadow (the table's ring, the pressed square's glow)
  worked out per pixel; the far band's softening in one shader pass (no scratch canvases); lights and their cuts in one
  blend; text and the bubble drawn once into canvases. One shader in three builds (solid; with textures; with the soft
  modes too), each draw using the least that covers what it holds: the same pixels, much less work for a software
  renderer. 4x multisampling on a GPU; where the browser would render WebGL in software (no GPU, or SwiftShader in the
  headless tests: `failIfMajorPerformanceCaveat` refuses the first context), none, which halves a frame there (Oct 30,
  later). **It never falls back to today's town** (Eric, Nov 13: he saw the old town on his iPhone; `town/gl-fail.ts`,
  [2026-11-13-town-no-old-fallback.md](../decisions/2026-11-13-town-no-old-fallback.md)). Context lost: nothing drawn until it's back
  (then everything loaded again under the loading card, no time cap: `restoreTown`), however often. A resize (iOS's address bar, the
  town chat's keyboard) draws again only while there's a town to draw (`drawable()`, the frame loop's gate too: not under the loading
  card, while refilling or inside a building; Dec 6, audit pass 3 item 44, [decision](../decisions/2026-12-06-audit-e.md)). Lost
  while the page is hidden (iOS drops WebGL in the background) it waits for the page to
  show, then gets 5 s (`LOST_WAIT_MS`) to come back. Not back, or WebGL failing as it starts (no context, its shader fails): the
  street town reloads once (`/town`, the same query); failing again within 2 minutes of that (`RETRY_WINDOW_MS`, the time kept in
  the tab's session storage), the town's box shows the loading card's look with "The town didn't load. Please retry." and a
  **Retry** button, nothing else (`.town-broken`). No WebGL 2 at all: "Chess Town can't run on this device.", no button, no reload.
- **Straight into a building, and the last town spot** (Nov 27, [decision](../decisions/2026-11-27-town-return.md)): back from a tower
  floor, or with a return point kept as your last spot (`town/spot.ts`: set as a room shows, let go on the street; this device's, by account),
  the town opens inside it (the tower in front of its clerk), the street not loaded (`startTown`'s `defer`) until you go out (`wake`, its
  loading card up). **Only a return point is kept** (Dec 9, Eric: "a switch in the battle tower ... if you left the town, you spawn back
  here after you've left. Everything else you can always just spawn back in the center of town"; `ShopDef.returnPoint`, the Battle
  Tower's alone, `isReturnPoint`; [decision](../decisions/2026-12-09-rooms-one-path.md)): the app closed inside any other building opens
  the town on the plaza; a finished game in another building puts you outside its door, the street loading (the challenge's `stand`).
  Both are one call, `enterRoom`'s "straight" (below, "One way in"). Nobody else is dressed, and no one's tag made, until then either (Eric's rule, Dec 9: nothing from outside the door
  loads or runs until you walk out of it; the street's frames never run before it: `drawable()` is false while loading) (Dec 9, Eric's PC: "10 seconds at 5 frames per second" opening into the
  tower: the preview crowd's 12 riders made their ~80 frames each behind the room, one a frame; `dressLater`, flushed as `loadTown`
  starts, under its card; `?crowdRides=N` puts a test's crowd on rides, `__rideFrames()` counts ride frames made, `?report` says
  "N ride frames made" on a worst frame and after a card). A table's seat, a challenge's stand or a deploy's reload still win. Stockfish's workers end while the town is open
  (TownPage, `pauseEngines`). Hooks: `__townLoads`. Memory: the tower's @perf test (`e2e/mem-probe.js`).
  **Back with no wait (Dec 9, [decision](../decisions/2026-12-09-back-to-tower-card.md)):** while a floor's result shows, its floor room
  and the lobby are loaded quietly (`town/tower-ahead.ts`, started by `useTowerEnd`): the town's and the rooms' code, the scenes, then
  each room's frames painted `SHOP_FEEL.loadSliceMs` a frame (load-slice.ts), only where both rooms' art modules have run on this page
  (`artLoaded`: a module's first run builds its pictures in one task, 0.5 s at 4x). Loaded: "Back to the Battle Tower" opens the room
  from black, no card. Not loaded (a reload mid-floor, a friend's party): the same loading card as the street's, its own lines
  (`LOAD_ROOM`: "Saving your floor…", "Opening floor 3…", "Drawing the room…"; the last spot: "Opening the Battle Tower…"), whatever's
  left painted at once. Either way the room shows only once its first frames settle (ShopRoom `settleFirst`, by `TOWN_FEEL.loadWarm*`,
  no time cap), so its shader and first draws are paid under the black or the card. The street loads only as you walk out of the
  tower's door, under its own card. Hook `__towerAhead()`. Tests: e2e `battle-tower.spec.ts` (`cardProbe`): back with no card and no
  program linked once the room (and the lobby below it) shows; out of the lobby's door, the town's card.
- **A deploy while the town is open** (Nov 15, [decision](../decisions/2026-11-15-stale-tab.md)): its rooms' and intros' code comes
  from the tab's own version's files, which the service worker keeps while the tab is open ([ops.md](ops.md), "A deploy and the tabs
  already open"). Where it can't (no worker yet), `stale.ts` loads the page again and the town comes back where you were: your square
  and facing (for a challenge, where you stood as you called it), and the room or challenge your tap was opening opens again
  (`setPlace` / `takePlace`, session storage, read once; Town.tsx `townPlaceBack`). A room-to-room door or Don Dough's own challenge
  comes back as the home's front room. Every `import(...).then((m) => m.x)` goes through `chunk()` (stale.ts): while the page reloads
  it stops quietly instead of throwing.
  A standing rule (docs/rules/eric.md, "The town never shows an old version"). Each page reports once with its reason (`retry` for
  the page that gives up), nothing else shown (the health view counts them: docs/areas/ops.md, "Health"). The canvas says which backend
  (`data-backend`). Tests: `test/town-gl-fail.test.ts`, `e2e/town-street-render.spec.ts` ("context lost"), `e2e/problems.spec.ts`
  ("without WebGL 2").
- **Taps** (slice 4: `town/press.ts`; cleaned up in slice 5). A finger down presses the square you'd walk to like a
  button: its face dims a little and one bold gold border lies on its edge, glowing outside only, while the finger is
  down; up on the same thing releases it with one short pulse of that border (brighter, a little wider, fading) and you
  set off; moving past `dragPx` first lets it go (no pulse, no walk) and becomes a
  look-around drag. No sound and no vibration (Eric). A small gold ring marks your destination until you arrive, on foot only: never on a ride (Eric, Nov 27; `ring` in `__townRide`). As you
  run you leave about three soft white droplets on the squares you leave, fading out in about half a second (yours only); on a
  ride with a trail, its own mark instead (Nov 1: "Rides", below).
  All their numbers are in `feel.ts`. Every gesture is judged on the touch's own times (Nov 14): a frame that runs while a quick tap's
  release still waits in the queue makes it a run (`press.hold`), but the release, stamped before `streetHoldMs`, makes it a tap again,
  on what the finger pressed (`downHit`: the run had moved the camera, not the finger). `docs/decisions/2026-11-14-flaky-round3.md`.
- **One pawn a square, like chess** (`world.ts`): a walk may pass through people, but nobody ends on a square someone
  stands on or is headed for (`taken`: a walker's goal). A free square is its own end; a taken one, a person or a boss
  ends you on the nearest free square beside it (`spotNear`: the 8 squares round it, then the next ring out, and in a
  ring the one fewest steps away), so several people going to one person ring round them; a home ends you on the ring
  round its plot, the Colosseum (or its ground) on the free apron square nearest its gate (`destFor`), so a crowd at the
  gate grows in a half ring. If two walks end on one square, the later claim gives way to the nearest free square
  beside it (`keepApart`, every tick). Bots and bosses pick their ends the same way.
- **A tap near a home's foot is the home's** (Nov 12, Eric: "more grace where you can click anywhere near or on the building"): its
  picture, its plot (the half-hidden row under its front), its foot row (the row right in front of its front edge across the plot,
  its door square among them: `world.ts homeNear`), a see-through pixel of its picture's box over ground within a square of its
  plot and no other home's (`render.ts pick`), and your own pawn over any of those (`Town.tsx pickTap`; a tap on you elsewhere
  still does nothing). Not the corners beside the foot row, nothing two rows out; people, bosses, tables and statues are picked
  first. Of two homes, the nearer door. It walks you to the door square and opens its card, as a tap on the building does. Test
  hook `__townPick(x, y)` (its key, where you'd walk, the card). Tests: `packages/app/test/town-door-tap.test.ts`,
  `town-world.test.ts`, `e2e/town-street.spec.ts` ("Alfil's Pyramid"). [2026-11-12-town-door-tap.md](../decisions/2026-11-12-town-door-tap.md).
- **Cards** (the prototype's, inside the world's box, over the boss's head or above the home's name, placed every frame;
  a tap anywhere else, or Escape, closes one). **Every card is dark** (Eric's mockup, Oct 28: "dark card" with a "thin warm-gold
  border"): `#20212a`, a 1.5 px `#d9bb8c` border, rounded corners, a tail with the same border pointing at what it's about, white
  words, gold primary buttons (a gradient, dark words), plain buttons dark gray with white words, greyed ones dimmer and flat,
  "Coming soon" gray; every word on it 4.5:1 or better (`town.css`, `.town-card`; the chat's menu keeps the light `.town-btn`).
  Their content, buttons and layout are as they were; only a person's has the picture row (below). A boss says something as its card opens (Eric, Oct 27): its select sound
  (`SELECT_SOUND`), or its own town sounds in turn (`TOWN_SOUNDS`, `townSound` in `characters/boss-select.ts`: Folio's
  murmur, then its "mm-hm"), made ahead in the sound worker as the town opens so a tap never costs a frame. **Hollow's card
  says a line** (Oct 28, Eric's three, word for word, about his sidekick: `TOWN_LINES`, `townLine` in `world.ts`), under
  its title, the next in turn each time his card or Hollow Peak's opens (its confirm is the same card); no other card has
  a line. Its card: its name and **"Challenge alone"**, which asks **"Leave the town
  square?"** / "You'll fight [boss] in Boss Battle." / **Leave** / **Stay**; Leave closes the town square and
  opens the Boss raid screen with that boss's tile picked (`rememberBossPick`, then the screen as the side menu opens
  it); Stay closes the confirm and its card. A home: its name, **"Shop"** greyed (shown, not tappable) and "Coming
  soon"; a home you can go into (a shop: "Inside a shop", below) only its name and **"Go in"**, centered. The Colosseum (slice 5): "The Colosseum", **"Raids with people"** greyed and "Coming soon" (Eric's menu for
  raids with people will live there). The boss stays put while its card is open. Tapping something both opens its card
  and walks you next to it.
- **Arrow keys** (Eric, Nov 4, `town-arrow-keys-v3`; `town/arrows.ts`). Hold an arrow and your character runs that way, square to
  square at a tap's pace, as long as it's held; two held is a diagonal (the axes alternate, one square each); a release stops you after
  the step in progress, and **a tap walks one square** (Eric, Nov 17): the next square is asked for as a step begins (so a hold runs
  on with no stop) but dropped if the key is let go before that step ends, the step easing into its stop from there (`Walker.run`'s
  `holding`, `ease`'s `from`; `town-arrows.test.ts`, "a tap walks one square"); walls, the floor and people stop you as they stop a tap. The on-screen keys (27 px, three across and one up,
  see-through white with a chevron; held: dark, a pixel lower) and the keyboard (the arrows and WASD, never while typing in a box or
  a chat log) feed the same held directions, and the matching key lights while held. A key's walk stands you up, closes a card and
  calls off a game you were walking to, as a tap does. Inside a shop the keys walk you about the room (not during a challenge's intro).
  **Up is up the screen everywhere** (Eric, Nov 5, a standing rule: docs/rules/eric.md): the town's rows run away from the camera and
  a room's toward it, so the walker carries which way its rows run on screen (`Walker.rowsUp`: 1 the town, -1 a room), and both its
  view (a ride's back going up, its front going down) and the keys' step (`keyWalk`, through `screenRow`) turn by it, in that one place.
  Walking is `Walker.run` (world.ts): the walker asks for its next square as each step begins, so a held key runs on without a stop.
  Numbers: `TOWN_FEEL.youStepMs` (the same pace as a tap); the sizes are the CSS in `town.css`. Test: `e2e/town.spec.ts`, "the arrow
  keys"; unit: `packages/app/test/town-arrows.test.ts`. Decision: `docs/decisions/2026-11-04-town-arrow-keys.md`.
- **Looking around.** Drag to look
  around; the focus button ("Back to me") brings the camera back (and, since Nov 13, eases a look round snapped to another quarter back
  to the normal view); − / + (and the mouse wheel) zoom. The chips at the box's edge show the
  bosses whose homes are off screen (the nearest few: `maxChips` in `feel.ts`, 4), and the Colosseum's crown when none of
  it is on screen (among the nearest four, it's placed first, so it always shows); a tap glides the camera there. A chip
  never covers a name tag, a home's floating name, the speech bubble, the −/+ and "Back to me" buttons or a nearer
  home's chip: it slides along its edge to the nearest clear spot, and if there's none it isn't shown that frame (the
  tags, names and bubble note their boxes as they're drawn; the chips are placed last, in `placeChips`).
- **Names.** Each home's name is written by the game, never drawn into its art, both ways at once (Eric likes both; each
  one line in `feel.ts` to turn off): floating over the home, landmark style, as you come within a few squares
  (`floatingNames`), and on its sign board in the signs' own pixel capitals (`town/sign-font.ts`: 3 × 5 letters, drawn
  once per size in whole device pixels), whenever its letters would be at least `signMinCap` pixels tall (`signNames`).
  Every board is 24 pixels tall in the art, so every name reads at the zoomed-out view on a phone.
- **The sky by the time of day** (`town/sky.ts`, pure: the hours and the blend; `town/sky-draw.ts`: the drawing). Four
  looks, dawn, day, dusk and night, on the device's clock (read once a minute), each blending into the next over half
  an hour (`skyHours`, `skyBlendMinutes`; first guesses: dawn 5:30, day 7:30, dusk 17:30, night 19:30). Each look
  (`skyLooks` in `feel.ts`) sets the sky's gradient, its horizon color (which the far ground and the haze dissolve
  into, so the edge is one soft line in every look), a tint over the world (one fill a frame; name tags, bubbles and the
  homes' names are drawn after it, so they read as well at night), the sun (the moon at night: craters, stars, a few
  twinkling) and the clouds' colors; dawn adds a morning mist (more haze over the far ground, into its own pale gold) and
  its sun rises on the other side of the sky from dusk's. The prototype's far-band softening (a blurred copy laid over
  the far ground) is gone (it ghosted the far squares; deleted Nov 13 with the 2D town). The sun and moon sit low over the horizon and shift only a little as you walk round the world.
- **`?sky=dawn|day|dusk|night`** on `/town` holds one look whatever the clock says (for Eric and the tests; nothing else
  reads it).
- **Snow** (Nov 30, `town/snow.ts`; [decision](../decisions/2026-11-30-town-snow.md)): on while `SNOW` in settings.ts holds today (Central time;
  empty: off; Nov 30, 2026 to Feb 27, 2027 for now) or with `/town?snow=1` (`?snow=0` forces it off). The ground's colors go toward snow (`TOWN_FEEL.snow.ground`), and
  the shader's `u_snow` whitens what's drawn with `Ctx.snow`: roof faces and hedge tops all over, a prop's, a town wall's or the Colosseum's tops
  (a texel with clear above, `capTexels` deep). Up to 220 flakes, one per 2,000 px² (`flakeArea`; heavier Nov 30, Eric), solid squares under the tint; none with reduced motion. Never in
  a room. Hook: `__townPaint().snow`. Tests: `town-sky.test.ts` (the switch), `e2e/town-street-render.spec.ts` ("snow").
- **The clouds** are pixel art like the homes (`cloudPixel`): puffs on flat-ish bottoms, each puff shaded as a ball lit
  from the top left, a few sizes and some wisps, spread across the sky with gaps, never on the horizon. Each cloud is
  drawn once per look into a small canvas; a frame only places them (a slow drift and a little parallax).
- **`rimLine`** (`feel.ts`, off): a dark line along the world's rim instead of the haze alone (Eric was curious), with its
  color and width.
- **The chips** (drawn on the overlay's canvas since Dec 6, round 3: `drawChips`; each place's face drawn once, on a canvas of its
  own, and a place keeps the chip it had: Nov 28, `placeChips`;
  and the large map's portraits) show each boss's head (`BOSS_FACE` in `render.ts`: a square round its portrait
  window in portraits.gen.ts, so it follows a redraw; a home with nobody out front: `HOUSE_*_CHIP` in its house module), and the Colosseum's
  a gold crown over the board's squares (`COLISEUM_CHIP`, `houses/coliseum.ts`).
- **The Colosseum** (`town/houses/coliseum.ts`, slice 5; redrawn about twice the size in slice 6): a Roman amphitheater of
  warm stone, chess-themed (checkered bands, a chessboard arena, marble pawns in the middle tier's arches, pieces carved over
  the gate, navy and gold banners, statues of the pieces on plinths round it), 648 × 372 pixels at the homes' scale (twice as
  wide as slice 5's, half as tall again: taller would never fit a computer's view from the park);
  its foot is the gate's sill on its ground's front edge. Its sign is a tablet over the gate. It's drawn like a home
  (frames made once, one image a frame, only when its foot is inside the rim; `drawable`'s `below` lets its top draw
  while its foot is under the box). Past the rim (slice 6) it still stands on the horizon where it lies, up to `farReach`
  squares further, smaller, sunk behind the world's curve and hazy, so it looms from across the world (`drawFarColiseum`;
  not tapped, no chip while it shows). The design and the calls: `docs/decisions/2026-10-26-town-square-slice-5.md` and
  `…-slice-6.md`.

- **The park** (slice 6; `PARK` and `PARK_PLAN` in `world.ts`, the art in `town/houses/park.ts`): 20 × 11 squares in front
  of the Colosseum, past its apron and the walk, laid out as a city park: a paved walk all round, a promenade up the middle from the plaza to the
  gate round a stone fountain in the middle (2 × 2, its water moving), ten chess tables either side of it (`TABLES`: each a
  solid square with a stool west and east, facing each other across it), lawns with trees and benches. The ground has two
  more kinds of square (`groundAt`: paving and grass), drawn with the board's in the same color-sorted fills. Tables, trees,
  benches and the fountain are solid (`walkable`); stools, paths and grass are walked on. Each picture is made once (a
  `FrameCache` per kind) and drawn as one item sorted with the people, a little behind whoever stands on its row.
- **Name tags** (Oct 28): one picture a name and **kind** (`TagKind`: you, a pawn's "bot", a boss's "sidekick"; its pill, its soft
  shadow and its name, at the device's pixels), made at 12 px by the picture service (Nov 28, phase 2: `tagPic`, `paintTag` in `render.ts`;
  until then one for each of its five sizes, as a 1x screen still has: `feel.ts` `picOneSizeFrom`, 1.5) and stamped each frame, scaled by the GPU to its size, 8 to 12 (`drawTag`; made again when
  its font loads or the pixel ratio changes); a fading tag stamps its shadow, pill and name one over the other, as
  they were drawn before. The things are sorted far to near in place (`sortFarFirst`, nothing allocated; two at one depth in the order they were made, `seq`).
  - **Colors** (`TAG_STYLE`): a pawn's pill white (`rgba(255,255,255,.92)`) with dark ink, yours gold (`rgba(255,215,106,.96)`), **the 14 boss
    sidekicks' blue** (`rgba(29,78,216,.96)`, `#1d4ed8`) **with white text**: 6.7:1 with white, still over 6 over the lightest backdrop (WCAG AA is
    4.5:1), and clear of the day sky, the sand, the grass and the night sky (the measurements: docs/decisions/2026-10-28-name-tags-near-you.md). A sidekick is a bot whose look is a sprite (`isSprite`). White and gold are drawn pixel for pixel as before (#399's check: at most
    3/255 against the old per-frame drawing).
  - **Names near you** (Eric, Oct 28: "only people in the radius around you have names shown and as you walk they fade in and out, the people are
    always visible but the name tags no"; `town/tags.ts`, `TOWN_FEEL.nameRadius` 5 and `nameFadeSquares` 1): by default (`near`) a figure's
    tag shows only while the figure is within **5 squares of you in both directions** (|dc| ≤ 5 and |dr| ≤ 5, about a 10 × 10 area, from the
    fractional positions the walkers are drawn at), **fading** over the last square at the edge (alpha 1 up to 4.5, linearly to 0 at 5.5:
    `nameAlpha`, from positions each frame; the drawn alpha eases toward it over about 150 ms, at most half the way a frame, so a slow frame can't pop it: `easeTag`, Nov 6). It takes the smaller alpha of that and today's far-distance fade
    toward the rim (`tagFar`; `tagAlpha`). **Always shown, whatever the distance**: your own tag; a figure whose card is open (`town.hold`);
    one seated at a table with you; one walking to or from a game with you (`town.meet`, `town.leave`). The figures are always drawn; only the
    tags go. **"Everyone"** (Town settings, under Chat: "Names", the choices "Near you" and "Everyone", the line "Near you: names show within 5
    squares of you.") is exactly the old behavior. Remembered on this device (localStorage `brc.townNames`, `near` or `everyone`, in a try/catch).
    Test hook: `__townTags()` lists the tags drawn in the last frame.
- **The tables' boards** (Oct 27; docs/decisions/2026-10-27-park-tables-live.md): each table's top is a flat slab drawn
  through the camera (`drawBoard` in `render.ts`; sizes `TABLE_BOARD`, pieces `TABLE_PIECES`, the clock's digits
  `TABLE_DIGITS` in `houses/park.ts`; timings in `TOWN_FEEL`'s `table*`), its 8 x 8 board lying flat between the stools and
  tiny pieces standing on it (the back ranks' shapes, the pawns in front). Who sits decides what it shows (`tableStates` in
  `world.ts`): **two people, not you, play** (white and black in turn, a step or three forward each, captures fading out,
  back to the start after `tableMoves` moves; a black clock floating over the board counts the game's time); **one, not
  you, waits** (a soft green ring pulses on the ground under the free stool); otherwise the pieces stand set up (a ranked game there:
  its two players seated, so it plays). While nothing on a board
  moves and the camera holds still, its slab, board and pieces are one cached picture (`boardCache`): frame rates as main.
  (Canvas 2D only since Nov 25: WebGL draws the board as it is, as it does while you walk, as the cached picture was an upload each
  time the camera came to rest. The clock's digits are one picture made on the loading screen, each second drawn from it.)
  Its top is lifted onto the table's picture in the camera's true perspective (`tableLift` in `camera.ts`); low on the
  phone's screen, where that would draw it more than `tableBoardGrow` (1.2) times its foot's scale (Oct 28, Eric's warped
  boards: twice the table and more, skewed), it's worked out a little farther off and drawn at the picture's place and
  scale.
- **Sitting at a table** (slice 6): a tap on a table or a stool walks you to its free stool nearer you (`destFor`'s
  `table`; both taken: beside it) and opens its card (no title, Eric, Oct 27): **"Ranked"** (below) and **"Casual"** greyed,
  "Coming soon"; at a table where two bots play, **"Spectate"** greyed, "Coming soon"; where a ranked game is played, "Ann vs Bo" and
  **"Spectate"** (below). A person sits (`seated`) when stopped on a stool meaning to (`Person.sit`:
  always for bots, for you while the table's card is open after a tap on it): drawn from `sitCut` of its height up, resting
  on the stool's seat (`sitSeat`), facing the board, with no shadow of its own. Closing the card (a tap elsewhere) or walking
  on stands you up. Bots head for a free stool now and then (`botSitChance`, `botSitReach`) and may stay a while
  (`botStaySeated`).
- **Ranked at the tables** (Nov 27, [decision](../decisions/2026-11-27-town-ranked-tables.md)): Ranked sits you there and opens the 1 v 1 search over the town (App's `townSearch`, `.dv-town-search`; it holds the away clock and the keys); Cancel: still seated. A beat says your seat (`seat`: [table, stool]); others see you seated. The server keeps a seat only when its stool is the square the beat stands on (Dec 4, S1: core's `TOWN_MAP.tables` and `stoolSquare`, which `test/town-world.test.ts` checks against the plan; it was the device's word alone). Paired, the server seats the game at the table of the one who searched from the town (then the longer search; `server/src/town-tables.ts`, the hub's `townMatch`, before the pair hears the code, one deadline a batch: `seatWaitMs`), both players there for everyone (`applyTables`: `match:CODE:k`, named, their look) and walking nowhere else, until the game ends (`tellTown`; a late `townMatch` after that seats nothing) or `TOWN_TABLES.matchMaxMinutes` (90). Only the park's `TOWN_TABLES.parkTables` (12) are seats.
- **Watching one** (Nov 27): a tap on the table or a player at it: "Ann vs Bo", **Spectate**: the game's spectator view (`DuelWatch`, `NetDuel(code, true)`, `/ws?watch=1`: a town table's game only, seated there on the town's word, never by its own
  players (Dec 3), `watchersMax`), Back to town where you stood (the same visit: no second "entered" line, beats' `floor`).
  Watching needs an account ([decision](../decisions/2026-11-28-town-watch-account.md)): a guest's Spectate is greyed, "Make a free account to watch.". A refused watch (a guest 4003, a full game 4029: `WATCH_REFUSED`) is a socket closed at once with why; the watch screen shows it and stops. A watcher's one short hello is answered; anything else closes its socket unread (`watchMessageMax`). The game's own end page reads **"Back to town"** (Play again: the search again from the stool): you sit on your stool (seat "6.0", nobody across). Tests: e2e `town-ranked.spec.ts`; unit `server/test/town-tables.test.ts`, `town-afk.test.ts`.

- **The statues** (`town/houses/statues.ts`; Oct 26, `docs/decisions/2026-10-26-town-square-statues.md` and
  `-statues-2.md`): the marble statue (the Hidden Boss in stone: his own picture, `RECLUSE`'s idle without the book,
  turned to marble shades by lightness, `bossFigure`) on the gate's left and the bronze statue on its right, each on a
  pedestal about a piece's plinth's size (40 × 24) before the Colosseum ground's end column, drawn by the game over the
  Colosseum's picture (not in it). No name on either. At the world's scale each pedestal's panel carries only a few
  squiggly lines (like writing too small to read).
  Each has its square right in front (`STATUES` in `world.ts`, with its quote) where you stand to look at it; the bots
  never stop there. **Walking up zooms in**: stopping on it (or where a tap on the statue sent you) glides the camera in
  close (`closeGlideMs`) through a longer lens (`mag`, `ox` and `oy` in `camera.ts`; the − / + zoom is untouched), the
  statue whole and as big as fits (where it would reach the − / + and "Back to me" buttons, above them or moved beside
  them, whichever is bigger), the close-up
  drawing (4 times finer, `CLOSE`, made under the loading card) crossfading in; the people in front of it fade. Once the
  camera arrives the squiggles fade and the quote renders in, line by line, on the pedestal's panel, written at the
  screen's own resolution in the signs' pixel capitals as big as fit (engraved in the marble, cast in the bronze
  plaque; 12.5 px or more on a 360 × 640 phone), and in an off-screen live region (`.town-sr`) for screen readers. A tap
  elsewhere, a drag, a chip, −, + or "Back to me" glides back to the zoom you had and the quote fades.

- **The lights at dusk and night** (Oct 27, `docs/decisions/2026-10-27-town-square-lights.md`). Ten park lamps (`LAMPS`
  in `world.ts`, the art `PARK_LAMP` in `houses/park.ts`): solid props on paving, a pair either end of the promenade, a
  pair beside the fountain and one at each corner of the park's walk; unlit by day and dawn. Each home and the Colosseum
  carries its light spots as data beside its art (`HouseArt.lights` and `.pools` in `houses/index.ts`: boxes in its
  picture's pixels, the palette keys that light up, a color, a strength, a halo for a lantern; `LightSpot` in
  `houses/kit.ts`): its windows, doorways and glass, the Colosseum's gate and a few arches. At dusk (0.7) and night (1)
  (`lightsAt`; they follow the sky's blend, `mixLights`) each light, baked once into a small canvas the first time it's
  drawn lit, is added into a light layer as the world is drawn far to near (anything drawn in front cuts its shape out; every light this frame, its list growing as needed: a fixed 128 let half a night street's windows shine through, Nov 16),
  and the layer is laid on after the tint with `lighter`, only in the 64 px tiles a light touched. Lights fade and haze
  with their pictures; the tags, names and bubble are drawn after them. Nothing is made or drawn by day.

- **The chat log** (Oct 28, Eric: "a little timestamp of the message, the person's name, the message, and then they kind of
  fade… and when somebody says something again, it appears again"; `docs/decisions/2026-10-28-town-chat.md`, then redesigned the
  same day: `docs/decisions/2026-10-28-town-chat-v2.md`; the lines, the modes and every number in `town/chat.ts`, the screen in
  `town/TownChat.tsx`, the header's icons in `town/TownChatTools.tsx`, its styles in `town/town-chat.css`; one mount each in
  `Town.tsx`). **One box** in the map's **top left corner** (flush, 8 px in), over the map and under the cards: a
  phone's from the left edge to about two thirds across and a bit under a quarter down (about 7 messages), a computer's 500 × 340
  with a bigger font (about 12 lines), and in the frame 500 × 190 (8 lines: Eric, Oct 30, made it 120, a third as tall, "so easy to
  click on it when running around"; Nov 12, about half as tall again (4 more lines), "bump the desktop to about 4 or 5 more lines. Make it about 1.5 times the
  current height"; `docs/decisions/2026-10-30-town-chat-short.md`, `2026-11-12-town-chat-hints.md`; the phone's is unchanged: a taller one
  would cover more of the map it walks on; `CHAT.computerQuery` is styles.css' computer). It keeps one place and size whatever it
  holds, **and in every mode**: the stream ends above a **30 px strip at its foot that is reserved for the typing line** whether it shows
  or not (v4), so the line appearing moves nothing. **Nothing is drawn behind or round the text** (Eric, Oct 28, from his phone:
  "clearly a container still showing behind the text"; "I don't want the shadow text period"): no backing, border, bar, box-shadow,
  text-shadow, backdrop or gradient on the box, the stream, a line or the typing line (its own look in iPhone Safari switched off
  too) **except the one the v4 background gives**: `.tc-back`, one rounded rectangle behind the whole box (the stream and the typing line
  together) with a faint tint (white at 26% by day, a dark `rgb(8 12 24)` at 34% by night, so the white night text reads) and, **while you
  type**, a slight `backdrop-filter: blur(3px)`, measured off Eric's mockup. It shows while you're typing, or whenever the box shows when
  **"Chat background"** (Town settings, off by default, remembered on this device: `brc.townChatBackground`) is on (`chatBlurs`: while the box
  shows and typing or the setting); with the setting on and nothing typed it is **the tint alone**: **the blur only while typing is the
  frame rate's corner cut** (measured by eric.md's method it cost a phone about 0.3 ms a frame when it showed all the time: [the decision's
  v4 section](../decisions/2026-10-28-town-chat-v2.md); one more CSS selector puts it back). It is nothing until then: no backdrop is asked
  of the frame. `--chat-back` (the v3 dial) is gone. **The
  text follows the town's sky** ("during daytime background it defaults to black"): our near-black
  ink by day, dawn and dusk, white by night, by one attribute on the box (`data-tone`, `day` or `night`; `skyTone` in `sky.ts`: night's
  weight against `TOWN_FEEL.chatNightAt`, 0.5, so it flips mid-blend at 5:30 and 19:30; read from `?sky=` or the clock about once a
  minute by the screen itself, never per frame, and only a flip redraws). Plain DOM, drawn only when a line comes or goes or typing opens
  or closes (a few a minute); the fade is a CSS opacity transition; nothing in the frame loop.
  - **To chat, tap the box** (v4; Eric: "to chat you tap the chat box anywhere that isn't someone's name"). **Anywhere on it but a player's
    name** opens typing: the blur behind the box, the typing line in the strip at its foot (an `<input>` with **no placeholder**, no border
    and no backing, `visibility: hidden` until typing: the instant a tap lands it is switched on and `focus()`ed in the tap's own handler, which
    iPhone needs to open the keyboard, with the `click` that follows as a backstop), focused (the keyboard on a phone, the cursor on a
    computer). **Enter or the keyboard's Send sends** and closes it; **a press on the map or Escape closes it** (the line hides, the keyboard goes,
    the blur goes unless the setting holds it); the words you typed stay for the next tap. A guest, a young device, a paused chat or a chat
    ban gets the same line **greyed with the reason in it** ("Sign in to chat with other players.", …): the reason is the disabled input's
    placeholder. **The hint** (Eric, Nov 12: "in very faint, like gray… tap the box to type… only a few words… it will disappear when the
    text box disappears as well"): while the box shows and you aren't typing, the strip holds "Tap here to type" (a phone) or "Click here
    to type" (a computer; `CHAT.hintPhone` / `hintComputer`, `chatHint`), thin (300) and faint gray (`--chat-hint`, the system gray at 0.72,
    by day and by night), the messages' size, its first letter 8 px in like the timestamps' "[", no touches of its own (a tap there is the
    box's). It hides the instant typing opens (the form's `data-open`) and comes back when typing closes; it fades and goes with the box
    (new messages' fade, off). It is a `div.tc-hint`, not the field's placeholder (the field still has none). A tap is a press under `holdMs` (400 ms) that moves under `holdSlopPx` (8 px); a finger that
    moves scrolls the stream, and press and hold picks the box up, as before. While typing, in new messages, the lines are held and every
    line shows ("high text", below). A keyboard reaches the box with Tab (the stream takes focus) and Enter opens typing.
  - **The modes** (`ChatMode`, remembered on this device: localStorage `brc.townChatMode`, in a try/catch; "always on" until one
    is set): **always on** (the default: the box always shows, never fades, and keeps **every line of the last 5 minutes, at most 100**,
    to scroll back through), **new messages only** (**the same box, differing only in that the lines fade**: they show when a message comes
    and fade `fadeAfterMs` after the last; each burst shows only its own new lines; **a tap while they show opens typing and behaves as
    always on until you finish**, "temporarily making it 'high text'" (Eric): every line of the history, no fade, scrollable, until you
    send, tap the map or press Escape, and then it fades after the wait as usual; **the icon stays one bubble green throughout**; faded, the
    box takes no touches and the map under it gets them), **off** (no box: the lines, the chatter and other players' lines still arrive, with
    no extra request, so turning it on shows the history; off stays off: nothing to type in). Switching to always on shows the whole history to
    scroll back. The header's **chat icon** (two speech bubbles in our own drawing: always on both green, new messages the top one green and
    the bottom gray, off both gray; named "Chat: always on", "Chat: new messages only", "Chat: off") goes to the next mode on a tap. The **gear**
    beside it opens "Town settings", a small sheet over the town (the match options' look): the chat's mode as three choices (Always on, New
    messages, Off), under them **"Chat background"** (a switch, off by default; its line: "A soft tint behind the chat, always on while the chat
    shows.": the tint always, the blur while you type), and under Chat **"Names"** (two choices, "Near you" and "Everyone"; "Name tags", below). On a phone (and a tablet) both icons sit at the right end of the "Town
    square" bar's line; on a computer (in the frame) the chat icon sits right after the title and the gear alone at the right end; never over the title. The box's place and size are the same in every mode; off takes
    it away (the box is hidden and the edge chips may use its space).
  - **A line**: "[9:41] Name: message" (this device's clock, 12-hour, no am/pm; the name bold: gold for a boss and mint for a kid,
    each deeper by day and as it was by night; **a player's in a palette color**, below), newest at the bottom, at most two lines
    then "…". The stream **starts at the box's top** and the
    typing line's strip is below it. The box holds **every line of the last 5 minutes** (`lifeMs`, the server's `TOWN_CHAT.lineMs`;
    **removed for good** that long after it was said) **and at most 100** (`keepLines`, `TOWN_CHAT.deviceMax`; the oldest first), the
    lines only you see too. Longer than the box, it **scrolls**: a finger on a phone, the wheel on a computer (the wheel over the box
    scrolls it and never zooms the map); a thin scrollbar shows where you are. **The stream itself takes the touches** (v4, the iPhone
    scroll fix: `pointer-events: auto`, `overflow-y: auto`, `-webkit-overflow-scrolling: touch`, `touch-action: pan-y`): iPhone Safari
    scrolls a scroll container only when that container is hit-testable, and the v2 stream was `pointer-events: none` with only its lines
    taking touches; Chromium and desktop scroll either way, which is why no test caught it. New lines keep it at its foot unless you've scrolled up (`Stick`); then it stays where you are and a small "↓ new"
    marker (a tap goes to the newest) says lines came. **Fading** (new messages only): `fadeAfterMs` (8 s) after the last
    message the lines fade out (`fadeMs`, 1 s; the faded box takes no taps and can't be tabbed to) and the next message brings them back
    (0.2 s). Always on has no fade path at all: the box shows by `chatShows(mode, shown)`, which reads the timer only in new messages.
  - **One way in**: `say(name, text, kind)` (kind: boss, kid, player, system), dropped when no town is open. **Who talks for
    now**: every `everyMs` (20 to 45 s, at random) one of the 14 bosses with a home, or its kid, says a line from `CHATTER`
    (placeholders until real players chat: two a boss, one or two a kid, under 60 characters; never the Hidden Boss;
    Hollow's kid only eerie; anyone but who spoke last). The kids' names are the sidekicks brief's, kept in `CHATTER` until
    the sidekicks are in `BOTS`.
  - **Your own line** (Oct 28, Eric): the typing line in the strip at the box's foot, **opened by a tap on the box** (above), just your words
    on nothing (no box, no bar under it, no shadow, no send button, no placeholder), **for a signed-in player on a device the age
    gate didn't mark too young** (`mayTownChat`). Everyone else sees it greyed with why (nothing hidden): "Sign in to chat with
    other players." for a guest, "Chat is read-only." for a young device (it reads players' lines as a guest does since Dec 3): at most `maxChars` (80) characters (a count, "7 left", only for the last `nearEnd` (10), shown whole), the keyboard's
    Send or Enter sends (`enterkeyhint="send"`, no button), one message per `sendEveryMs` (15 s; **no "Wait 12 s" in the field any
    more**: the line stays as it is and a try inside the 15 s gets a line only you see, below), 16 px type so iPhone Safari doesn't zoom. The numbers are the server's (`TOWN_CHAT`), which
    decides. **The keyboard** opening must not resize or move the town: while the line has focus the screen keeps its
    height and follows `visualViewport` (`pinTown`); a press on the map closes typing and lets the keyboard go.
  - **Players' messages** (Oct 28; `town/chat-net.ts`; the server and every rule: [chat.md](chat.md), "The town square's
    typed chat", and `docs/decisions/2026-10-28-town-chat-typing.md`). Sending is `sendTownChat(text)` (async): the field
    waits for the server's answer, keeping your words and the keyboard; your line comes back in the answer and goes into the
    log like everyone's. **A line only you see** (`ChatLog.whisper`; Eric, Oct 28): a gray italic system line in the stream with this
    device's time, never sent anywhere, one at a time (the next takes its place) and gone after a minute like any line; the stream
    scrolls to it. Too soon after your last message (the app's own check: nothing goes to the server): "Sorry, you can't send another
    message for N seconds." (N rounded up, "1 second" singular; `tooSoonText`); and every refusal, the server's reasons too ("That
    message isn't allowed.", "No links or contact details in chat.", "You said that a moment ago.", …): your words stay in the
    field. Other players' lines ride on the live line's poll (`openTownFeed`: `?town=N` every 5 s
    while the town is open and the tab visible; nobody else asks) and come in through `say(name, text, "player", {uid, n})`;
    `unsay` takes lines out by number (a moderator's Remove, the room's `gone`) or by player (Mute, a block), and every
    player's line at once when access ends (signed out, a young device, the chat paused) or the room restarted (a new
    `room`). Muted and blocked players' lines never reach the log. While the switch is off (`PAUSE_TOWN_CHAT`) the field is greyed and says "Chat is
    paused."; while your chat is banned it says why ("Your chat is off: a moderator's decision."). The log keeps the bosses'
    and kids' chatter either way. Nothing here runs in the frame loop: an answer is parsed in the request's callback.
  - **Name colors** (Oct 28, Eric's phone: "random color from a palette each time you join, name can be bolded"; `town/names.ts`):
    a player's name is bold in one of ten colors (`NAME_COLORS`, each a deeper shade for a light sky and a lighter one for night, so
    it is the same color across the sky's switch; chosen against pixels sampled under the box in every sky). Each time the town opens
    the device picks one at random (`pickNameColor`, in `TownFeed.open`), sends it with every message (`color`, the server only checks
    it's a whole number below 32 and carries it on the line), and every reader draws that line's name in it, so everyone sees the
    same color for that player's visit; a line with none (an older app, a test-hook line) gets a steady color from the account (else
    the name). Your own name too. A boss's name stays gold and a kid's mint.
  - **A line's menu**: a tap on a player's **name** (v4: the name only; a tap on their text opens typing like the rest of the box; `onTownChatLineTap`;
    lines said by the test hook have no one behind them and open nothing) opens a small card under the line (above it when it
    wouldn't fit): **Profile** (over the town, which stays as it was: Back closes it), **Mute** (by account, on this device, every
    chat), **Report** (fair play's report with "Offensive chat"; the server reads the line's words from its room; the answer shows
    in the card, which then closes), and for a moderator (`profile.admin`) **Remove** (the line leaves everyone's log). On your own
    line Mute and Report are greyed. A tap anywhere else or Escape closes it (a tap away from the menu only closes it; it doesn't also open
    typing); the box stays on show while it's open.
  - **Moving it**: press and hold on the box (`holdMs`, 400 ms; anywhere on it but the typing line), then drag it anywhere on the map and
    let go; it's remembered on this device (localStorage `brc.townChat`, in a try/catch; it starts in the corner, and a place remembered from
    before carries over) and kept inside the map and off the buttons (`clampBox`). While it is carried the browser's pan is called off with a
    `touchmove`'s `preventDefault`.
  - **Taps** (v4): **while the box shows it takes every touch on its own area** (Eric's design: the map under it doesn't get them): the
    stream scrolls by finger and wheel; a tap on a player's name opens its menu, anywhere else opens typing; a drag that starts without
    the hold is the stream's scroll (a mouse drag does nothing). **Faded** (new messages), it takes none and the map gets them. The
    listener sits on the map's box: a press outside the box closes typing (the map still gets that tap).
  - **The edge chips** keep off the box always in always on and new messages, shown or faded, wherever it's put: `CHAT_BOX`
    (chat.ts; `TownChat` writes it, `chipBlocked` in `render.ts` reads it), so a chip never jumps when the log appears or fades;
    with the chat off the box has no size and the chips may use its space.

- **You** (slice 5): your pawn wears your profile's crate items (`town/you-look.ts`: `Avatar` drawn once into a canvas,
  again only when your look changes; plain when signed out or wearing nothing). The pawn bots wear theirs too (Oct 27: one or two
  each, from `BOTS`; drawn the same way once as the page opens, never per frame; slice 5's "bots stay plain" is replaced). Every pawn's base stands
  on its square's middle, with a contact shadow under it that shrinks and fades as the hop lifts it. You have no ring
  under you (Oct 26, Eric: the ring and the shadow together "looks sloppy"); your gold name tag marks you, and your
  shadows are a bot's, sized from the pawn rather than the margin your items are drawn in.
  **Items that play (Nov 27; [decision](../decisions/2026-11-27-town-item-frames.md)):** a worn item in `TOWN_ITEM_FRAMES` (the tube's twist,
  the cane's strand) is painted as its loop's frames once as the figure is dressed (`dressedPawn`'s `play`: its CSS animations stopped at each
  moment), each kept as a patch over the still (`patches`); render.ts `loopAt` picks one by the shared clock, drawn after the still in
  `drawSprite`. Identical looks share them (`looks` in Town.tsx); others' looks play `othersLooks` at most; riders, the far band and reduced
  motion show the still. Kept on the loading screen. Tests: `e2e/town.spec.ts` "an item that plays", `@perf` "Chess Town busy … wearing".

- **Rides** (Oct 31, Eric: "a GIF of it running around town with a piece mounted to it… and then… an idle animation, the usual";
  docs/decisions/2026-10-31-rides.md; Nov 1, every boss's, with views and trails: docs/decisions/2026-11-01-rides-v2.md). A pawn
  wearing a ride (crates.ts's `ride` slot: sixteen, all admin-only for now; shop.md, "Rides")
  sits on it: yours, a bot's or a test player's as others see them (any `PawnLook` whose `wear` has a ride; real players later), the
  ride's **idle** standing and its **move** walking, **one cycle a step** (the art's frame times scaled to the step: 90 ms yours, 200 a
  bot's; the walk keeps its pace), lifted by the move's hop (the grasshopper's) instead of the hobble, its shadows shrinking with it;
  mirrored facing left as a pawn is. **Its view** (Nov 1, Eric: "a run up and a run down"): walking left or right its side, up the
  screen its back, down the screen its front (never mirrored); standing, the idle of the view it last walked in (`Walker.view`), for
  you and everyone else alike; a ride without views keeps its side (none since Moon's Ride's star, Nov 17). From behind, the pawn's face items don't show (its
  hat does: the back view carries the pawn dressed without its face slot). **Its trail** (Nov 1; Eric: "Chirp's… definitely the way to
  go"): while you run on a ride with a `trail`, each square you leave gets its mark, on its own times and fade (`trail.ms`), pointing the
  way you went (the side's mirrored going left), at the ride's size, **in place of the droplets**; standing, none come; yours only, as
  the droplets are. No ride (or an outfit): the droplets. **Its pace**: `RIDES.speed` in settings, one number a ride (Cheetah Shoes
  2): a step takes `youStepMs` (or a bot's `botStepMs`) over it. The pawn keeps its size (the ride is drawn at the pawn's scale) and its ride stands on the square's
  middle (its feet, the moon's shadow: `TOWN_FEEL.rides`). **Its name tag sits over the highest of the ride and the pawn standing** (a
  hat, the moon's stars) and doesn't jump with the hop, as a sidekick's doesn't; the card sits over it as over any tag; tags and the
  bubble are drawn after every figure, so a ride never covers one. Seated at a table, the pawn sits as before, without its ride.
  **Drawn as a pawn is: one picture a frame.** Nothing is fetched for a ride but its drawing (Nov 1: the baked WebP sheets, 2 MB for
  two rides, are gone; Nov 1, rides lazy: each ride's drawing is its own chunk, 1 to 7 KB gzip, loaded only when a ride is drawn, and your
  own worn ride's is asked for as the app starts, after its first paint: `components/rides/load.ts`,
  [2026-11-01-rides-lazy.md](../decisions/2026-11-01-rides-lazy.md)). A rider's frames are composed once from the ride's own drawing (`components/rides/draw.tsx`: each layer of each frame as SVG,
  made into an image, in the ride's colors at the rider's size, as `dressedPawn` makes your dressed pawn), with the pawn on its seat
  (its back, the pawn, its front), **one frame an animation frame** (`Rider` in `town/rides.ts`), every view, then its trail marks
(**yours all at once, before the town shows**, Nov 10: `readyYou` in Town.tsx, `Rider.hurry`; the town waits up to `TOWN_FEEL.youWaitMs`,
1 s, so its first frame has you on your ride: [2026-11-10-town-rider.md](../decisions/2026-11-10-town-rider.md)); each
  view's box comes from `town/ride-cells.ts` (measured ahead by `scripts/measure-rides.ts`, with each view's frames' seats, times and lift,
  the tile's box and the trail's numbers; a hash test keeps it fresh). Until that's done (its drawing loaded, then about 2 s on a phone)
  the person walks on foot, **in the box and under the tag the rider will have** (Nov 1, rides lazy: the renderer's `youSoon` and
  `ridersSoon`), so the ride appears in place and nothing moves. A picture (or the drawing's chunk) that fails is forgotten, so a later
  rider tries again. **Riders who
  look the same share one set of frames** (the ride, its colors, the pawn's side, tint and items, its size: `shareRider`), each set freed
  when no one rides on it and all of them when the town closes (`dropRiders`). A ride shows its colors (both, for a two-color ride),
  not its copy's blotches or its shine (the sets are shared by color). **Taps** take only the pawn's own box across (as on foot), not
  the ride's reach, so a tap on the square beside a rider walks there; a rider is drawn from 1.5 squares off the box's sides (a pawn
  from 1; more for a ride drawn bigger than 1), its ride reaching about 1.46 squares from its foot.
  **Each ride's size** (Nov 1, Eric: "scale down the riders with just a button so to speak… I wanna see it at 75%";
  docs/decisions/2026-11-01-ride-scale.md): every ride 0.75 (`RIDES.defaultScale` in core's settings, Nov 1, Eric: "0.75 is good";
  `RIDES.scale` for a ride that differs). The ride is drawn at that
  size about its saddle (its first idle frame's: `components/rides/scale.ts`) under a pawn of the usual size, which still sits in the
  saddle (each frame's seat moves with the scaled saddle; the same share of the pawn hidden in it) while the ride stands on the square,
  its hop and its shadow scaled too; worked out once as a rider's frames are composed, nothing per frame. The same everywhere a rider
  is drawn: the town (Canvas 2D and WebGL), the locker, the profiles, home's pawn and ring (`RideLayers`'s `k`; the boxes keep their
  size; the item's own tile keeps 1). **`?rideScale=K`** (0.5 to 1.25), a test switch (admins on the live site): every ride on that
  page at K, to try sizes; read once as the page opens (`test-switches.ts`).
  **`__townPace(ms | null)`** (Nov 27, a test hook): your steps take `ms` (null: your look's pace again). The rides test walks its views
  at 450 ms a step, so even CI's slowest frames (300 ms apart) draw each walk ([2026-11-27-rides-test-pace.md](../decisions/2026-11-27-rides-test-pace.md)).
  **Its moving sound** (Nov 14, Eric: "one continuous sound"; [2026-11-14-ride-sounds.md](../decisions/2026-11-14-ride-sounds.md)): a
  ride listed in `RIDE_SOUND.rides` (its file `/sounds/rides/<id>.wav`) sounds as your own pawn moves on it, in the town and a shop's
  room; standing, nothing; any other ride silent; on the game's sounds (the Sound switch, a hidden page). Sawyer's Dozer, Puddles's Mower, the Candy Cane Sled's bells (Nov 15; `bright`: round the 6 kHz softening, `gameBus(true)`) and Birdie's Train (Nov 23; `synth`: no file, his own medium train run made in code, looped over its last four puffs, `BIRDIE_RIDE_LOOP`; made as the town shows, before the audio too, never on a moving frame) (`kind: "loop"`)
  loop: a hard start and stop, no fades (Nov 16, Eric: "it should be a hard start and stop ... Like boingo";
  [2026-11-16-ride-sound-hard.md](../decisions/2026-11-16-ride-sound-hard.md)): full level and speed on your first moving frame; it
  counts as moving until `holdMs` (120) after your last moving frame, then stops. Each end takes 30 ms (`DECLICK_S`, the Sound
  switch's too), as a bare cut mid-wave clicks. The frame loops only say "you moved, on this ride" (`rideMoving`); a timer off the
  frame sees you stop. Your ride's file is fetched after the town's first frame.
  Boingo's Pogo (`kind: "steps"`; Nov 15, Eric: "from one square to the next, it should be a boing";
  [2026-11-15-pogo-boings.md](../decisions/2026-11-15-pogo-boings.md)): no loop, no fade; each step your walker begins (its `onStep`,
  `rideStep`) plays the next of its 4 boings (low, mid, low, high) as its own one-shot, so they overlap, on the audio clock at the hop's
  take-off (`on`; the ride's move frames play once a step: take-off 22.5 ms into a 90 ms step). A tap (2 squares) is 2 boings.
  **Every ride sounds** (Dec 2, Eric: "get sound bites for all the [riders] that don't have any yet";
  [2026-12-02-ride-sounds-all.md](../decisions/2026-12-02-ride-sounds-all.md)). Moon's Ride, Hollow's Smog (`hollow-bulb`), Giraffe
  Gallop, Rodeo Bull and the Log Roller are loops. Brush Ride (two strokes, from each step's start: `on: "start"`), Cheetah Shoes (a tap
  as each shoe lands, 45 ms a square) and Pen Pony (a wooden clip-clop on landing) are steps. All are files made in code by
  `scripts/ride-sounds.ts --game` from `scripts/ride-synths.ts`. Riding Chirp (a hop as it lands, a chirp
  every other square), Alfil's Howdah, Balloon Pup, Big Boy's Buggy and the Paper Crane joined on Dec 6 (Eric: "I thought the cricket had a
  noise"; [2026-12-06-ride-sounds-five.md](../decisions/2026-12-06-ride-sounds-five.md)). Rides still to get a sound are on the test's
  `SOUND_TO_MAKE` list. The test holds every ride's file under the loudest Eric
  has OK'd, with nothing over 6 kHz but the sled's bells.
  Tests: `test/ride-sound.test.ts`; `e2e/town.spec.ts`, "rides (Oct 31; …)", its end.
  Test hook: `__townRide()` (yours: its ride, color and size, ready, the
  animation, frame and view the last frame drew, which way it faced, your box, foot and head on screen, your step's time, your trail's
  marks and droplets showing, its moving sound (`sound`: its ride, coming up or fading, the sources alive, its loop; the boings started and playing); every other rider's, with its step's time; and the sets of frames held); `__townAt("square", [c, r])` says where a square is on screen; `__townPlayer(…, wear)` dresses the
  test player (a ride too).
- **The bots and playing them** (Oct 27, Eric: "a few bots… with different skill level… if you tap them you can invite
  them to a game and then you both run over to the chessboard"; `docs/decisions/2026-10-27-town-bots.md`). **Twenty bots
  since Oct 28** (`docs/decisions/2026-10-28-sidekicks-in-town.md`), one table, `BOTS` in `world.ts` (names and ratings
  live there and nowhere else): a ladder from 600 to 2500 in steps of 100, each rung once. The six pawns keep their names
  and clothes, one every three rungs: Pin Pete 600, Rook Rita 900, Fork Frank 1200, Tempo Tess 1500, Bishop Bo 1800,
  Gambit Gus 2100. The bosses' fourteen **sidekicks** (little kid versions of the bosses, Eric's approved art) take the other
  rungs, an easier boss's kid lower: Squirt (Boingo's) 700, Tex (Wrangler's) 800, Dabble (Smudgy's) 1000, Blocky (Big
  Boy's) 1100, Bun & Bug (Chub & Chirp's) 1300, Pleat (Folio's) 1400, Twinkle (Moo & Moon's) 1600, Drizzle (Puddles')
  1700, Chip (Sawyer's) 1900, Stripes (Babur's) 2000, Woolly (Alfil's) 2200, Crumb (Ginger's) 2300, Sparky (Grex's)
  2400, and **Glim (Hollow's) 2500**, the top, stronger than Hollow (Eric's twist). Names at most 10 characters. Each bot
  has a look (`Look`, one field): a pawn's (side, tint and the crate items worn) or a sprite's (`{ sprite }`: a sidekick's
  baked sheet), and a sidekick its boss (`boss`). Shown everywhere as "<name> (bot)" (`botLabel`: their tags, cards and
  games). The bots start off the tables' stools (every table free as the town opens) and sit as they wander.
  - **Ten out at once, one goes home each minute and another walks out of its own home** (Oct 28, Eric: "they work on 1
    minute timer, 10 out at a time, randomly one each minute starts to head home, is replaced by another…";
    `docs/decisions/2026-10-28-bots-rotation.md`). `botsOut` (10) are in the world, shuffled by the town's seed as it opens
    (the same each time; back from a game, the bot you played among them); the rest are at home (`Person.home`: not drawn,
    not tapped, on no square: its walker leaves the town's `all`), queued in the order they got home (`homeQueue`). Every
    `botTurnMs` (60 s, a timer in the town's tick, `takeTurns`) one bot out is sent home (`sendHome`), picked at random
    among those still **due** this round and free (`canGoHome`: not seated, not held by its card or its table's, not on
    its way to or from a game with you, at least `botTurnAway` (5) steps from you, out at least `botOutAtLeastMs` (90 s));
    a busy one is passed over and stays due; none free, the minute is skipped. When no bot out is due, a new round starts
    with every bot out: none goes twice before all the others have gone once. **Going home** it walks the town's way round
    (`routeAround`: round the squares others stand on) to its **door** (`homeDoor`: a sidekick's is its boss's home's,
    the plot's front row by its middle, `doorway` taking the square beside it when the boss stands in front; a pawn has no
    house, so the Colosseum's gate, the apron's free square nearest it) and fades out there over `botFadeMs` (`arrive`);
    then it's home (`reachHome`) and **the bot home longest** (first in, first out, never the one that just got home)
    fades in at its own door and walks to a free spot in the square (`walkOut`). So ten are in the world all along, near
    the square or on their way. A bot walking home or out can be tapped like any other: its card holds it, and it carries
    on when the card closes; Play keeps it out (`meet` → `stayOut`). **The bots out stay in the square** (`inSquare`: the
    park, the walk and the Colosseum's apron, off the bosses' roaming ground): they wander only there, and one that finds
    itself elsewhere walks back. (Before: six out, a turn every 10 to 20 s, fading out and in where they stood.)
  - **A sidekick in the square** (Oct 28): its own animations, `idle` standing, `walk` walking (no hop: its walk steps),
    `sit` on a table's stool (its sit has its own little stool, drawn over the table's, facing the board; no shadow, not
    lowered like a pawn), and `wave` once when you tap it, then `idle` while its card is open (`spriteAnim` in `world.ts`;
    sitting wins: it never waves off its stool). Mirrored when it walks or sits facing our left, as pawns are. As tall as a
    bot's pawn from its idle's top to its feet (`sidekickSquares`, 0.87), its feet where a pawn's base stands; its name
    tag over its head, as a pawn's. **Its frames are baked** (`scripts/bake-sidekicks.ts`, run after changing a sidekick's
    art): one PNG a sidekick (`town/sidekicks/<boss>.png`: rows idle, walk, sit, wave) and their times, feet and heads in
    `town/sidekick-sheets.ts`; the town loads the fourteen pictures as it opens and cuts a sheet's frames into canvases once,
    when its sidekick is first drawn (`SpriteFrames.cut` in `render.ts`; Nov 10, phone load), never per frame; a sidekick isn't
    drawn (or tapped) until its picture has loaded (a moment). No art code runs in the town: the sprites' own code paints for about 3 s as it loads, which would hold the
    town's first frame back (measured: the decision).
  - **A person's card** (a tap on a bot, or on a real player once they walk in the town: `Card` kind `"person"`; placed over its
    name tag like a boss's, as before; the bot holds still while it's open, `hold`). **One row, one size, 210 × 53 px on a phone and
    a computer alike** (Eric's mockup, Oct 28, about 189 × 53; Oct 29, Eric: near the mockup's size, a long name shrinking its own
    words rather than the card growing; `.town-person` in `town.css`), whoever it is: the picture, the words, Play.
    - **The picture** (a 38 px round, a 3 px ring, `.town-pic`): a sidekick's face (`spriteFace`, its idle's first frame) in a
      **blue** ring (`#4575fa`: lighter than the sidekicks' name tags' `#1d4ed8`, because the ring needs 3:1 on the dark card and the tag needs white text on it at 4.5:1); a pawn's own picture, as it stands in the square (its crate
      items on, cut to what's drawn, `pawnFace` in `Town.tsx`), in an **ivory** ring (`#eadfc6`, the white of a pawn's tag); a
      real player's profile icon (`UserIcon`), also ivory. Made once as the card opens (`faceOf`), never in the frame loop. **A bot's
      picture is no button** (a plain box: no button cursor, no focus, a tap does nothing); **a real player's is a button**,
      "View <name>'s profile", opening their profile as a tap on a name does elsewhere (`openProfile({ uid })`, over the town; Back
      and the town is as it was).
    - **The words**: "<name>" bold white with " (bot)" gray after a bot's; for a sidekick **"<Boss>'s sidekick"** under it
      (`sidekickText`: "Hollow's sidekick", "Puddles' sidekick"); "Rating 1400" with a small gold bars icon. Every row is always there, so nothing moves or resizes the card: a pawn's
      line row is empty. **A name or line too long for its row shrinks its own words** (`fitRows` in `Town.tsx`, as the card opens
      and again when the web font is in; never per frame): the name from 13 px to at least 10, the line from 9.5 px to at least
      7.5, the row's height the same. At 210 px, two names (Tempo Tess, Gambit Gus: about 12 px) and two lines ("Chub & Chirp's
      sidekick", "Moo & Moon's sidekick": about 9 px) shrink; an e2e check measures every bot in the card's fonts. A longer real
      player's name would end in an ellipsis at 10 px (their profile shows it whole).
    - **Play**, gold, on the right, with a plain crossed-swords icon (inline SVG in the button's text color, `aria-hidden`; the
      button's name is still "Play") to its left, no triangle. The drawn button is 53 × 26 px, one width whether it reads "Play" or "Full", with a
      44 px-high tap area.
      You both walk to the nearest table with both stools free (nearest to the two of you, `tableFor`), you to the stool nearer
      you, the bot to the other (`meet`); once both sit (`meetReady`) the game opens. Any other walk of yours calls it off. No
      table free: Play greyed, not tappable and reading **"Full"** (its name "Play: tables are full"; `anyTableFree`, checked only
      while the card is open). (Oct 28 it was "Play · Tables are full" in the button, then a fourth row "Tables are full", dropped
      Oct 29 with the card's size.)
    - **A real player's card** is the same row: no "(bot)", "Coming soon" in the line's row (challenging a player isn't built), their
      rating, Play greyed. Only the e2e test player has one (`addTestPlayer`, the `__townPlayer` hook): `Person.uid`
      (their account id), `icon` and `rating`; real players (below, "Away") get it too, with no rating row.
  - **A bot sitting alone at a table** (`waitingBot`): a tap on the table walks you to its free stool, as before, and its
    card's first button is **"Play <name> (bot) · <rating>"**, Casual and Ranked greyed under it; the bot stays while the card
    is open; the game opens once you sit.
  - **The game** is the 1 v 1 bot game's (`BotDuel` in `duel.ts` with `town`, `screens/Duel.tsx`), on this device: the bot's
    name and its rating on its strip (a sidekick's face, its idle's first frame, in place of the pawn there and on the
    loading step: `face`, an image made as you both sit), "Casual" on yours (not your 1 v 1 rank), no versus moment; first Boss alone's loading step ("Loading the bot…": `MaiaGate`,
    this device's Stockfish paused, Maia loaded alone, at most `loadGateMs`; the same `maiaAllowed` rule; Stockfish at the
    bot's rating until Maia is ready, or if it can't run), then the bot game's vote (Bullet, Blitz or Rapid) and its clock;
    Maia plays at the bot's rating. Colors at random. Casual: "Casual game", no rank change, no coins, nothing sent to the
    server. The gear has Leave (before the first moves) or Resign. A draw offer is answered within about a second (the bot game's
    rule, [ranked.md](ranked.md), "The bot game"; Dec 2).
  - **Back to town**: the result's "Back to town", the back button, or a reload (the game's address is
    `/town?at=<table>.<stool>.<bot>`, a step of its own in the history) open the town with you on your stool at that table
    and the bot across, its card closed (`createTown`'s `seat`); the bot gets up and wanders off after
    `botLeaveAfterGameMs` (4 s), unless its table's card holds it.

## Inside a shop (Nov 2, round 1)

**Figures sharp (Dec 9, Eric's rule: docs/rules/eric.md):** every figure the room draws (your pawn, its ride, a boss, the keepers, a
crew, party mates) is smoothed only when it's drawn smaller than its pixels on the screen's own (`town/sharp.ts` `smoothDown(cssPxAPixel,
DPR)`; room scenes get the room's `dpr` in `FxDraw`); bigger, nearest. Until Dec 9 the rooms smoothed one drawn under 1.5 times its size
in CSS pixels, which blurred your Grasshopper at 1.32 on Eric's 2000 px window. `__shopRide()` gives your figure's `box` and `scale`
(screen pixels a pixel of its picture), `__shopYouPic()` the picture; guard: `e2e/battle-tower.spec.ts`, "your pawn and its ride drawn
sharp in the tower". [2026-12-09-figures-sharp.md](../decisions/2026-12-09-figures-sharp.md).

**Intros and room features out of the room's loop (Dec 9, Eric: "a new room should be easy to build ... there was just so much
slop"; [decision](../decisions/2026-12-09-rooms-intros-out.md)):** the room's loop (`ShopRoom.tsx startRoom`) names no boss and no
building. It makes one kit (`shops/room-kit.ts` `RoomKit`: what it draws with, who is in it, its camera and state this frame, its list
of figures drawn from pictures) and calls two things at fixed places in its frame:
- **A boss's own intro** (`IntroFx`, `shops/intro-fx/<home>.ts`, its default export, found by its file's name and loaded with its
  art: `intro.ts` `LoadedIntro.fx`): `dash.ts`, `folio.ts`, `gingerbread.ts`, `pig.ts` (Wrangler), `grex.ts`, `hollow.ts`. It may step
  once you're on your marks, lay things flat on the floor, stand in for or swap a room piece, change a piece's picture and a light's
  strength, draw the boss, the table or a whole set between you by its rows, add figures, lift you, draw over the room, say a line,
  and add its part to `__shopIntro()`. An intro as data (`shops/intros/<home>.ts`) and the default have none.
- **The room's scene** (`RoomFx`, named by `ShopDef.scene`): the scene itself, or a function of the kit called as the room starts
  (`RoomScene`). The six that were in the loop are scenes now: Grex's crew (`grex-crew-scene.ts`), Ginger's elves
  (`ginger-elves-scene.ts`), Boingo's claw machine (`boingo-claw.ts`), Birdie's flap board (`birdie-flaps.ts`, with his birds),
  Chandy's water (`chandy-water.ts`), Rolling Dough's people in both rooms (`zebra-people.ts`). Beyond a scene's figures and what it
  draws over the room, a scene may step each frame, stand in your way (`beforeYou`, `noStep`, `way`, `waits`), put figures in the
  room's list (`collect`), draw a piece its own way or over a piece, be shallow water, bring the camera in on something of its own
  (`closeUp`), take taps, set your pace, hold the cards, draw at a challenge's table, say lines, take the keeper's Talk and the boss's
  Challenge, and add test hooks. Each loads what it needs (sheets, frames) with the room, once a page.
`RoomArt` no longer has `crew`, `elves`, `claw`, `flaps`, `wade`, `people`, `scene` or `overTable`; Ginger's catwalk stays its
`levels` (the room's shape). A new intro of its own is one file in `intro-fx/`; a new room feature is a scene module and one line in
its room's definition.

**Rooms on the engine (Dec 9, Eric: "Every single thing should be built on the new engine in the entire open world ... Why would we run
them both in tandem ever?"):** a room's frame is drawn by the world engine itself: its ordered layer (`world/pen.ts`, `Engine.pen()`), on
the town's own canvas (`canvas.town-canvas`) and the engine's one WebGL context. The page has no other WebGL context, and the room's own
canvas (`canvas.town-shop-canvas`, `data-engine="3d"`, `data-backend="webgl"`) has no context at all: it takes the taps and carries what
tests read (`data-you`, `data-ready`, its size).
- **The frame:** every picture (the ceiling, the floor's squares as triangles, the walls' strips, each piece, figure, light, tag and
  bubble) is a textured rectangle or triangle sent to the GPU in the order the room draws it, far to near; a lobby frame is about 270
  pictures in 6 draw calls. `g` in `ShopRoom.tsx` and in every scene (`FxDraw.g`) is a `Pen`: the 2D canvas's calls a room uses, so room
  code is written as before. What a room may not use (the pen names it once in the console and `__shopPen().missed` lists it): shadows,
  patterns, filters, a clip that isn't a rectangle square to the screen, a `Path2D` without its words (`pathOf`). A canvas drawn on again
  after it was first shown needs `pen.touch(canvas)` (Birdie's flap board).
- **One engine, one loop at a time:** inside, the street's loop is paused (as before) and the room's own loop draws through the engine;
  the static world isn't drawn. The pen's raw drawing leaves the context's state unknown to Three.js, which is told after each of the
  pen's frames (`renderer.resetState()`); the pen sets everything it reads as its frame begins. A room's pictures leave the GPU as the
  room goes (`pen.release()`), and the canvas is the street's size again (`Engine.fit()`).
- **Opened straight into a building** (the last spot, back from a tower floor): the engine is made with no world (`startBare3D`,
  `new Engine(canvas, null, …)`; Town.tsx `roomReady`) and draws the room; as you walk out the street's world goes into the same
  engine under its card (`Engine.setWorld`, `startTown3D`'s `bare`). In by the door: the street's engine draws the room.
- **The door's zoom** is a transform on the town's canvas: it comes off under the black as the room shows (Town.tsx `doorZoomed`) and is
  put back, still under the black, for the zoom out. A tower floor's zoom into the board is the same canvas's.
- **A picture of the screen** (Folio's crumple, `shops/snap.ts`): a WebGL canvas keeps its pixels only until they're shown, so whoever
  copies the canvas calls `freshen(canvas)` first and copies before yielding.
- **Nothing shifts against the 2D room** (the A/B of Dec 9, `claude/rooms-ab`): every floor square is laid by itself, as `back-gl.ts`
  laid it (the 2D canvas's own way, two far squares to a block, moved the floor by up to 10 px); a picture thinner than a pixel one way
  (a staff wall seen edge on) is drawn a pixel thick and as much fainter, as the 2D canvas's smoothing showed it; words square to the
  screen (signs, tags) are made at their own size on the screen's pixels, at their place to a quarter of a pixel, and put down pixel for
  pixel, so they're as sharp at 1 pixel a pixel as at 2; the claw cabinet is drawn live (its kept pictures, painted again in place, went
  stale on the GPU: a canvas painted again needs `pen.touch`). A picture square to the screen has its edges put on whole pixels by the pen
  before the GPU sees them, as the 2D canvas rounds them (a half goes on to the next pixel; pen.ts `EDGES`): a GPU first rounds a corner
  to a sixteenth of a pixel or so, which drew a picture whose edge was just past a pixel's middle one pixel early (three keepers' name
  tags sat a pixel left or up).
- **A context lost while you stand in a room:** the pen makes its GPU things again as the context is back and the room's pictures go up
  again with its next frame; no reload. The street's own rule refills its pages (`e2e/town-street-render.spec.ts`, the lost-context test).
- **Edges:** the engine's context has no smoothing of its own (MSAA cost a third of the frame rate on a software GPU, measured Dec 9):
  a shape's edge (the plain pawn, a shadow, a ring, a rope) is feathered over one screen pixel in its own triangles; a picture's edge is
  its own pixels'. On a software GPU (headless Chromium, CI) a room draws at about half the 2D canvas's rate (30 fps against 60 in the
  lobby): the CPU fills WebGL's pixels there.
- **`?engine=old`** (the street's switch) draws the room on its own canvas with a 2D context as before: the Nov 11 kept back,
  `back-gl.ts`, the counter's and the claw cabinet's kept pictures are that path's alone.
- Hooks: `__shopPen()` (rectangles, triangles, draw calls, pages, `missed`), `__shopPixels(x, y, w, h)` (the room's pixels now, either
  way); `__shopStill()` says `gl` true, `backTris` 0 and the floor's triangles as `glTris`. Guard: `e2e/shop.spec.ts`, "?fps in a room
  …: the room is drawn by the engine's GPU layer, never on a 2D canvas" (one WebGL context on the page, the town canvas's; none on the
  room's canvas); `e2e/town-street-render.spec.ts`, "a room is drawn by the engine's own renderer on every way in" (in by the door, out,
  back in, opened straight in, out as the street loads into the same engine, in again: one WebGL context throughout, the street drawn
  after each room). [2026-12-09-rooms-on-engine.md](../decisions/2026-12-09-rooms-on-engine.md).

**Frame rate inside (Nov 11; `?engine=old` only since Dec 9):** the room keeps its back (ceiling, what's past the walls, the floor and the one-frame plans that come first) as one picture while the camera rests (`drawBack`, `__shopStill()`): the floor is laid every frame as some hundreds of clipped, stretched triangles, the costliest drawing of a room's frame (headless, CPU slowed 4x: 20 fps with it, 60 without). The second frame the view is the same (camX, camY, the zoom, the claw's close-in, the canvas size) the back is copied as drawn; while it stays, one copy draws it. The camera's follow spring now settles exactly (within 1e-4 of a square) so a resting view stays the same. A moving view draws as before (walking in a room is still about the floor's cost: the next step if it matters). [2026-11-11-town-room-perf.md](../decisions/2026-11-11-town-room-perf.md). **Walking (Nov 11):** the back is drawn by WebGL (`shops/back-gl.ts`): the ceiling's picture, a cave's rock, the day outside and the floor (its picture with the still plans, uploaded once; each frame one mesh, two triangles a square, through the room's `P`) into one opaque picture, copied onto the canvas in one `drawImage` where the back was, so the pools, figures and darks blend with it as before. No WebGL or a lost context: the 2D way (`drawBack2d`). `?back=2d` (anyone's) draws it the 2D way, to compare with `?report` on a phone. Hooks: `__shopStill()` adds `gl`, `backTris` (2D floor triangles in the last back: 0 with WebGL) and `glTris`; `__shopBackDiff()` draws the back both ways and compares; `__shopBench(n, true)` times a draw with the view moving. Scripts: `scripts/perf-room.mjs`, `scripts/stills-room.mjs`. Headless can't show its speed (no GPU: WebGL is software there). [2026-11-11-room-smooth.md](../decisions/2026-11-11-room-smooth.md). **Going in (Nov 11, Eric: "just make it take an extra second"):** while the town zooms on the door the room's pictures are painted at most `SHOP_FEEL.loadSliceMs` (4 ms) a frame (`shops/load-slice.ts`), the rest once it's black; the black lifts once the room has drawn `warmFrames` (3) frames, `warmMaxMs` (1 s) at the most, so their first-time costs are under it. Measure with `scripts/door-room.mjs`.

Eric, Nov 2: walk up to Babur's home and go in; inside, the Shopkeeper sells **Babur's Boss Crate**. Round 1 was the town side, with
buying stubbed behind one function; round 2 (Nov 2) put the stored data behind it: boss tokens, crate keys and the purchase
([shop.md](shop.md), "Boss tokens"; [2026-11-02-boss-tokens.md](../decisions/2026-11-02-boss-tokens.md)). Inside, the page's header says
the shop's name (the home's: **"Babur's Circus"**, **"Puddles' Botanical Garden"**), not "Town square" (on a computer's narrow header
column, on up to two smaller lines in the bar's same height, the full name as its tooltip). Decisions:
[2026-11-02-shop-interiors-r1.md](../decisions/2026-11-02-shop-interiors-r1.md) (this round's calls),
[2026-11-02-building-interiors.md](../decisions/2026-11-02-building-interiors.md), [2026-11-02-shop-zoom.md](../decisions/2026-11-02-shop-zoom.md)
and [2026-11-02-bigger-showpieces.md](../decisions/2026-11-02-bigger-showpieces.md) (the art's, on `claude/boss-art`).

- **Timber's Lumber Lodge and Rivet (Nov 3): an admin's town only.** Timber is in the game for admins first (core's
  `BOSS_ADMIN_FIRST`: only on an admin's boss select), so his home, his roaming, his chatter and his kid are too: `ALL_HOMES` has the
  fifteen, `HOMES` this town's (`town/admin-town.ts` `ADMIN_TOWN`: your profile's `admin`, read once as the town's code loads;
  `TownPage` waits for your account first, up to 3 s). In a player's town its plot is open ground. The lodge stands at (11, 32),
  west of the Colosseum: the one open ground left, between Boingo's Funhouse (7.8 squares, south-west) and Moo & Moon Meadow (8.5,
  north-west), 4 open squares to the Colosseum's wall (a square more than Folio's first place, which Eric moved), its door facing the
  park. Its art (`houses/timber.ts`) is the art branch's, 144 × 134. **Rivet**, Timber's woodpecker foreman (`ADMIN_BOTS`), walks
  with the bots there (`TOWN_BOTS`: the ladder's twenty, then Rivet, so a seat means the same bot in anyone's town), rated 1650
  (Timber's sim puts him between Moo & Moon and Puddles), "Timber's sidekick"; his sheet is baked as the others' are. The Colosseum's
  crowd stays the ladder's. His crate (`BOSS_CRATES`) shows in the Crates tab to admins (or whoever holds one), not in the FAQ; the
  server posts no town-chat line for a challenge of a boss in the game for admins first. Taking `timber` out of `BOSS_ADMIN_FIRST`
  puts all of it in everyone's town. docs/decisions/2026-11-03-timber-home.md.
- **Dash's Kicks and Tick (Nov 3): an admin's town only,** exactly as Timber's lodge and Rivet (Dash is in `BOSS_ADMIN_FIRST` too).
  His sneaker store (`houses/blitz.ts`, the art branch's `house-blitz`, 144 × 134: charcoal brick, a neon sneaker on the roof, the
  hanging pair on a wire to a pole on its own plot's east column) stands at (4, 34), beside the lodge in the west: the best of the
  little open ground left (7.1 to 7.6 squares from Boingo's, Moo & Moon's, the lodge and Big Boy's; the map's 8 to 10 fits nowhere
  now), its roaming ground on plain board, four open columns to the lodge. **Tick**, his sleepy tortoise (`ADMIN_BOTS`, after Rivet),
  rated 1850 (Dash's sim, 0.15, ties Sawyer's under Puddles': between Bishop Bo and Chip), "Dash's sidekick". His crate as Timber's
  (admins, or whoever holds one; not in the FAQ); no town-chat line for his challenge. Taking `dash` out of `BOSS_ADMIN_FIRST` puts
  it all in everyone's town. docs/decisions/2026-11-03-dash-home.md.
- **Hollow's cave (Nov 3): the first room that isn't a box.** Hollow is live, so his cave is in everyone's town. Its art
  (`shops/hollow-art.ts`, the art branch's `house-shop-hollow` at a53eba78) is a hook-shaped cave: in at the snowy mouth (row 19),
  up a passage past the frozen pond (the battle spot), round a bend west at the back to the counter in its own hollow. **Its floor's
  shape** (`SHOP_HOLLOW_FLOOR`, `.` floor, `#` rock; `RoomArt.floor`): `makeRoom`'s `mask` blocks every `#` square too (`Room.floor`;
  a box room's is null and nothing changes for it), so walking, taps and paths keep to the floor; the rock pieces stand where the
  art's `rockPiece` puts them. **The camera:** a drag's focus stays over the floor (`camFocus`: never into the rock or past the edge);
  past the 20 × 20 squares the rock goes on (one fill in the flat rock tile's own tone, under the horizon), and past the mouth the
  snowy night (`CAVE_SNOW`) where a box room has the bright day; a piece nearer the camera than you and drawn over you is see-through
  (`SHOP_FEEL.seeThrough`, 0.35: the passage's walls south of you, the mouth's arch as you come in; any room with a floor's shape,
  only its `seeThru` pieces where it lists them: Rolling Dough's doors and near walls, never its table, Nov 11). Its roof: dark stone
  and stalactites (`roof: "cave"`, the mockup's). **The Shopkeeper:** Hollow's dog (`characters/sidekicks/hollowdog.ts`, baked as
  the others; not a town bot: Glim stays Hollow's kid in the town) on (5, 2) and (6, 2) behind the 30 px counter, drawn at (5.5, 2.4);
  "Shopkeeper", no name; his tag drawn with him, so nearer rock covers it. "Hollow's Boss Crate" with Hollow's Smog (his ride, once Hollow's Bulb); the chat's
  night tone. His home's card keeps his line (the next each time) over "Go in". The tree of presents, 3 × 2, stands up whole
  (`RoomArt.upright`). docs/decisions/2026-11-03-hollow-shop.md.
- **Lights at every placement (Nov 3, every shop).** A light (`*_LIGHTS`, `*_POOLS`, named by its piece) shines on every place its
  piece stands (`lightsAt`, made once as the room loads: Hollow's five lanterns, Alfil's two braziers, Dash's shelves and windows),
  mirrored with a mirrored piece (`litDx`), moved with the crate on its counter, and fading with its piece near the camera. Until then
  only one place per piece name lit.
- **Wrangler's barn (Nov 4).** Wrangler is live, so his barn is in everyone's town. Its art (`shops/pig-art.ts`, the art branch's
  `house-shop-pig` at 0e4c00c6) is a box room: plank walls under a red top beam, straw on a plank floor, hay, saddles, troughs, four
  lanterns (lit at every placement), two pens of chess knights hopping in L's (3 × 2 squares each, standing up whole, `RoomArt.upright`;
  Eric, Nov 4: two white and two black in each pen), HunChess buckets standing about (`shops/hunchess-bucket.ts`, shared with Puddles'
  shop and the intro: since Eric's Nov 4 correction always seen from the side, no open mouth anywhere), the board on its hay bale at
  (4, 3) (`SHOP_PIG_BOARD_AT`, `RoomArt.stand`: a room piece until his intro's yank takes it), the battle spot a straw bed in a ring of
  rope, his red mat and your denim one its drawn marks (`SHOP_PIG_MARKS`). Its roof: dark rafters and two cross beams (`roof: "barn"`,
  the mockup's); the chat's day tone. **The Shopkeeper:** his rooster (`characters/sidekicks/rooster.ts`, baked as the others; not a
  town bot: the piglet stays Wrangler's kid) stands ON the counter (Eric's pick): `ShopDef.lift`, 27 of the room's pixels, raises a
  Shopkeeper (his feet, his shadows, his tag and card) onto the counter's plank top, his place its middle on the counter's own row,
  drawn just after the counter; every other shop has no lift and is as it was. "Shopkeeper", no name, Talk. "Wrangler's Boss Crate"
  with Pen Pony. His home's card: its name and "Go in" (it has no line). docs/decisions/2026-11-04-wrangler-home.md.
- **Grex's warehouse (Nov 4).** Grex is live, so his warehouse is in everyone's town. Its art (`shops/grex-art.ts`, the art
  branch's `house-shop-grex` at 0e4f6482, with its shared `shops/warehouse-kit.ts`) is a shady firework warehouse with a floor's shape
  as Hollow's cave (`SHOP_GREX_FLOOR`: 16 × 16, columns 2-17, rows 3-18, racking all round, blocked) but no rock (`cave` stays null: it's
  a box room otherwise; its tall roll-up door goes see-through over you as a cave's rock does). Blue and orange pallet racking loaded with
  made-up firework cartons, grey concrete with yellow lines, four high-bay lamps (lit at every placement), a NO SMOKING sign; the battle
  spot a hazard-striped zone, his red plate and your lift's steel plate its marks (`SHOP_GREX_MARKS`), the board already standing on a
  wobbly stack of crates at (9-10, 10), its foot 19 px south on the marks' line (`RoomArt.standDy`). Its roof: dark steel trusses
  (`roof: "warehouse"`); outside the door the night lot (dark asphalt); the chat's day tone. **The Shopkeeper:** "literally just a guy in
  the corner" (Eric): the shady dealer giraffe (`characters/sidekicks/dealer.ts`, baked as the others; not a town bot: Sparky stays
  Grex's kid) in the north-east corner by the taped SHOP sign, on (16, 3) and (17, 3), facing west (`ShopDef.flip`), drawn at his
  art's size (`ShopDef.tall`, 79 of the room's pixels, not the kids' `sidekickSquares`). No counter: a tap on his Boss Crate (on the floor
  at (15, 3)) or the bare corner behind him means talk too (`ShopDef.talk`, `makeRoom`'s `talk`). "Grex's Boss Crate" with Giraffe
  Gallop. **The crew** (`shops/grex-crew.ts`, drawn from baked sheets: `scripts/bake-grex-crew.ts` → `shops/grex-crew/*.png` and
  `grex-crew-sheets.ts`, a test checks each sheet's hash against the art): two sparkler leaners under the NO SMOKING sign, the clipboard
  guy at his pallet and the dozer asleep on his, standing where the art puts them (nobody walks through them); the scissor lift
  shuttling along row 5 and the forklift working the south-east corner on two laps (floor pallet up onto the shelf slot, then back down),
  a square every `SHOP_FEEL.crew.stepMs`. Before each square a machine looks at it and the one after it: anyone standing there (you, or
  a boss walking in) and it waits, going on once they're clear (Eric, Nov 4: "If you block it, it stops. If you move out of the way, it
  starts moving again"). The machines and the floor pallet block your walking where they are: a tap finds a way round them; one stepping
  into your way stops you where you are. Each client runs them from its own room's clock (no server state). Test hook `__shopCrew()`.
  docs/decisions/2026-11-04-jefferson-home.md.
- **Ginger's igloo (Nov 5).** Ginger is live, so his igloo is in everyone's town. Its art (`shops/ginger-art.ts`, the art branch's
  `house-shop-ginger` at 6ef02ce9, with its `shops/candy-kit.ts`, which imports `warehouse-kit.ts`) is a candy shop inside his igloo
  run by little gnome-ish elves: a round floor 10 squares across round (9.5, 9.5) (`SHOP_GINGER_FLOOR`, a floor's shape as Hollow's,
  not a cave), the entry tunnel and the stairs' feet; the walls one curve of overlapping 45 px cards (no gaps), the candy wall of gravity
  bins and tall tubes round the back and both sides, ice lanterns, barrels of candy canes and loose candy; the battle spot glossy ice with
  his peppermint and your snowflake as its marks (`SHOP_GINGER_MARKS`). Its roof: the dome's ice blocks arching overhead (`roof: "igloo"`);
  outside the doorway the snowy night; the chat's day tone. Its pools of light and the battle spot's cool shine are baked into the
  floor's picture (they never change: no glows a frame). **The Shopkeeper:** the elf in a Santa hat (`characters/sidekicks/elf.ts`,
  baked as the others; not a town bot: Crumb stays Ginger's kid) behind his half-round stand at the back middle, under the CANDY sign,
  on (9, 5) and (10, 5), drawn at his art's size (`ShopDef.tall` 25). "Ginger's Boss Crate" with the Candy Cane Sled.
  **The second level** (`shops/levels.ts`, the first shop with one): a catwalk 40 px up along the back curve ((7, 5), (8, 4) to (11, 4),
  (12, 5); the steps round the curve diagonal), and a straight flight of stairs at each end on its own row (west (5, 5) low, (6, 5) high,
  its foot (5, 6); east mirrored, (14, 5), (13, 5), foot (14, 6)). Those squares are walkable only along their chain (`Room.levels`,
  `around`): from the floor only from a foot, never off the deck's front edge. Your figure (and every elf) is lifted by one height curve,
  `liftAt`: the steps' heights from the art (each quarter of a square a 5 px step) joined in straight lines between the steps' middles,
  easing up off the floor over the half square in front of the low step; drawn half a square nearer up there (`levelZ`), in front of the
  cards it stands on. A tap on the deck as drawn walks you there (the nearer free staircase); the arrow keys go along the chain (left and
  right along the flight and round the curve, up from a foot climbs on, up and down on the deck nothing). Inside every room, the up arrow
  now walks you up the screen (rows run toward a room's camera: it walked you down; since Nov 5 held by `Walker.rowsUp`, see "Arrow keys"). **The elves** (`shops/ginger-elves.ts`, drawn from
  their sprites as the room loads, about a hundred small frames): three walkers on their loops round the battle spot, and the dispensing
  pair (box and notepad) on their 47.5 s loop: the lower row's bins, up the east stairs, the upper row's tubes along the catwalk, down
  the west stairs. Each waits while you (or the boss walking in) stand on or just ahead of its way (`SHOP_FEEL.elves.look`), and takes its
  square (and, walking, the one just ahead): a tap walks you round them (up the other staircase if one is on the nearer); one in your way
  as you walk and you wait, then go on or round; an elf waiting for you while you wait for it and you give way. No server state. Test
  hook `__shopElves()` (with your figure's lift frame by frame). docs/decisions/2026-11-05-ginger-home.md.
- **Folio's sanctuary (Nov 5).** Folio is live, so its Folded House has an inside in everyone's town. Its art (`shops/folio-art.ts`, the
  art branch's `house-shop-folio` at e7e08bcf, with its `shops/paper-kit.ts`, which the turtle and the intro's props share): a box room
  that is a page still being written, folded and colored in the middle and thinning to ink sketch and ruled blank paper toward the
  edges and the back, a margin line down its west side, "being written" lines on the lanterns and the back wall (their idle loops). Its
  battle spot is the clean page (36 flat `page-<col>-<row>` tiles, columns 7-12, rows 8-13: `isFloor` takes `page-`, never the drifting
  `pages`, and `marksOf` takes them as its circle), its marks `SHOP_FOLIO_MARKS`. Its roof: pale folded paper, pleats running up to a fold
  (`roof: "paper"`). Its stained-glass windows light in each pane's color at every placement, and their pools lie on the paper as
  color (`RoomArt.poolBlend` "multiply", a tint sprite fading to its own color) and drift on one slow sine (`PoolDrift`, `driftAt` in
  `room.ts`: 9 and 4 px either way over 40 s). Its Shopkeeper, the paper turtle (`characters/sidekicks/folioturtle.ts`, baked as the
  others; not a town bot: Pleat, the frog, stays Folio's kid), behind the low (19 px) counter on (9, 2) and (10, 2), drawn at (9.5, 2.4).
  "Folio's Boss Crate" with the Paper Crane. The chat's day tone. docs/decisions/2026-11-05-folio-home.md.
- **Smudgy's studio (Nov 6).** Smudgy is live, so his Art Gallery has an inside in everyone's town. Its art (`shops/smudgy-art.ts`, drawn
  by hand in code with `shops/paint-kit.ts`; a copy on `claude/boss-art` under `scripts/boss-art/out/house-shop-smudgy`): a box room, a
  paint studio in a moody, deep palette (dark teal, deep blue, oxblood, plum, a few warm highlights), dark plank floors with drips and drop
  cloths, every wall hung with layered abstract canvases, easels, paint pots and brush jars, the Colosseum's pixel pieces
  (`colosseum/pieces-gba.ts`'s models) as sculptures on plinths. **The life class**: the Colosseum's knight turning on a round platform
  (16 frames, 6 s a turn) at (9.5, 8), eight art-student chameleons (Dabble's rig in smocks, four colors) on stools round it at easels,
  one 32-frame loop (8 s: the canvas blank, outline, blocked colors, finished; a brush dip each stage) shared by all, each painter
  `ShopPlace.t0` into it (an eighth apart; ShopRoom draws a piece's frame at `now + t0`). Its battle spot is a drop cloth (24 flat
  `circle-<col>-<row>` tiles, columns 6-13, rows 13-15), its marks `SHOP_SMUDGY_MARKS` (7, 14) and (12, 14), the round table under its
  white cloth (`table`, solid) between them with its stools. Its roof: dark beams over a skylight (`roof: "studio"`). Gallery picture lights (Eric: "lighting that comes down on the walls like in an art gallery"): a brass lamp atop every wall panel, its warm cone baked into the panel and lit at every placement (`SHOP_SMUDGY_LIGHTS`, `SHOP_SMUDGY_POOLS` on the wall). Its Shopkeeper, the
  gallery owner (`characters/sidekicks/smudgykeeper.ts`: Dabble's rig, gray-green, an oxblood smock and gold half-moon glasses; baked;
  not a town bot: Dabble stays Smudgy's kid), behind the counter on (9, 2) and (10, 2). "Smudgy's Boss Crate" with the Brush Ride. The
  chat's night tone. docs/decisions/2026-11-06-smudgy-home.md.
- **Boingo's Funhouse (Nov 6).** Everyone's town. A 24 x 24 arcade (`shops/boingo-art.ts`, `RoomArt.n`) in `CLOWN_PALETTE` under an arcade ceiling of bulbs (`roof: "arcade"`): a 3-level net climb with a spiral slide and a ball pit, the spinning light game, roll-ball lanes, the squirt race (5 clown players, knights racing on a loop), the
  prize counter (the clown attendant `characters/sidekicks/funkeeper.ts`, "Shopkeeper"; "Boingo's Boss Crate" with Boingo's Pogo) and the pogo under a spotlight with its price sign (`pogoSign()`, the crate's price). **The claw machine** (19, 7): the kit model `town/kit/models/claw-cabinet.ts` placed by `shops/claw-cabinet.ts`, its claw posed
  from the play (`claw/view.ts`); walking up glides the camera in (`SHOP_FEEL.claw`), its coin slot opens `openClawMachine()`. His challenge: the default intro on his carnival mat. docs/decisions/2026-11-06-boingo-home.md.
- **Rolling Dough (Nov 11), an admin's town only** (`zebra` in `BOSS_ADMIN_FIRST`; no town boss: `hasTownBoss`). **Out front, a stand-in**
  (`STAND_IN` in `world.ts`: the "Bakery guard", the flat-cap guard's drawing, on the home's rest square, never roaming or talking on his
  own; in today's town beside its door): his card is his name, a line row kept two lines high and **Talk** ("the boss is inside", one of
  `ZEBRA_OUTSIDE_LINES` at random). Front room (`shops/zebra-art.ts`): a tapped guard and the counter zebra's Talk say he's in the back
  (`ZEBRA_BACK_LINES`, at random, in a bubble); the guards' `watch` follows you. **The door between rooms** (`ShopPlace.door`,
  `Room.pass`; "Go in" / "Go out front"; Town.tsx `goThrough`) leads to the dim back room (`BACK_ROOMS`, its own fixed camera): the chatter,
  Don's card: **Challenge** alone (Nov 11, docs/decisions/2026-11-11-bakery-challenge.md). It plays his beat (the crew stand, draw and
  aim at you, each turned to your side, his roll at your angle, `aimAt`, following you as you move), then the walk-out (`WalkOut`: four
  goons pick up the set kept before his table, `ZEBRA_BACK_SET`, and carry it out, Don and you following; no taps), then
  fades to the front room's pad (`SHOP_ZEBRA_PAD`), the goons carry the set-up in from behind the door (`SetupScene`), five watch, `intros/zebra.ts` plays: his line, his `breadPop`, Beanie's line over him (`crewLine`), his bread splash as the wipe (`zebra-intro-art.ts`, sounds `zebraWhoosh`, `zebraTumble`). Hook `__shopZebra()`; tests `shop-zebra.test.ts`, `e2e/zebra-home.spec.ts`; docs/decisions/2026-11-11-zebra-home.md.
  Don sits behind his table: his part over its top is drawn again just after it (his room's scene, `zebra-people.ts` `OverTable`, Nov 27), so it hides only his lap.
  Its floor tiles' names start `floor-` (`floor-back-*`, `floor-rug-*`, `floor-mat-*`: room.ts `isFloor`), so they're baked into the
  floor; a tile named otherwise stands up as a piece every frame (Nov 11: the back room's 196, ghosted as you walked behind them).
- **Which homes.** Babur's Circus (`tiger`), Puddles' Botanical Garden (`gardener`) and Alfil's Pyramid (`alfil`, Nov 2: Woolly the Shopkeeper, "Alfil's Boss Crate" with Alfil's Howdah, a sandstone ceiling, the chat's day tone) and Big Boy's Crib (`bigboy`, Nov 2: Blocky the Shopkeeper, "Big Boy's Boss Crate" with Big Boy's Buggy, a nursery ceiling of sky, clouds and stars, the chat's day tone; a ball pit, solid, under a walkway, the shop's platform and the battle circle you walk on, the circle in the walkway's foam squares with a zoo-animal rug in its middle; his toy airplane, three squares deep, stands up whole at its foot, `RoomArt.upright`, rather than lying flat as a plan) and Timber's Lumber Lodge (`timber`, Nov 3, an admin's town only: Rivet the Shopkeeper behind the middle of the workbench, "Timber's Boss Crate" with The Log Roller, a lodge's ceiling of dark planks between heavy beams, the chat's day tone; the giant king being carved on its dais, 4 × 2 squares, stands up whole, `RoomArt.upright`; the circle's branded start marks, `SHOP_TIMBER_MARKS`, passed as Big Boy's are; his challenge his own intro since Nov 3, the log he gnaws into the table, his line "Hard hats on. We're building today.")) and Dash's Kicks (`dash`, Nov 3, an admin's town only: Tick the Shopkeeper on the counter's middle squares, drawn half a square back and west (`at` [9, 1.5]) so the low tortoise's head shows over the 30 px counter, clear of its shoe boxes; "Dash's Boss Crate" with Cheetah Shoes; a store's ceiling of white tiles and light panels; the chat's day tone; the halfpipe, 4 × 2 squares, stands up whole, `RoomArt.upright`; his try-on mats, `SHOP_BLITZ_MARKS`, passed as Timber's are) and Hollow Peak (`hollow`, Nov 3, everyone's town: below, "Hollow's cave") and Wrangler's Stall (`pig`, Nov 4, everyone's town: above, "Wrangler's barn") and Grex's Fireworks (`grex`, Nov 4, everyone's town: above, "Grex's warehouse") and Ginger Igloo (`gingerbread`, Nov 5, everyone's town: above, "Ginger's igloo") and Folio's Folded House (`folio`, Nov 5, everyone's town: above, "Folio's sanctuary") and Boingo's Funhouse (`clown`, Nov 6, everyone's town: above): `SHOPS` in `town/shops/shops.ts`. Their home's card
  is its name, centered, and **"Go in"** (gold) under it, centered, nothing else (Eric, Nov 2: "chop the Shop and Coming soon": a short
  card, `.town-card.town-door`); every other home's card is as it was (its name, Hollow's line, "Shop" greyed and "Coming soon").
- **One way in** (Dec 9, Eric: "one set of code for every room, even the battle tower ... You walk into the room, it loads the room, and
  that's it"; [decision](../decisions/2026-12-09-rooms-one-path.md)): every room is shown by Town.tsx `enterRoom(home, part, how)`. `how`
  is by the street's door (the zoom, with or without a boss's challenge), through a door between a home's rooms, by a challenge started
  inside (Don Dough's walk-out), or with the town opened straight in (back from a tower floor, the last spot). It puts the black up,
  loads the room with what it names, makes sure the engine is there (`roomReady`) and shows it; a load that fails puts you back where
  you were. Nothing of the street's is loaded in a room on any way in: the street loads only as you walk out (`goOut`). Tests:
  `e2e/town-street-render.spec.ts` (the door and straight in), `e2e/zebra-home.spec.ts` (the door, room to room, a challenge inside).
- **A room names its own extras** (Dec 9): its scene (`ShopDef.scene`, a `RoomFx`) and its cards (`ShopDef.cards`, a `RoomCards`: the
  keeper's, the second keeper's, a door's, the boss's challenge, and what shows over the room), loaded with the room by `loadExtras`
  (`shops/extras.ts`), each a chunk of its own. Town.tsx gives every room the same `RoomHost` (where you stand, the way through a door,
  the tower's climb and the Hidden Boss's room as the screen keeps them) and picks nothing by a room's id. `ShopDef.back`: the room's
  back button leads to another of its home's rooms (the tower's floor room: down to the lobby). **Adding a room:** its `ShopDef`
  (`shops/shops.ts`), its art module and its line in ShopRoom.tsx's `ART` table, its house on the street, its paths in
  `e2e/areas.json`. Still by id in Town.tsx: the tower's climb (the elevator's run check, the floor's flow, back from a floor, a
  party's floor, the chat's "Go to the tower") and the Hidden Boss's room (the server's answer before his door, its client).
- **Going in.** "Go in" walks you to the square in front of the door (the plot's front row's middle, a row out); there the town zooms in on
  the door (a CSS scale of the town's canvas about the door, `SHOP_FEEL.doorZoom` over `doorZoomMs`) and fades to black (`.town-fade`,
  `fadeMs`), the room's code and art load (only now: `shops/ShopRoom.tsx` and each room's art are chunks of their own), the town waits
  (`pause`: no frames, nothing moves, its chips put away) and the room fades in from black. **Going out** ("Go out", or the back button,
  which inside a shop means out, not home): the room fades to black and the town zooms back out from the door, you where you stood.
  A Back or Go out tapped while the room still fades in waits for it, then goes out (`outNext`, Nov 12: it was lost); a way through to
  another room (the stairs' Go up, a back door) tapped then waits the same way and goes through (`passNext`, Nov 13). A way through
  to the room you have just come into is that same way tapped twice, and you stay; a Go up tapped again while the server answers the
  walk-up's top floor is that same climb (Nov 14: kept, it went through to the top again as the top faded in).
  **The area banner (Nov 11, Eric's mockup):** as the black lifts on a room you walked into through its door (the town's, or Rolling
  Dough's door between rooms; never one you arrive in by a challenge), its name across a soft dark band a third down the room's view:
  the boss's name and 's in gold in the pixel font ("DON DOUGH'S"; Rolling Dough's back room "BACK ROOM"; a room with no boss nothing; never over a name that already starts with the boss's name, "GINGER IGLOO", "HOLLOW PEAK", "CHANDY'S SWAMP": Eric, Nov 16),
  gold rules above and below, the home's name in Archivo Black (`town/AreaBanner.tsx`, `areaBannerOf`, from the homes' and rooms'
  data). Fades in 0.4 s, holds 1.8 s, fades out 0.6 s (`AREA_BANNER`; reduced motion: no fades); taps pass through it; sized from
  the room's view (container units). **Room music:** off since Nov 23 (Eric: "walking into a building no longer triggers the boss's music. I want that to stop."; `ROOM_BOSS_MUSIC: false`, `shops.ts` `roomMusicFor`; docs/decisions/2026-11-23-room-music-off.md): the town's music carries on inside every building but the Battle Tower, which plays its own (Nov 28, `ROOM_OWN_MUSIC`, `roomMusicOn`), and the Walk-up's top floor, his childhood room, which plays `recluse-house` as it shows (Dec 6; its hall and landing keep the town's). With it back on, the boss's theme loads as the door zooms and plays as the room shows; a
  challenge's starts as its splash starts, the splash held up to 2 s for it (`stormIn`; docs/areas/bosses.md "Music"). Tests: `e2e/zebra-home.spec.ts` (the banner's words, place, taps through it, gone by 4 s; none
  arriving by the challenge), `packages/app/test/music.test.ts` ("a boss's room").
  docs/decisions/2026-11-11-area-banner-room-music.md.
- **The room** (`shops/ShopRoom.tsx`): 20 × 20 squares from the art's layout (`shops/babur-art.ts`, `shops/puddles-art.ts`, copied from
  `claude/boss-art`), drawn as the approved mockup (`scripts/boss-art/shop-view.ts` there) drew it, through `camera.ts` (`setView`'s
  `sets`: the room's own camera sets): the floor tiles baked once into one picture and laid flat in blocks of two squares (a block drawn
  large near the camera a square at a time: `floorBlock`, `floorSplitPx`), each upright piece stood at its foot at 37 px a square, Puddles'
  pond garden (`d: 8`) laid flat on its 40 squares with the strip above its north row (its plants' tops) standing up, the Shopkeeper and
  you among them far to near; the tent's canvas or the greenhouse's glass above the walls, and the bright day past the low front wall.
  Babur's three burning hoops glow (their pools and halos, the art's `piece`-keyed lights, `SHOP_FEEL.glow`). Every piece's frames are
  drawn into canvases as the room loads, behind the black; animated pieces loop on one clock (the hoops, the pond, the palm, the fountain,
  the crate, the balloon cart). A piece nearer the camera than `nearFull` squares fades out (gone by `nearGone`): the front wall as you
  stand at the door. One loop on one Canvas 2D canvas; headless, 60 fps walking on a phone and a computer (Nov 2).
- **The camera.** You start at **the town's zoomed-in camera** (`SHOP_FEEL.startZoom` 1, the − greyed since Dec 4; Eric, Nov 3: "the further out of
  the two by default"; it was Close until then: docs/decisions/2026-11-03-home-zoom-out.md). + goes to **Close** (`SHOP_FEEL.close`: h 3.2,
  back 2.4, pitch 24°, cy 0.3, in place of the town's numbers of those names; the box's shape blends the rest as in the town). The town's
  − / + switch between the two (the wheel
  too); a drag looks around (kept inside the room) exactly as the town's does, the floor following the finger both ways (Eric, Nov 2: "when I
  drag from down to up, it should be the same as the town movement"; the room's rows run toward the camera where the town's run away, so
  its camY goes the other way); the focus button brings it back.
- **Walking** (`shops/room.ts`, pure): a tap walks you a square at a time round what's solid (the walls, the counter, every solid piece's
  squares, the way out's own squares, the Shopkeeper's); a tap on something solid walks you beside it. A tap is the town's press
  (`town/press.ts`; Nov 5, `shops/tap.ts`): what's under the finger is picked at the press and again at the release, and it walks you
  only if both are the same (the camera trails your walk, so a release alone could pick the square beside the one you pressed;
  [2026-11-05-ginger-steps.md](../decisions/2026-11-05-ginger-steps.md)). There's no joystick (the town has none either). Inside is just you: the town's bots and other players don't come in.
- **On a ride** (Eric, Nov 2: "your rider goes in with you"; `SHOP_FEEL.rideInside`, true): your ride comes in under you, the town's own
  rider (its frames as `town/rides.ts` composed them, the ride at its scale, 0.75 of the pawn), at the room's camera; its idle standing,
  its move a cycle a step, its side, back (up the room) or front (down it) the way you go, at its pace (`RIDES.speed`). You come out still
  on it. false: it waits outside and you walk in on foot, as round 1 had it. No ride: on foot.
- **The Shopkeeper**: the boss's kid's sheet (Stripes for Babur, beside the counter's east end: behind it the 58 px counter hides him;
  Drizzle for Puddles, behind the middle of the low counter), its idle playing, a blue "Shopkeeper" tag. Standing still on a
  square right in front of its counter, its card shows (**"Shopkeeper"**, **Talk**); a tap on it or the counter walks you to the nearest
  of those squares. A card you close stays closed until you move on. **Talk squares** (Nov 21, Eric: "I do want it to be the same for
  the other clerks. Like, you have to actually be near them"): `Room.talkAt`, a shop's own (`talkAt` in shops.ts: Don Dough's table
  foot, the walk-up's doors, the Battle Tower clerk's counter front), else `room.ts frontOf`: under each of the keeper's columns, the
  first floor square south of the counter (or of the keeper, when no counter is in that column: Babur's, Grex's, Chandy's stand);
  never a catwalk square. No more talking range (`SHOP_FEEL.talkRange` is gone). Every shop's squares are checked walkable and
  reachable from the door: `packages/app/test/shop-talk-front.test.ts`.
  [2026-11-21-shopkeepers-talk-in-front.md](../decisions/2026-11-21-shopkeepers-talk-in-front.md).
- **A panel stands in the middle of the room** (Nov 20, Eric: "the whole box itself should be centered"): the crate's card and a
  keeper's panel (the Battle Tower's clerk: `.town-mid`, ShopRoom.tsx `cardMid`) stand centered in the room with no tail; on a phone,
  where one reaches over the walking keys' column, in the middle of the room above them (`cardFloor`). The small cards stay over their
  speaker. Every card's labels and short lines centered: [2026-11-20-ui-centered.md](../decisions/2026-11-20-ui-centered.md).
- **The crate's card** (Talk): in the middle of the room, **"Babur's Boss Crate"** / **"Puddles' Boss Crate"**, the crate's picture, its
  prizes (the boss's ride first, always: Balloon Pup; Puddles's Mower; then **"+ 24 Beta Crate items, Common to Epic"**), the price line
  (**"3 Babur tokens, or 1 Babur token + 1 crate key"**, `BOSS_CRATE_PRICE` in core's settings), what you have (**"You have 2 Babur tokens
  and 1 crate key."**: `bossHoldings`, your locker's, drawn again whenever your account changes) and two buttons, **"Buy with 3 Babur
  tokens"** and **"Buy with 1 Babur token + 1 crate key"**, each greyed while you can't pay that way (`canAfford`), both through
  `buyBossCrate(boss, way)`: the server's purchase (round 2), into your inventory, unopened (Eric, Nov 2; the Crates tab opens it:
  [shop.md](shop.md), "Boss crates you hold"). Its answer shows in a row under them that's always there, 40 px high, in the card's white
  at 13 px (Nov 12: it was the 11 px gray "Coming soon" style, and Eric missed it): **"Babur's Boss Crate is in your inventory."**, or the
  server's reason (**"You need 3 Babur tokens."**). The price line is its own class, `.shop-room-price` (Nov 12: it shared `.shop-price`
  with the Shop screen's cream price button, which won). **After a buy** (either way; Eric, Nov 12) a pop-up over the room and the card
  (dimmed under it, never moved): **"You got Babur's Boss Crate!"** (`gotLine`), the crate's picture, "It's in your inventory.",
  **Open now** and **Later** (44 px). Open now opens it with the Crates tab's own `CrateOpening` (the strip, the reveal; the same route and
  odds), in a box over the room in the app's light or dark surface; its Done (or Later, or Escape) closes it and leaves the card as it was.
  A failed buy: the row says why, no pop-up. e2e `shop.spec.ts`, "Boingo's Boss Crate bought in his Funhouse";
  docs/decisions/2026-11-12-boss-crate-bought.md.
- **The chat log inside** (Eric, Nov 2: "make the default text color white, or black, depending on darkness of background in the shop"):
  the town's chat box over the room takes the room's tone, not the sky's (`ShopDef.chatTone`: TownChat's `data-tone`): Babur's dark tent
  `night` (white words on a dark tint), Puddles' light greenhouse `day` (dark words on a light tint), whatever the time outside.
- **The way out**: standing on one of the two squares just inside the door, a card says **"Go out"**. The door is behind you as you look
  north: walk back toward it, or drag the view back to it and tap it.
- **A door tapped from anywhere (Nov 20, Eric: "tap on the door, like no matter where you're standing, and then hit go in, and then it
  would just run you to the door").** In every room a tap on a door's picture (the way out, any door to another room: the tower's elevator
  and way down, Rolling Dough's back door, the walk-up's stairs) opens its card at once, over the door (`aimDoor`; a walk under way stops at
  the end of its step); its button runs you to the nearest square just inside it (`ShopCtl.go`, room.ts `doorGoal`), then does its action
  (Town.tsx's tower buttons through `atDoor`). The picture counts where it's drawn plus `SHOP_FEEL.doorPad` (10 px; a picture under
  `doorMinPx`, 44, its whole finger-sized box: `onDoorPic`, `opaqueNear`), never the Shopkeeper over it or the floor just inside a door (that
  still walks you there, the card showing as you arrive). A tap elsewhere or an arrow key on the way cancels the run. Not while there
  are no cards (`noCards`: a challenge, Don Dough's from his Challenge on): one rule for every way a card opens, so a tap on a door's
  picture then walks you to the floor under it, as before (the back door stands in the back room's near wall, over the floor behind it).
  Tests: `packages/app/test/room-door-tap.test.ts`; `e2e/battle-tower.spec.ts`, "the elevator tapped from across the lobby";
  `e2e/zebra-home.spec.ts`, Don's beat (the walk to 4,8 by the back door).
  [2026-11-20-room-doors.md](../decisions/2026-11-20-room-doors.md), [2026-11-20-no-door-cards-in-a-beat.md](../decisions/2026-11-20-no-door-cards-in-a-beat.md).
- **Test hooks** (test switches on): the room's canvas `canvas.town-shop-canvas` carries `data-room`, `data-you`, `data-ready`;
  `__shopAt("keeper" | "door" | "square", [c, r])` (and `"pic"` with where a door leads, `"out"` the way out: a point on its picture), `__shopCam()`, `__shopBench(n)`, `__shopRide()` (your ride inside).

## The Walk-up, the Hidden Boss's building (Nov 13)

An old Brooklyn corner walk-up (Eric's 1940s photo, `notes/mockups/2026-11-12-eric-hidden-boss-building-ref.webp` on the director's
notes branch): **in everyone's town** since Nov 13 (Eric: "It doesn't need to be admin only... the site is behind Cloudflare"; it was an
admin's only for a day, `"recluse"` in core's `BOSS_ADMIN_FIRST`); his Boss Battle tile stays locked (he's `adminOnly`: met only from
his room, below, and the Crowd's final). Its name is "The Walk-up"; the boss's is core's one string ("Hidden Boss"), never his real one.
[2026-11-13-hidden-boss-building.md](../decisions/2026-11-13-hidden-boss-building.md). On the ring of fourteen's spacing it's the
exception: about 7 squares from Ginger's igloo (`town-camera.test.ts`).

- **Outside** (`houses/recluse.ts`, 144 x 224, drawn in code): four stories of red-brown brick with stone quoins, a bracketed cornice and
  a little pediment, arched stone hoods (the top floor's windows round-headed), a black iron fire escape zigzagging down the east bays, a
  striped awning over a little shop, the stoop and the front door (x 90), a barred window. **No sign** (Eric: "no address plate or name
  on it"): its sign face is empty (`w: 0`) and render.ts writes nothing on it. The top floor's lit window (the child's) has a lace
  curtain that stirs. The street town: the corner lot of Fountain Street and Seam Avenue (`street-plan.json`, 47-50; the row shifts it
  0.23 onto the corner), its box brick with arched side windows and a water tank on its roof (`home-boxes.ts`); the lamp that stood at
  (50, 31) is gone (Eric's no-lamp-in-front rule). Today's town: (45, 7). On the map and its chip: the lit top window (`BOSS_FACE`).
- **Nobody out front:** `hasFigure` (world.ts) is false for it, so the town's figures (`Town.bosses`) skip it; it's the last home, so
  every figure keeps its home's index.
- **Inside, three rooms** (`shops.ts` `RECLUSE_ROOMS`; smaller in than out), **all three with his room's walls**: each side wall one
  surface (Eric, Nov 13: "build the walls in the room like we did for his room"; `shops/side-walls.ts`, shared by his room's scene and
  the hall's and landing's, `recluse-stairs-scene.ts`; the layouts' side squares and back corners solid blanks). The **hall** (its front,
  from the street door; 7 x 7, `shops/recluse-stairs-art.ts`: a white hexagon mosaic with a black band, dark green dado, flats 1A and 1B
  and the mailboxes under a sconce in the back wall, a radiator, the stairs up at the back right); the **landing** (7 x 7: oak boards and a red runner, flat 2A, a window
  on the airshaft, the stairs down at the front, the stairs up at the back right); the **top floor**, his room (the mockup's 9 x 9 child's
  room, `recluse-art.ts`, its one-surface side walls; the child playing his 1956 game: `recluse-scene.ts`, given to the room as its `fx`
  with `{ live: true }`, so you're drawn and the four stand-in pawns aren't; on the wall clock, so his game is where it is whenever you
  come up). Its door in the front wall leads down to the landing.
- **The stairs** are room-to-room doors (Rolling Dough's back door's kind, room.ts `door: RoomPart`): a room can have several now
  (`Room.passes`; `pass` is the first), each naming the room it leads to; its card says **Go up** or **Go down** (by the floors), and you
  arrive at the stairs you came by (`passArrive(room, from)`; in the game since Dec 9, Eric: until then Town.tsx passed no room, so up from
  the hall you landed by the stairs up; test: `e2e/town-street-load.spec.ts`, "a room that doesn't load"). The same fade as Rolling Dough's door.
- **The flats' doors** are talk pieces with `locked` lines: a tap walks you to that door's own spot (`talkNear`), and its card
  ("Apartment door") says a short line in turn, with OK. His room: a tap on his board walks you round to its front; his card ("Hidden
  Boss") has the room's own challenge (below: **His room's challenge**).
- **By the time of day (Nov 14, Eric: "it's always light in that room... the outside shining should be like a moon at night"):** the
  three rooms take the town's light as they load (sky.ts `skyNow`, `roomLight`: the same weights and `?sky=` as the street, no second clock;
  dawn and dusk share one warm look; night from half night). `ShopRoom.tsx` keeps each walk-up room once per light (`LIT_ROOMS`, key
  `<room>@<light>`); a change while you're inside shows the next time a room loads. His room (`recluse-art.ts` `recluseLit`): day as drawn;
  dusk an orange-pink sky over the roofline, a window lit across the street, the floor panes longer and warmer, a light warm wash; night a
  dark blue sky with the moon and stars, two windows lit across the street, the panes pale moonlight, a gentle blue wash (RoomArt `dim`
  and the new `dimRGB`, the lights over it). The hall's street door and the landing's window darken the same way (`recluse-stairs-art.ts`
  `recluseStairsLit`), the sconces still lit. Only the window and floor tiles are drawn again, once per light; nothing per frame. The
  summoning's light draws over it as before. The dev preview takes `?sky=` too. Test: `test/recluse-building.test.ts` ("by the time of day").
- **Music:** `recluse-house` (themes.json) is his room's theme only (`ShopDef.music`; `roomTheme`); the hall and the landing have none.
  Off since Nov 23 (`ROOM_BOSS_MUSIC: false`): the town's music carries on inside; with it on, the theme loads as you go in at the street
  door (`homeTheme`) and plays in his room.
- **Banners:** the hall "Hidden Boss's / The Walk-up", the landing "Second floor", his room "Top floor".
- **See-through:** each room's front door (the street door, the stairs down, his room's door) and front band go see-through over you
  (`RoomArt.seeThru`, which a box room may list now too: you walk in, or come up, just behind them).
- The dev preview (`/hidden-room-preview.html`) stays a dev page: the build has only `index.html`.
- **His room's challenge (Nov 13; [2026-11-13-hidden-boss-challenge.md](../decisions/2026-11-13-hidden-boss-challenge.md)).** Eric's
  rules: you challenge from his room only, and wait there; four at most in it; at four, the summoning, then his fight together.
  - **The server** (`server/src/hidden-room.ts`, in the live hub's memory: a restart forgets it, and each device in the room goes back in;
    `POST /api/town/hidden`, `hidden-room-api.ts`): per town instance (the town's `room`: production's one, each test's own with
    `?townroom=`), the room's people and one request. Signed-in accounts only (a guest goes up and watches, uncounted, Challenge greyed:
    "Sign in to challenge him."; the app asks nothing for them). An account banned for fair play can't go in or challenge: the same
    `banCheck` as PLAY (the account and the device cookie, at most once a minute), 403 with `banned` and the ban header, and the app shows only
    the ban screen (review M1; since Nov 13 a ban means you can't sign in: [fairplay.md](fairplay.md)). A rest (`boss:recluse` or `raid`) refuses a challenge and ends a request the bots fill with its line. Every number in core's `HIDDEN_ROOM`: `players` 4, `capSec` 300,
    `pollMs` 1500, `silentSec` 20, `outcomeSec` 60, `bots` 3, `botJoinMs` 2000, `joinWaitSec` 60, `shutSec` 300.
  - **A full room doesn't keep a challenger waiting** (Dec 4, the town audit, M3, and its review's M-1 and S-1;
    [decision](../decisions/2026-12-04-town-audit-server.md), [the review's fixes](../decisions/2026-12-04-town-audit-review-fixes.md)):
    while four are in the room and someone waits on it (a request is open, or someone was turned away at the door within the last
    `capSec`), the time a member spends out of the request is counted on their account. At
    `capSec` of it they're put out and can't come back for `shutSec` (5 minutes since Eric's answer of Dec 4; it was 15). The app
    walks them to the landing with a note that says why and for how long, and the stairs say it again, with the minutes left, until
    the wait is over: "Other players were waiting for the room and you hadn't challenged the Hidden Boss, so your place was freed
    for someone else. You can come back in 5 minutes." (core's `HIDDEN_ROOM_LINES.putOut`; it was "The door is locked."). The count is kept
    `shutSec` after it last grew, so leaving and walking back in goes on from where it stopped, and a Challenge followed by a Cancel only pauses it. It
    starts again when a request they were in ends, at its cap or in a fight. Walking about doesn't count as challenging. A room with
    a place free, or one nobody waits on, keeps anyone, and so does the admin whose test bots fill it. A knock at the door lapses
    after `capSec` (the review's S-1: one knock counted for as long as the room stayed full), so one alone never reaches the cap; the
    door's line says to try again in a few minutes, and trying again knocks again, so four who never challenge can't hold the room
    against someone who keeps trying. A knock from an account the room put out doesn't count. Before Dec 4, one account that came in
    and never challenged held a place for good, so three challengers never reached four.
  - **The room's idle clock is the server's** (Dec 4, M3): since your square last changed or you were last in the request. Past the
    town's limit (`TOWN_AFK.bootAfterSec`) someone not in the request is out of the room, and the app walks them back in if there's a
    place. A body's `idleMs` isn't read (the app still sends 0).
  - **The door:** the stairs up from the landing ask the server first (`enter`): with four people in the room (bots and those who haven't
    challenged count), "A team is in the room right now. Try again in a few minutes." with OK (`HIDDEN_ROOM_LINES.full`; Eric, Dec 4:
    "if it says it's locked, it says like there's … a team … currently playing in there"; it was "The door is locked."), and you stay
    on the landing. Nothing says "locked", and a room with a place free keeps out only an account it put out. No wait list and no
    second town for now.
  - **The count:** his card (`HiddenRoom.tsx`) has Challenge and Cancel (each greyed while it doesn't apply: nothing hidden) and a line,
    "Up to 4 fight him together." or "2 of 4: Ann, Bo"; over the room, **"Challengers 2 of 4"** for everyone in it, from "0 of 4" as you
    come in, so it never appears from nothing (`.hb-count`; greyed for a guest, a device too young or a banned account). The app asks every `pollMs` (`hidden-net.ts`, with where you stand), and the others in the room are drawn as pawns
    gliding to where they stand (`recluse-scene.ts` `people`; a newcomer from the door; each a mockup color by their id: `liveColor`).
  - **Leaving asks:** with your request in, the stairs down, back and the town's leaving (the side menu, the back gesture) ask **"Cancel
    your game request?"** (Stay / Leave and cancel; `LeaveTown.tsx`, `requestWaiting`). A disconnect (no ask for `silentSec`), the AFK
    drop (the town's own away rule, `watchAway`, which runs in rooms too) and a solo boss battle begun
    elsewhere (one request at a time: `/api/boss/solo/start` → the hub's `hiddenDrop`, after the answer) end your place too. The other
    ways into a game (PLAY, a party's START, Squads, 1v1) don't: a known gap, two tabs only.
  - **Too late to leave:** once the fourth has joined, the four are set. A Cancel or "Leave and cancel" racing the start keeps your seat,
    and its answer hands you into the fight with the others (in the room, the summoning; out of the town, straight in). The hub's answers
    wait while the fight is being made, and a device swept out meanwhile is told its fight when it asks to come back in. Only a closed tab
    leaves its seat empty: the others start at `joinWaitSec`.
  - **The cap:** not four by `capSec` (shown nowhere): everyone waiting gets "Sorry, not enough players." with OK, and stays in the room.
  - **At four:** the hub makes the fight (a party battle's lobby: `hiddenRoomSettings`, `PartyLobby.room`, each person's own pass into
    their seat) and posts the town's line, "Ann, Bo, Cy and Di are fighting the Hidden Boss." (the challenge lines' blue; none when one
    of the four had a "challenged" line in the last `TOWN_CHAT.challengeGapMs`, 5 minutes: the review of #1231, S-4). Each of the four
    reads their start on their next ask: the room's music stops, everyone freezes where they stand (you too: the scene's pawn), and the
    scene's summoning plays (`HIDDEN_ROOM_FEEL.summon`, about 7 s, to black); a black cover holds while his fight opens (the app's
    `hiddenFight` → `joinLobby`, `NetMatch.hiddenRoom`). Its result's "Back to town" brings you to his door.
  - **Eric's test kit (admins only, server-checked):** "Fill with 3 bots" on his card: three bots stand at the board's places, count
    toward the four, join a request one by one (one on each of the admin's looks `botJoinMs` or more after the last, so the admin's answers carry
    every count; Nov 25), go through the summoning and play as the fight's bot
    members; they leave with the admin. A player's "fill" is refused ("Admins only."). The fight's 🏆: see bosses.md, "Win this form".
  - **The fight plays through** (Nov 13): the child first (beaten, a new match against the man), his adult form beaten, his phase change
    and the four boards online, to the result (bosses.md, "His child form", "Phase 2 online").
- Tests: `test/recluse-building.test.ts`; server `test/hidden-room.test.ts` (the room count, the lock, the cap, leaving and disconnects,
  one request at a time, the bots' admin gate, the fight of four, the online 🏆's admin gate; a ban at the door, a cancel, a leave or a
  swept device racing the start, the hub's wait, a rest; the room's own idle clock, and a full room not keeping a challenger waiting:
  the count per account against a script that walks out and back or taps Challenge and Cancel, a knock at the door that lapses, and
  the door's two lines); e2e `hidden-boss-room.spec.ts` (an admin up,
  the count at 0 of 4, Challenge 1 of 4, leaving asks, 3 bots join to 4 of 4, the summoning, the fight, the 🏆; a 5th told a team is in the room; someone put out for standing by, with the note that says why and when); `town-street.spec.ts` ("the
  Hidden Boss's walk-up": the door, up two flights, his card,
  back down; `STILLS=<dir>` writes the stills).

## The Battle Tower (Nov 19; everyone's town)

- **Front** (`houses/tower.ts`, 144 x 592): Colosseum Row 45-48, its sign "BATTLE TOWER"; nobody out front (`hasFigure`); box: slate glass sides, no roof. Card: Go in.
- **Lobby** (`shops/tower-art.ts`, `tower-scene.ts` its side walls and your best on the "BEST FLOORS" board, `RoomFx.signBody`): the clerk (`towerclerk`, `tall: 57`, tag and card "Clerk"), his card `town/TowerDesk.tsx` (ShopRoom `talkCard`), shown only standing on the three squares under his counter (`talkAt`, row 4; Nov 21, Eric: "only ... right in front of the clerk, or ... on the penguin guy"), as every Shopkeeper's (theirs under their own columns: "Talk squares", above): a tap on him or the counter walks you there. **Tap only** (Dec 9, `ShopDef.tapOnly`, the lobby alone): his card and the seal's open only from a tap on him or his counter (ShopRoom `asked`), never as you walk up; the chat's "Go to the tower" and a reload land you by him with his card closed. **The staff walls** (Dec 9): two short walls from the counters' inner ends back to the back wall (column lines 3.5 and 5.5, rows 0 to 3; `SHOP_TOWER_STAFF_WALL_GRID`, drawn by `side-walls.ts` `innerWall`, one figure a row, and an 8 px gold-edged post at each front end), each with a closed staff door; the squares behind the counters are solid blanks. The elevator, a door up (`top`); its picture tapped from anywhere opens its card, Go up runs you to it ("A door tapped from anywhere", above).
- **Floor room** (PR 11b: `shops/tower-floor-art.ts`, `tower-floor.ts` the flow, `tower-floor-scene.ts`; `loadTowerFloor(n)`): N on its walls; its walk-in held (`RoomFx.hold`, `ShopCtl.walkTo`), the elevator open (`RoomFx.swap`); back from a match on your mark (ShopRoom `at`); the way down to the lobby. **The table is solid** (Nov 21: its four squares, the art's
  `round`, `SHOP_TOWER_FLOOR_TABLE_SQUARES`): a tap beyond it walks you round; a held arrow key that would step onto it walks you round its
  nearer side and on (`room.ts stepRound`). **The floor arrow** (Nov 21): after a floor, a blinking gold slab arrow on the floor right in
  front of the next door, pointing at it: the elevator (won, or a life spent), the way down (the run over); drawn by the scene under every
  figure (`tower-floor.ts floorArrow`, `arrowBlink`, its sizes in `TOWER_FLOOR_FEEL`; reduced motion: held full). battle-tower.md.
  [2026-11-21-tower-room-arrow.md](../decisions/2026-11-21-tower-room-arrow.md).
- e2e `town-street.spec.ts` ("the Battle Tower"), `battle-tower.spec.ts`. [2026-11-19-tower-building.md](../decisions/2026-11-19-tower-building.md), [2026-11-19-tower-flow.md](../decisions/2026-11-19-tower-flow.md)

## The shop (Dec 2; everyone's town)

- **Front** (`shop-front.ts`, 95 x 157): an emerald storefront with a gold "SHOP" sign on a false front, two lit display windows (crates, a
  boss crate, a pawn in a top hat, coins) and open double doors with an "OPEN" card. It stands on Colosseum Row's north side, the second
  front west of Boingo's Funhouse. It is that row's look-alike drawn as the shop (`rows.ts` `RowSide.shop`, `LookSpec.store`), at the
  look-alike's own width and depth, so no other front moves. Its lights are its sign's letters, the shop's back wall, its doorway and two
  brass lamps. The street lamp that stood before it (1, 39) is gone (Eric, Dec 2).
- **The place** (`world.ts` `SHOP_PLACE`, `onShop`): no boss, no figure, no floating name and no chip. A tap on its front, side or roof
  (`render.ts` pick, `{ kind: "shop" }`), its lot or the sidewalk before it walks you to its door square (0, 39) and opens its card
  ("Shop", Go in); an arrow held into its lot opens it too. **Go in** walks you to the door if you aren't there and opens Shop & crates over
  the town (`pages.shop`, the same as the bar's button). The test plan's copy of it is a plain front.
- Test hooks: `__townAt("shop")`. e2e `town-street.spec.ts` ("the shop on Colosseum Row"). [2026-12-02-town-shop.md](../decisions/2026-12-02-town-shop.md)

## Chandy's Swamp (Nov 16; an admin's town only, as Chandy is admins first)

- **Front** (`houses/chandy.ts`, 144 × 170): cypresses as tall as the row houses, a pond between going back to a far bank half way up
  (paler far off, ripples closer together), a wood behind whose canopy closes the lot off, its boardwalk the door; Meadow Street 26-29.
  Its box: `foliage` walls (leaf clumps, a ragged top, no ink edges), `water` inside (town-kit.ts). It's open (`street.ts
  OPEN_HOMES`): South Street's row behind leaves its stretch open, as no front may stand inside its box (Nov 16, round 3).
- **Room** (`shops/chandy-art.ts`): roof `sky` (the town's sky as it loads, `LIT_ROOMS`), water floor, the battle spot hidden as `ring-` water tiles; `RoomArt.wade` hides feet under the surface with a ripple and spray (one canvas, no loop), on foot and on every ride alike: one fixed depth cuts a ride's foot too (Eric, Nov 16; `__shopRide().wading`). The frog keeps the stand (`swampkeeper`).
- **Rise** (`shops/intros/chandy.ts`): the post, then the platform (`Prop.wet`, `flat`) lifting you both through the timeline's `lift` (no wading once lifted), the crates, his point and fire, his `rise` storm (water from the foot). His rules are in (docs/decisions/2026-11-16-chandy-rules.md): Challenge alone plays the rise into his battle. e2e `chandy-home.spec.ts`; unit `shop-chandy.test.ts`.

## Birdie's Station (Nov 23; an admin's town only, as Birdie is admins first; [decision](../decisions/2026-11-23-birdie-home.md))

- **Front** (`houses/birdie.ts`, the art as drawn, 144 × 250): a little train station, a big nest on its roof; Meadow Street 16-19 (the lamp at 20 moved to 21). Birdie roams out front (`BIRDIE_TOWN`); a tap plays his `hello`.
- **Lobby** (`shops/birdie-art.ts`; round 4 since Nov 23, [decision](../decisions/2026-11-23-birdie-lobby-4.md)): the art's one 12 × 12 picture (`birdie-lobby-art.ts`, round 4 as drawn) cut into the room's pieces at their feet, drawn back pixel for pixel but where the room moved things (`shop-birdie.test.ts`). Floor tiles: the art's floor and the crossing's tracks (row 7, cols 2-9, under the table). The bar's raised top is cut into its two arms (`counter-arm-w`, `counter-arm-e`: one piece each, 1 × 3, rows 1-3) and the front run (`counter`). An arm is a counter (`RoomArt.counters`, `SHOP_BIRDIE_COUNTERS`; ShopRoom `drawCounter`): its bottom card stands at its south row like any piece, and the rows above recede north a square every 37, in 4-row slices each standing at its own depth, so it reads as one counter with one straight top edge at the run's height and one side face, from every camera. A side the camera sees past gets each slice's edge columns down a card's height as its face. Its slices are drawn once into a canvas of its own the second frame the view rests, then drawn from it while the view stays (as the room's back is). It is sorted with its north row's pieces, so the stools against it and the feeders on it draw over it, as the art drew them (fix round, Nov 23: cut a piece a row, the arms showed as three stepped slabs). The bartender pigeon (`birdiebartender`) behind the run, his scoop dipping in the vat beside him (moved up beside him so its heap shows) and pouring into the run's feeder (moved under the pour). The split-flap board is written by the game (`shops/flap-board.ts`, `RoomArt.flaps`, `SHOP_FEEL.flaps`): this town's buildings, never the walk-up; a row flips every 7 s, the page every 30 s, only the moving flaps drawn (`__shopFlaps()`).
- **The table** (`match-table`, `SHOP_BIRDIE_TABLE`): the town's table's geometry (park.ts PARK_TABLE), its leg in his wood, the art's two bar stools either side; its top the renderer's flat slab and board, no pieces, in the art's table colors (`SHOP_BIRDIE_TABLE_PALETTE`, `RoomArt.tableTop`), so it lies flat like every boss's table.
- **The crossing gates** (`gate-w` at (4, 6), `gate-e` at (9, 8): the art's, the east one a square east, clear of your mark; their arms 130 px since Nov 26, up toward the ceiling, lowered across the battle spot, [decision](../decisions/2026-11-26-birdie-room-birds.md)): idle arm up, lights dark; in his challenge, from you both on your marks, `lower` (4 beats of 160 ms) then `down` (lights in turn, 500 ms) until the battle takes the screen (`RoomArt.plays`, the room's own piece frames; `__shopIntro().plays`).
- **The birds at the bar** (Nov 26, `shops/birdie-birds.ts`, the room's scene (`RoomFx`, named by its `ShopDef.scene`); settings `SHOP_FEEL.birds`; [decision](../decisions/2026-11-26-birdie-room-birds.md)): 50 doves and sparrows (the art's five stool birds left out), all from one sheet baked as the room loads (`birdSheet`, 162 × 126: 9 poses × 4 colors × both facings, 3 seed-pile sizes) and drawn in one pass as one figure (z 5.5: after the front stools, before the gates and you). Each bird's fixed loop is made once from the seed (`makeFlock`; `poseAt` is pure): sit and peck in bouts, a little hop and back, a stool bird hops up onto the bar, up into the ceiling to its side of the room and away, back in. The bartender's idle (5.1 s) is the scoop: each pour fills the next of the run's four seed piles (`pileSize`), eaten down in `pileEatMs`; a run bird pecks while its pile has seed. You within `nearSquares` (2.2) of the bar, read every `checkMs`: every bird flies off (`Flock`); none back until `scatterAwayMs` (25 s) after you've gone, then over `returnSpreadMs`. Hook `__birdieBirds()`. Unit `shop-birdie.test.ts`; e2e `birdie-home.spec.ts` (on show, all fled at the bar, the room's frames uploading and painting nothing).
- **Challenge** (`shops/intros/birdie.ts`): the table and its stools (`ring-` floor) are the battle spot, the table and its flat top there from the walk in (the `top` prop: `paintTable` without pieces); his hello with his line, the pieces' pop, the default wipe (his toot). e2e `birdie-home.spec.ts`.
- **His crate** (Nov 23, [decision](../decisions/2026-11-23-birdie-ride-crate.md)): the bartender's Talk opens Birdie's Boss Crate, his Train first, as every Shopkeeper's. Since Nov 23 the crate stands on the bar's run before his talk squares, the room's own (`SHOP_BIRDIE_CRATE`, `SHOP_BIRDIE_CRATE_AT` in `birdie-art.ts`; ShopRoom's `crateAt` as Babur's on his counter; [decision](../decisions/2026-11-23-birdie-crate-bar.md)): the houses kit's crate in his navy, burgundy and gold, a gold diamond on its front, his feather on the lid, the same slow glint; the card and its pop-up show it, in the same 90 × 81 box. Unit `shop-birdie.test.ts`; e2e `shop.spec.ts`.

## Challenging a boss (Nov 2: Pokémon-gym style)

Eric, Nov 2: challenge a boss in the town and it walks into its home with you; you each walk to your start mark on its battle
circle; it says its line; its own animation brings the board in; its own transition covers the screen while the battle loads; after
the battle, "Back to town" puts you where you stood. Round 2 (Nov 2, after the intro GIF): "For Alfil he shattered the pyramid, that's
fine for him, but for other bosses they should just be swinging for a few seconds… I also prefer the normal look is boss on left, you
on right, not vertical… just be sure the table and chairs and pieces all are logically placed." Decisions:
[2026-11-02-boss-challenge.md](../decisions/2026-11-02-boss-challenge.md), [2026-11-02-boss-challenge-r2.md](../decisions/2026-11-02-boss-challenge-r2.md),
the pacing and standing clear of the stools (Eric, Nov 2, after Big Boy's live: "it all happens so quick"; "make sure they're not
standing where the chair blocks are"): [2026-11-02-challenge-pacing.md](../decisions/2026-11-02-challenge-pacing.md).
- **Intros as data (Nov 7, the audit's §5):** Alfil's, Big Boy's, Timber's and Smudgy's intros are a timeline of beats in their own file
  (`shops/intros/<boss>.ts`), played by one player (`shops/timeline.ts`) and drawn by ShopRoom's `drawCast`; the others are still their own
  state machines in challenge.ts. Each moved intro's beat log matches main's (`test/intro-timeline.test.ts`). How to write one:
  bosses.md, "Adding a boss". Decision: [2026-11-07-intros-as-data.md](../decisions/2026-11-07-intros-as-data.md).

- **Wrangler's challenge (Nov 4, his own; Eric's design, intro-pig-nov4.md):** you both walk on straight to where you stand (`seated`,
  the usual clear places: at the art's 7.2 his rope coil hung in front of his bucket), and nobody moves after. His line (a placeholder
  until Eric's Gemini lines) "Saddle up, partner. The board's comin' to us." in the big bubble; he spins the lasso, throws it (the loop
  leaves his fist on the throw's release frame and flies to the board on its hay bale), it cinches; he yanks, and from that moment the
  room's board stand is his bale (`INTRO_PIG_TABLE`, its slab and the real board on it, `paintTable`, raised by its slide's lift),
  dragged along a curve behind him to the table's place, where it lands; the loop is flicked free and reeled in; the cross throw sends
  two ropes off screen each way; on the double yank's first heave the black bucket (his, from our left) and the white one (yours, from
  our right) tumble in from just off the screen's edges (kept inside the walls) and land upside down as the stools; the ropes reel in;
  his brag; his God King attack swung in place (his lasso's lash crosses over his bucket: the one exception to the stool clearance
  check, for Eric); his wipe (`INTRO_PIG_STORM` and `_FRONT`: a dusty sunset, tumbleweeds, spurs, toy cap guns with BANG! flags), its
  own frame cues (the spurs' jingle, a cap's pop) played as it sweeps in. His moves are drawn as the art drew them (not mirrored);
  he faces you mirrored only walking in and in his attack. Every beat is `CHALLENGE_FEEL.rope` or the art's frames (`ropeAt`,
  `ropeTimes`, `ropeCues`); about 12.3 s from the marks to the wipe. The ropes' lines are the code's (`INTRO_PIG_ROPE_INK`), drawn over
  the room. Four new sounds (`pigSlide`, `pigClatter`, `pigJingle`, `pigPop`), every cue his own.
- **Grex's challenge (Nov 4, his own; Eric's design, intro-grex-nov4.md):** you both walk on to the marks (his red plate west, your
  lift's plate east) and stand there throughout: he stands (no stool), there's no hop back. His call, one of four at random (`lines`,
  `lineOf`; placeholders until Eric's Gemini lines): "Boys! We got a challenger!", "Take five, everybody. We're playing chess.", "Who
  wants a fifteen-minute break?", "Forks down, boys. Somebody wants a game." in the big bubble. He hollers (his `call`); in it the crew
  stop work: the machines park where they are and their guys step off toward the camera, the dozer wakes with a snort; he waves them over
  (`waveOver`, twice); they walk round the table's north side (each by its waypoints, `CHALLENGE_FEEL.crew.via`, after the art's
  setoff delays, at 3.2 squares a second or as much faster as he must to be there as your lift locks) to their spots in a loose ring
  behind the table (`INTRO_GREX_CREW_SPOTS`), all on screen, watching (the dealer his idle). The board on its crates is there from the
  walk in (the intro's `INTRO_GREX_TABLE` drawn where the room's stood, the same picture, its slab and the real board on it 59 px up,
  riding its sway). The floor tile at your mark rises on its piston (`INTRO_GREX_LIFT`) and lifts you 32 px, level with the board; the
  crates creak as it locks; his brag; his God King attack swung in place; his wipe (`INTRO_GREX_STORM` and `_FRONT`: fireworks, sparkler
  trails, a wall of sparkler fizz), its own frame cues (a rocket's whistle, a little pop, a soft bang) as it sweeps in. After the match
  the crew are on their loops again (no walk back). Every beat is `CHALLENGE_FEEL.crew` or the art's frames (`crewAt`, `crewTimes`,
  `crewCues`); about 13 s from the marks to the wipe. Ten new sounds (`grexShout`, `grexStep`, `grexSnort`, `grexHiss`, `grexClunk`,
  `grexCreak`, `grexCreakSoft`, `grexRocket`, `grexPopSoft`, `grexBang`), every cue his own.
- **Ginger's challenge (Nov 5, his own; Eric's design, intro-ginger-nov5.md):** his own camera, centred on the table (`BossIntro.cam`,
  `introCam`; every other boss's is `CHALLENGE_FEEL.cam` as before), so both staircases show on a phone. You both walk on to the marks
  (his peppermint west, your snowflake east) and stand there: no stools. His line (a placeholder until Eric's Gemini lines): "Cold enough
  for you?". He charges his staff and blasts the air over the battle spot; the icicle forms in the burst, falls point first and stabs the
  floor (a crack that stays, a puff of snow): its round flat top is the table, 27 px up (a park table's). The stockroom door opens and two
  elves bring the board out ("Coming, boss!" over them), run round behind you both and toss it up onto the table; he casts and the pieces
  appear as the small white light on the board fades; his brag; his God King attack; his blizzard of snowflakes and colored candy canes
  (`INTRO_GINGER_STORM` and `_FRONT`). The table and the board are in place long before the cover, and the carriers at their watch spots
  before his brag. The room's own elves keep working. Every beat is `CHALLENGE_FEEL.ice` or the art's frames (`iceTimes`, `iceAt`,
  `iceCues`); about 13.2 s from the marks to the wipe. Twelve new sounds (`gingerCharge`, `gingerBlast`, `gingerBurst`, `gingerWhoosh`,
  `gingerStab`, `gingerStep`, `gingerHeave`, `gingerClack`, `gingerCast`, `gingerSparkle`, `gingerThump`, `gingerGust`), every cue his own.
- **Smudgy's challenge (Nov 6, his own):** seated (the stools are already there): you both walk on to the drop cloth's marks beside the
  covered table; his line "Smudgy, artist. Don't touch the wet parts." (his entrance's first); he whips the cloth off (`smudgy.grabMs`
  after it; the cloth's frames, `INTRO_SMUDGY_CLOTH` in `shops/smudgy-intro-art.ts`: up, sailing west over him, dropped in a heap by his
  stool), the game's board on the table from its second frame; his reveal line "Careful, don't get any paint on the pieces!"
  (`BossIntro.chant`); then **the splatter** (`shops/smudgy-splatter.ts`, `canvas.boss-splatter`): splats in the room's deep paints land
  faster and faster until the screen is covered (1.2 s), held while the battle loads (at least 0.25 s), and a brush stroke sweeps it away
  onto the match (0.5 s); every phase by the clock. No attack. Every beat in `CHALLENGE_FEEL.smudgy`; its data `shops/intros/smudgy.ts`. Four new
  sounds (`smudgyWhoosh`, `smudgyFlop`, `smudgySplat`, `smudgySwipe`).
- **Folio's challenge (Nov 5, its own; the art's timeline, intro-folio-nov5.md):** you both walk on to the clean page's marks (it glides,
  its intro's own frames, `BOSS_FOLIO_INTRO` in `characters/folio-intro.ts`, mirrored to face east; its shadow the art's warm see-through
  brown, not the town figure's near-black, in this room only); its line "Every game is a draft. Shall we write one?"; you both step back
  a pace (`folio.backMs`, eased, no hop: it to 2.3 from the table's middle, `BossIntro.clear`; you to the usual 2.2); the three flat sheets
  (lying on the page from the walk in) fold up, the west stool, the east `stoolGapMs` later, then the table; a paper plane flies in from the
  east along the art's route with the board folded on its back, banks over the table and lets it go; the packet falls flat onto the
  table's top, lies and unfolds (two folds, like a map), and the game's own board comes in over it (`swapMs`); Folio bows and says one of
  five quiet lines (`BossIntro.chant`, `chantOf`); `crumpleAfterMs` after the line has gone, **the crumple**: the screen as it is (the
  room's canvas read at that moment, the page's DOM over it, the header and the chat, taken as the quiet line goes: `shops/snap.ts`
  through an SVG `foreignObject`) is crumpled over black into a ball (`shops/crumple-gl.ts`: a WebGL mesh, 16 × 34 on a phone, the
  art's maths in `shops/crumple.ts`), held while the battle loads under it (the battle starts once it's a ball), the match screen
  taken the same way and cross-faded in on the ball, opened, its creases lingering over the live match (the cover multiplied over the
  page) and gone. No WebGL (or a failure, or the match's picture over `maxHoldMs` once the match shows): a fade through black. The room
  stops drawing under the cover. About 11.1 s from the marks to the crumple, 13.4 s to the match. Every beat in `CHALLENGE_FEEL.folio`;
  `folioTimes`, `folioAt`, `folioCues`. Five new sounds (`folioSet`, `folioGlide`, `folioLand`, `folioBall`, `folioOpen`); the folds,
  the unfolds and the bow its own fold, unfold and rustle. The crumple's state on its canvas (`canvas.boss-crumple`: `data-mode`,
  `data-phase`, `data-phases`, `data-dom`, `data-match`) and its frames in `__crumpleFrames` (test switches on).
- **Dash's challenge (Nov 5, round 3, his own; Eric's design, intro-blitz-nov3.md; an admin's town only while he's in the game for
  admins first):** you both walk on straight to where you stand through it all (`seated`): he at his own place (`BossIntro.clear`
  2.08: the art's `BLITZ_INTRO_DROP_AT`, 72 of his pixels west of the table's foot, so every toss is drawn at the table), you at the
  usual clear place. His line, "Yo yo yo! Dash in the building, fam!" (`CHALLENGE_FEEL.blitz.lineMs`, a short one). Then four dashes
  (`BLITZ_DASHES`, each a beat): he bolts off to our left in a trail of dust (`INTRO_BLITZ_DUST` at his spot, from the bolt's whoosh),
  is out of sight `awayMs`, races back, skids onto his spot and tosses: the shoe-box table lands (`INTRO_BLITZ_TABLE`, its own teal lid
  on top), the board falls onto it (Big Boy's `boardDropMs` from `dropFrom`), the pieces appear with a pop (`INTRO_BLITZ_POP`, the
  pieces from its own frame), both shoe-box stools land a square each side (`INTRO_BLITZ_STOOL`). His brag (he dusts off his jacket
  and finger-guns you); no God King attack was drawn for him, so he stands through its beat; his clock rush (`INTRO_BLITZ_STORM` and
  `_FRONT`, played as Alfil's sandstorm). Everything stands before any cover and nobody steps after the stools land. Every beat is
  `CHALLENGE_FEEL.blitz` or the art's frames (`blitzTimes`, `blitzAt`, `blitzCues`); about 10 s from his line to the cover. His moves
  `characters/dash-intro.ts` (his rig exported from `boss-blitz.ts`, his town frames as before), his props `shops/blitz-intro-art.ts`
  (one lazy chunk). Two new sounds (`dashThud`, `dashBrush`); the rest his own (`dashWhoosh`, `dashSqueak`, `dashZip`, `dashDing`,
  `dashTick`, `dashWhirr`) and the app's `pop`. Decision: [2026-11-05-dash-intro.md](../decisions/2026-11-05-dash-intro.md).
- **Hollow's challenge (Nov 3):** his own intro since Nov 3, round 2 (below: "Hollow's own"); his line "Did you leave a light on?"; the
  rings in the ice (`SHOP_HOLLOW_MARKS`) give the table's place; his seat his own (`BossIntro.clear` 2.92, `marksFeel`'s `own`): his
  lash lies 1.6 squares out in front of his feet, so at the usual 2.6 it reached his stool. The pond is smaller than the other circles
  (an oval about 6 × 4 squares): there his foot is at the ice's west edge. Decision: [2026-11-03-hollow-intro.md](../decisions/2026-11-03-hollow-intro.md).
- **The intro's bubble (Nov 4, every boss's line and Hollow's channel lines):** sized for the boss as drawn (`CHALLENGE_FEEL.bubble`:
  its font 0.11 of his drawn frame's height, 11 to 32 px; `bubbleSize`) and its tail just over the top of his drawing (`drawnTop`, the
  loaded intro's `boss.head`), not over his frame's head room. Eric: it was a name tag's size, far above his head. A phone's stays about
  as before (11 to 13 px), just over his head; it stays in the view. Decision: [2026-11-04-battle-desktop-fixes.md](../decisions/2026-11-04-battle-desktop-fixes.md).
- **Which bosses.** Those in `BOSS_INTROS` (`town/shops/challenge.ts`): every boss whose home has an inside (`SHOPS`): Alfil (his own
  intro, `custom: true`), Big Boy (his own, Nov 2), Timber (his own, Nov 3; in an admin's town only while he's in the game for admins
  first), Hollow (his own, Nov 3, everyone's), Wrangler (his own, Nov 4, everyone's: below), Grex (his own, Nov 4, everyone's: below), Ginger (his own, Nov 5, everyone's: above), Folio (its own, Nov 5, everyone's: above; its transition the crumple), Dash (his own, Nov 5, in an admin's town only: above; no God
  King attack was drawn for him, so he stands in his idle through the swing's beat, turned to you by his intro's `facesLeft`), Babur
  and Puddles (the default intro). Every
  other boss's card works as before (its confirm, Leave, the Boss
  raid screen). Per player: it all happens on your own screen; the boss stays at its home for everyone else.
- **The battle's start under the transition (measured Dec 9, [decision](../decisions/2026-12-09-challenge-loading.md)):** the cover holds
  for the town closing, Stockfish starting (ended while the town is open) and the match's first drawing: about 0.5 s, 1.2 s on a phone
  slowed 4x. Nothing of the battle loads before the cover: each way tried cost frames or more black than it saved. A start still going
  `CHALLENGE_FEEL.lateCardMs` (1.5 s) into the cover shows "Loading the battle…" on a small card over it (`town/late-card.ts`,
  `.challenge-late`; `?lateStart=MS` holds the start back for its check). Measure: `scripts/challenge-load.mjs`.
- **The layout** (`layout`, per boss): **"across"** (the default, all five today): the boss on the table's west (the screen's
  left), you on its east, side by side on the circle's middle row, each `standOff.across` (1.5) squares out, facing each other;
  **"facing"**: the boss north, you south (`standOff.facing`, 2.5: the circles' old marks). `marksOf(layout, how)` finds the circle's
  middle from its floor (`circle-*`, `ring-*`, `emblem-*`), moved `clearOff` south when a piece stands there (Babur's pedestal).
  Alfil's and Puddles' drawn start marks sit west and east of the emblem, the middle line north to south (a unit test keeps the marks
  where the layout puts you). Big Boy's are on the zoo rug in his circle's middle, and his art exports them (`SHOP_BIGBOY_MARKS`,
  `RoomArt.marks`): `marksOf(layout, how, drawn)` stands you on them across, the table halfway between (the same squares).
- **The table:** the town's park table (`PARK_TABLE`, three squares across: a stool, the leg, a stool), in the boss's colors when its
  art has a table (Alfil's), else the park's stone. A stool at each player's side, `stoolOff` (1) from the middle, nothing on the empty
  sides: across, the picture as drawn; facing, its middle square alone and a stool north and south. The board (`paintTable`) is
  turned to the layout (`boardSquare`): white's ranks nearest you, black's nearest the boss, the a-file on your left; across, the
  knights face the other side. You and the boss walk to and talk on your marks, just past your stools; as the stools come in (the
  default's pop, Big Boy's stools dropping, Alfil's table showing through the crumble: `hopStart`, or `hopBack` in its data) you each take a little hop back
  (`hopMs`, `hopUp`) to `clear` (you 2.2, the boss 2.6 squares from the table's middle: `Marks.youClear` / `bossClear`), so no part
  of either near the floor stands in front of a stool (a unit test measures every boss's drawing, its attack's feet and the pawn).
- **The flow** (`nextFlow`, pure): the boss's card's **"Challenge alone"**, its confirm **"Challenge Babur?"** / "You'll fight Babur in
  Boss Battle, then come back here." / **Fight** / Stay. Fight keeps where you stand (`standOf`), and you and the boss walk to its
  door (both at `doorStepMs`, the town's walking pace, not your run) and in (the shop's zoom and fade; the room and the intro load only now: `shops/intro.ts`, and Alfil's
  art, `shops/alfil-intro-art.ts`, Big Boy's, `shops/bigboy-intro-art.ts`, Timber's, `shops/timber-intro-art.ts` with his moves, or Hollow's, `shops/hollow-intro-art.ts` with his, `characters/hollow-intro.ts`;
  `characters/timber-intro.ts`). Inside (the room in challenge mode: no cards, no walking by tap, its own framing per layout,
  `CHALLENGE_FEEL.cam`, at zoom 1 since Nov 3: the further-out camera, everything in view), you both stand just inside a beat (`insideMs`, from the room's first frame), then walk up to your marks, side
  by side at `walkStepMs` (a slow walk), settle onto their middles and turn to face each other. Every beat is one number in
  `CHALLENGE_FEEL`, laid out by `introBeats` (an intro as data: its file's beats): facing each other `faceMs`; the line alone in a speech bubble over its head for `lineMs`
  (2.5 s; not the chat log; `BOSS_INTROS[id].line`, placeholders until Gemini's lines); a pause (`afterLineMs`); then:
  - **Alfil's own:** the pyramid rising, holding `holdMs` (its idle), cracking, crumbling, the table and its board (`shops/intros/alfil.ts`), his
    cues' sounds; then the sandstorm (`startStorm`).
  - **Big Boy's own** (Nov 2, toy blocks: `shops/intros/bigboy.ts`): six alphabet blocks drop in and stack 3-2-1 (B-I-G, B-O, Y:
    `build`, a wooden clack as each lands, a bonk for the top one); a gap (`gapMs`); the board drops onto the top block
    (`boardDropMs` from `dropFrom` squares up, his toss) and plops on (`plop`: dust and stars, a poof); a gap; the two stool blocks drop
    in at your sides (`chairs`, a clack each: a dark gray B on his side, black's, a bone W on yours, white's). The blocks are his table
    and stools (their own picture, no park table); the board is lifted until its slab's front rests on the top block (`slabFrontY`),
    so the slab doesn't hide the upper blocks. Then his lollipop swirl (`INTRO_BIGBOY_SWIRL` and its front), played as Alfil's
    sandstorm (`startStorm`), his swish.
  - **Timber's own** (Nov 3, a log: `shops/intros/timber.ts`; Eric: "When he walks in, to the left there's a giant thick wooden
    log. He picks it up and walks it over… sets it in the middle where the chessboard goes. Then he starts gnawing at it… a big storm of
    wood shavings and sawdust comes up like a fog… you see he's chewed it into a board… The seats are little wooden stumps"). His own
    beats replace the line, pause and table beats (his data's, every number in `CHALLENGE_FEEL.log` or the art's frames; about 12 s
    from the marks to the sweep): the giant log lies on the floor `log.at` (3.3) squares west of the table's middle from the walk in;
    his line shows `log.lineLeadMs` alone, then he walks west to the log (his own moves, `BOSS_BEAVER_INTRO`, drawn at his town size,
    mirrored to walk west; `log.walkMs` a square) while the bubble stays its `lineMs` over his head; he heaves it up (the lying log hidden
    from the heave's first frame: it's in his paws), carries it east (`log.carryMs` a square) to where he works, his art's `reach` (about
    1.16 squares) west of the table's middle, sets it down (the log on its own, standing on the table's place behind him, from the
    set-down's last frame), gnaws it (the log's own gnawing; his gnaw looping, its sounds his teeth's); the shavings' fog boils up over
    the table's place and both of you (`rise`, at the room's size, its foot the table's), holds `log.holdMs` (the log gone, his table and
    its board swapped in under it) and settles (its last frame, a ring of shavings, kept till the sweep); the stumps pop up at the stools'
    places (`stoolOff`, 37 room pixels a side; you hop back clear as for the others); he dusts off his paws (`done`) and walks west to
    his place, `log.clear` (2.7: his stump's roots spread wider than a stool, so he stands a tenth further out than `clear.boss`;
    `marksFeel`); his attack. His table: `INTRO_TIMBER_TABLE` (the park table's geometry, a gnawed log pedestal, no stools in its
    picture) in `INTRO_TIMBER_TABLE_PALETTE` (maple and walnut squares), the real board on it (`paintTable`). His cues each a sound of
    his own (`characters/timber-sounds.ts`: hup, thump, gnaw, chomp, clatter, saw, slide, knock, pat, chitter). Then his sawdust sweep
    (`INTRO_TIMBER_STORM` and its front), played as Alfil's sandstorm, his swoosh. Nothing new for anyone else in the town: you both
    go inside, as with every boss.
  - **Hollow's own** (Nov 3, the dark: `DarkAnims`, `isDark`, `darkAt`; Eric's design and his five changes, the decision above). You
    both walk on straight to your seats (`seated`, `seatedMarks`: his clear place, yours the usual) and stay there: no hop back. His
    line (`dark.lineMs`, 1.8 s); a pause; the park table pops in as the default's, still lit, and stands `tableHoldMs`; he charges (his
    own moves, `BOSS_HOLLOW_INTRO`: `charge`, `dark.chargeMs`) with a channel line over his head (one of `chant`'s four at random,
    `chantOf`, for `chantMs`), swells, and drinks the light (`drink`: `dark.drain`'s beats as drawn, each times `dark.pace`, 0.85, about
    5.7 s): the five lanterns go out one by one far to near (`dark.lanterns`; each lantern's own frames, `gutter<k>` from its sway frame,
    its light and pool going with it), the string's 57 bulbs go dark west to east (`INTRO_HOLLOW_BULB_RUN`; the backdrop's candle with its
    first), the tree from the bottom up to its star, his own strand a third at a time (`bulbs2` to `bulbs0`), your pawn's light (it greys
    a touch), each light's motes flying into the ball; your tag fades as it starts. The room darkens with each light gone (the art's
    `INTRO_HOLLOW_DARK`: its tone over the room, the lights still lit drawn over it, glows then their lit pixels, then the motes); `full`;
    the blackout and the black (0.9 s: his eyes alone, dim violet slits); the dim light (`INTRO_HOLLOW_DIMPOOL`, steady) round him, the
    table and you while he settles; the pool closes in on the board (the iris, `irisMs`). No attack. Then his transition, the dark
    (`startDark`: `canvas.boss-dark`, black from its first frame, held while the battle loads, faded off it over `dark.outMs`). Every
    beat a number in `CHALLENGE_FEEL.dark` or the art's frames; about 15 s from the marks to the board. His cues each a sound of his own
    (`characters/hollow-sounds.ts`; the table's the app's pop). Only the room changes: the cave's own art and frames are never touched,
    so it is lit as ever the next time you go in. Nothing new for anyone else in the town.
  - **The default** (`custom: false`): the table pops in (`pop`: grows from its foot past its size and back over `popMs`, a dust puff
    over `puffMs`, the app's soft "pop"); then the flash and the wipe (`startWipe`: `flashes` white flashes over `flashMs`, black bands
    wiping in from alternate sides over `wipeMs`, the boss's own whoosh; held black while the battle loads; faded off over `wipeOutMs`).
  Every intro (but Timber's, who walks away from his, and Hollow's, the dark) then holds the table on its own `tableHoldMs`, and the boss swings its God King attack in place where it stands (its
  kit's `kingAttack` and sounds: its lashes only, looping, no drop-in or leap: `attackStart`, `attackTime(…, inPlace)`) for
  `swingMs` (2 s) until its transition has covered the screen (`coverMs`), and on until the battle shows.
  Each transition is a canvas over the whole page, outside the town (it stays as the town closes); the battle starts under it (the
  app's `challengeFromTown`: Boss alone, as START). The back button calls it off until the transition starts. A tap doesn't skip.
  About 12 s from Fight to the screen covered for Big Boy and Alfil, 9 for the default (it was about 6; the room's loading adds to it); about 16.5 for Timber (his own intro about 12.7 s from the marks to covered, Eric's "about 12 s"); about 15 s from the marks to the board for Hollow (Eric: "his startup time can be a few seconds longer").
- **After the battle:** the result screen's leaving button reads **"Back to town"**; it (and the gear's Leave: "You'll go back to the
  town square.") opens the town with you on the square you stood on, facing the same way (`createTown`'s `stand`). "Play again" keeps it.
- **"Ann has entered the town."** (Eric, Nov 12: "it's not persistent enough… we have to wait for someone to say something… when you
  join… it should say… has entered the town"): the server's line when a signed-in player's pawn comes into the town (`TownHere.beat`
  says it's fresh: new, past its limit, or from another room; the live hub hands it to that town's chat room, `TownChat.arrive`). Once
  per visit: back within `TOWN_CHAT.enterRejoinMs` (2 minutes) of your last beat (a reload, a trip home or to a game) posts nothing. Back from a
  Battle Tower floor's match never posts one, however long the floor (Eric, Nov 22: the town's beats say `floor: true` until one is answered;
  [2026-11-22-tower-polish.md](../decisions/2026-11-22-tower-polish.md)). A
  busy town doesn't flood: arrivals within `enterBurstMs` (6 s) of an "entered" line wait and go out as one line when it's up ("Ann and
  Bo entered the town.", "Ann, Bo and Cy entered the town.", "Ann, Bo and 3 others entered the town."), so at most one every 6 s.
  Everyone in the town reads them (guests, chat off: they arrive and show when it's on), and a device marked too young reads them
  with everyone's lines since Dec 3 (from Nov 12 it read these alone: `enterOnly`). In the log: `sys: "enter"`, kind `arrival`, the system gray upright (a line only
  you see is the italic one), no name, no menu, not reportable or mutable; a tap on it opens typing. They follow the room's rules (5
  minutes, a newcomer's last 12). A Worker instance's 2 s copy of the room means your own may show a moment after you arrive.
- **The server's lines in the town's chat** (signed-in players; blue, `.tc-server`, no name and no menu): "Ann challenged Alfil!" as the
  battle starts; as it finishes, "Ann beat Alfil in 34 moves!", "Alfil beat Ann in 21 moves.", "Ann drew with Alfil in 40 moves.",
  "Ann surrendered to Alfil after 15 moves." (a resign after `TOWN_CHAT.challengeSurrenderMoves`, 10; before, it's a quit), and
  " + Alfil token" on the end when the battle dropped one. No spam: while one of your challenges is unfinished (a quit: a leave, an
  early resign), your next challenge posts no start line; its finish posts the outcome and closes it (`TownChat.challenge`, server).
  Since Dec 4 (the town audit, M2; [decision](../decisions/2026-12-04-town-audit-server.md)): an account's start lines are at least
  `TOWN_CHAT.challengeGapMs` (5 minutes) apart; a result line needs a battle the server counted (`BOSS_TOKENS.minutes`, 5, by its own
  clock, and a record its replay takes), so a shorter battle posts no result, and it still ends the challenge (the review of #1231,
  S-3: left unfinished, it kept every later start silent for a day); and each line carries the challenger's account
  (`from`), so muting or blocking them hides it, a report can name it, and it leaves with their other lines. It still shows with no
  name and no menu.
- **Test hooks:** the room's canvas `data-intro` (its step); `__shopIntro()` (step, layout, where you and the boss stand and face, the
  line, the table and its stools; Timber's `wood`: his move, the log, the fog, the ring, the stumps; Hollow's `chant`, his channel line
  while it shows, and `dark`: his move, his strand, the lanterns out, the string's bulbs dark, the tree, your tag, the dark's level, the
  blackout, the dim light, the iris); the storm's `canvas.boss-storm`, the wipe's `canvas.boss-wipe` and Hollow's `canvas.boss-dark`
  (`data-phase`); `__townYou()`.
- **Tests:** `packages/app/test/boss-challenge.test.ts` (the flow, the layouts and marks, the stools, the board's turn, the timelines,
  the pacing beat by beat, the hop back, every figure clear of the stools; Hollow's dark: his art, the beats, the drain 15% faster, the
  table before the charge, no figure moving and nothing appearing once the drain starts, the dark and the dim light, his channel line,
  every cue a sound, the cave's lights as ever without an intro), `packages/app/test/shop-hollow.test.ts` (his intro's moves on the
  ice, clear of his stool and the rock), the storm's edge, the wipe, back to where you stood), `packages/server/test/town-chat.test.ts` (the lines and the no-spam rule, and
  through the API), `e2e/boss-challenge.spec.ts` (phone and computer: Alfil, a quit then a finished challenge and the lines; Babur's
  default intro and back; Big Boy's own intro and back; Timber's own as an admin and back; Dash's own as an admin and back (his line, the four dashes in order, each thing only from its
  toss, off four times, nothing missing from the stools on, nobody moving, the clock rush); Hollow's own and back: in to your seats, his line,
  the table while it's lit, his channel line, the lanterns one by one, the string, his strand, the black, the dim light, the iris, the
  dark lifting off the battle, nobody moving and the table there throughout the drain), `e2e/shop.spec.ts` (Alfil's Pyramid's, Big Boy's Crib's and Dash's Kicks' crates), `e2e/town.spec.ts` (a boss without an inside, Folio: the
  Boss raid screen).

## The street town (Nov 5, round 2: admins only; everyone's since Nov 13)

The street town was an admin's town only (`STREET_TOWN`, gone Nov 13) until it became everyone's town on Nov 13. Eric approved its art and plan Nov 5 (`claude/boss-art` 11a4d903).
- **From the plan:** `town/street-plan.json` (the art's `town-plan-nov5.json`, as made) read by `town/street.ts`; `world.ts` builds
  the ground (the streets are the board, their sidewalks paving, the park's walks and lawns, back gardens, lots, the Colosseum), the
  props (trees, benches, lamps, the twelve tables, the fountain, hedges, bushes, beds, sheds, and every everyday building's front),
  the start (22, 11) and the homes on their lots from it. Still 46 × 46 and wrapping.
- **The art:** `town/town-kit.ts`, `buildings.ts`, `home-boxes.ts`, `dressing.ts` (copied in, imports moved). This round draws fronts
  only (`building(...).front`, the homes' own pictures), each on its lot's front line; Seam Avenue's stand in facing the camera.
- **Walking:** the streets, sidewalks and park, round everything standing there. A tap on a home (or its plot) walks you to its door
  square (`Home.door`) and opens its card; an arrow into its lot opens it too. A boss walks its own wander box (`Home.wander`) out
  from its rest square (`Home.rest`) and back, passing a lamp, stopping only there. The bots walk the streets, sidewalks and park
  off every boss's box; a sidekick goes home through its boss's door (`Home.entry`).
- **The camera:** faced north everywhere in round 2 (round 3 turns it on Seam Avenue: below), and opens zoomed in (`streetStartZoomedOut`). Fronts nearer the camera than
  its focus less `streetNearCut` aren't drawn, trees there fade (`streetTreeFade`), and a figure fades before the box's foot or side
  would cut it (Eric, Nov 4).
- Tests: `packages/app/test/town-street.test.ts`, `e2e/town-street.spec.ts`. Decision:
  [2026-11-05-street-town-layout.md](../decisions/2026-11-05-street-town-layout.md). Stills: `docs/street-town/`.
- **Round 3 (Nov 5): boxes and the turning camera.** Every building is a box as the art drew it (`town/boxes.ts`: where each stands,
  the sides a neighbour at least as tall covers (skipped), the roof faces' geometry and light, each frame's plan; `town/box-draw.ts`:
  each roof face painted once (once a camera quarter until Nov 28, phase 3: below, "One roof painting a building"); `render.ts`: a front, each side, the back and the roof sorted by their own depths among everything
  else, the roof's faces far to near). The camera faces north everywhere and east on Seam Avenue outside its four crossings
  (`town/turn.ts` `camAt`, the square you're on), easing over `streetTurnMs`; `camera.ts` turns every world point through the view's
  heading (`setHeading`, `toCam`, `rel`; `forEachSquare` lays the ground from a turned grid). Taps, the arrow keys (`screenStep`: up is
  up the screen) and the drag go through it; the clouds slide, the sun stays; the far Colosseum shows within 45 degrees of north. Seam
  Avenue's fronts face west. A home's floating name sits over its own roof, dropping toward its eave off the buildings behind. Both
  WebGL draws it (Nov 6: no 2D fallback, so its walls take fine strips and its domes every face). Nov 6: the box path goes through the 3D art kit (`town/kit/`: prims, bake, draw; models as data): roofs and walls lit as palette
  ramp steps with a 1-texel ink edge, every pixel a palette color ([2026-11-06-3d-kit.md](../decisions/2026-11-06-3d-kit.md);
  `packages/app/test/town-kit.test.ts`). Numbers in `feel.ts` (`streetTurnMs`, `streetTurnClouds`, `box*`, `nameOverRoof`, `nameDropStep`). Test hooks: `__townCam()`'s
  `heading`, `figures`, `boxes`; `__townHeading(deg | null)` holds the heading (the turn's stills). Tests: `packages/app/test/town-boxes.test.ts`,
  `e2e/town-street.spec.ts` ("the boxes and the turn"; a lost context). Decision:
  [2026-11-05-street-town-boxes.md](../decisions/2026-11-05-street-town-boxes.md). Stills: `docs/street-town-boxes/`.
- **Round 4 (Nov 5): joined rows, the chase camera, the town wrapping east-west only.**
  - **The plan** (`street-plan.json`, from the art's by `scripts/street-plan-north.py`): its `wrap` switch, `{ ew: true, ns: false }`
    (`camera.ts WRAP`, `wrapFX`/`wrapFY`, `colI`/`rowI`: -1 off the world). The Colosseum at the north edge in its plaza; South Street
    (the art's Seam Street) the bottom street, a closing row south of it; Seam Avenue ending at Upper Street. The start is (22, 17).
  - **The rows** (`town/rows.ts`: each side as data; `lookalike.ts`: the look-alike fronts and the skyline's towers; `street.ts`
    `withRows`, `homesOn`):
    - every street's built sides are continuous rows; the homes keep their lots (sliding along a row to fit its end);
    - look-alikes of 1 to 3 squares and slim fillers fill the rest, each butted 1 px under its neighbours;
    - corners turn onto the cross street; flat fronts away from corners; rear walls seen from behind;
    - the tall lots are towers over the rows.
  - **The camera:**
    - the chase camera (`turn.ts chaseTarget`; down steps back without turning, left and right turn you);
    - five zoom steps (`feel.ts streetZoomSteps`; `zoom-steps.ts StreetZoom`): in, the mockup's, out, the overview and, since Nov 13, the old town's zoomed-out camera, the farthest ([decision](../decisions/2026-11-13-town-farthest-zoom.md));
    - the park's step out (`parkZoomOut`).
  - **Drawing only what the rows let you see:** `seen.ts`, at the in and default steps (`streetCull`); each square's view a window of the reach round it (`Seen`, `seenSquare`).
  - **Smaller fixes:** a home's name only with its home; slanted sign lettering snapped.
  - **Test hooks:** `__townCam()`'s `zoom` (the step), `parkBefore`, `horizon`.
  - **Tests:** `packages/app/test/town-rows.test.ts`, `e2e/town-rows.spec.ts`, and round 3's moved to the plan
    (`town-boxes.test.ts`, `town-street.test.ts`, `e2e/town-street.spec.ts`).
  - Decision: [2026-11-05-street-rows.md](../decisions/2026-11-05-street-rows.md). Stills: `docs/street-town-rows/`.
- **Round 5 (Nov 5): one fixed view, a look round, the Colosseum against the back wall.** Round 4's chase camera is gone.
  - **The view:** the camera faces north whatever you press. On a boss home's front strip (`town/strips.ts`: the sidewalk squares
    before its front) it faces that home's front, easing over `streetTurnMs`; every shipped home faces south, so that's north too.
  - **The arrows** are screen directions (through the strip's view on one).
  - **A drag looks round** about your pawn (`turn.ts LookAround`: `streetLookPerWidth`, `streetLookBackMs`): letting go keeps it, and
    your first step eases it back. The arrows stay the normal view's.
  - **The plan** (`scripts/street-plan-north.py`, its round 5 section):
    - a grove beside the Colosseum and along the back two rows, not walked on;
    - a wall with a closed gate either side of it on its front line, and the back wall on the north edge (`town/wall.ts`, lots of kind
      `wall`);
    - the back rows' four skyline towers gone.
  - **The Colosseum's street picture** (`houses/coliseum.ts HOUSE_COLISEUM_STREET`) leaves out its two floating back pawns.
  - **Test hooks:** `__townCam()`'s `headingBase`, `look`, `strip`, and each box's `x` and `y`; `__townYou()`'s `way`;
    `__townAt("tap-square", …)`.
  - **Tests:** `packages/app/test/town-fixed.test.ts`, `e2e/town-fixed.spec.ts`.
  - Decision: [2026-11-05-street-fixed-view.md](../decisions/2026-11-05-street-fixed-view.md). Stills: `docs/street-town-fixed/`.
- **The north edge (Nov 5–6): one back line, Meadow Street, the Colosseum as a solid, the centerpiece of the back wall.**
  - **The plan** (`scripts/street-plan-north.py`, its north edge section): 54 × 54. A back wall on the line y = 43.5 the whole way round,
    meeting the Colosseum's flanks, a gate either side of it (columns 13–16 and 29–32: an open arch with the crown's crest, not walked
    through); nothing walks or stands north of it but the ring and the trees behind the gates (the meadow, ground only). Upper Street is
    gone: its four homes stand on **Meadow Street** (rows 4–6, three wide so South Street keeps its south sidewalk), new south of South
    Street.
  - **The plaza** (rows 40–43, columns 13–32) is open to Colosseum Row; its statues and chess pieces stand on it as figures (props
    `statue`, `piece`), fading out when nearer the camera than you.
  - **Boss homes are never neighbors:** a whole look-alike between any two, none narrower than `rows.ts ROW_MIN_W` (1 square).
  - **The Colosseum** (`houses/coliseum-shape.ts`, `houses/coliseum-ring.ts`): 18 ring boxes (kind `ring`) round its oval and a portal
    (kind `portal`, the Colosseum's place's picture), drawn 1.2x (`COL_SCALE`) from any heading; never cut by `streetNearCut`; its bowl
    left out below its rim; no line of sight.
  - **Moo's and Ginger's homes** 1.3x (`TOWN_FEEL.streetHomeScale`, `rows.ts homePx`).
  - **Test hook:** each box in `__townCam().boxes` has its front's drawn foot (`foot`: its ends on screen and the world points they stand
    for).
  - **Tests:** `packages/app/test/town-north-edge.test.ts`; `e2e/town-fixed.spec.ts` (the plaza's look round, the Colosseum staying put
    as the view turns), `e2e/town-street.spec.ts` (Meadow Street's cards).
  - Decision: [2026-11-05-street-north-edge.md](../decisions/2026-11-05-street-north-edge.md). Stills: `docs/street-north-edge/`.
- **Controls and the minimap (Nov 5, after round 5).** Still the admins' street town only.
  - **Three gestures** (`town/press.ts`), told apart by the drag threshold (`dragPx`) and a hold time (`feel.ts streetHoldMs`, 180 ms;
    timed from the pointer's own event time): a quick tap walks; a press that moves past the threshold first looks round; a press held
    still runs.
  - **Hold to run** (`town/run.ts`): the way from your pawn to the finger on screen, snapped to up, down, left or right of the view,
    held as an arrow is (`arrows.ts hold`), so it is the arrows' walk (the same pace, the same card at a door). Moving the finger changes
    the way and never turns the camera; letting go stops you at the next square. Mouse: the left button.
  - **The base heading** (`Town.tsx base`, `turn.ts lockIn`): a look round let go within `streetSnapDeg` (10°) of a quarter eases
    there (`streetSnapMs`) and is snapped; a tap's walk or a run next locks it in as the normal heading off a strip, which the arrows,
    the screen step and runs follow. Not snapped, or an arrow first: the first step eases back. The town opening and a building's in and
    out reset it to north (`freshView`); a home's strip turns the view but leaves the base alone.
  - **A pinch steps the zoom** (Dec 4, `town/pinch.ts`, pure): two fingers on the map zoom in a step each time they spread by
    `streetPinchRatio` (1.5) and out a step each time they close by it, measured from the last step, so a pinch lands on the same five
    steps as − and +. Fingers closer than `streetPinchMinPx` (40) count as that far apart. The second finger drops the first one's tap,
    look round or run, and neither finger walks you as it lifts. On a busy page (Dec 5): the frame's hold check counts from the first
    frame that saw the press, and a second finger stamped before the hold time takes back a run a frame started (`press.ts pinched`,
    `Walker.standOn`); the hint ignores that run till it's settled (`unsure`). [2026-12-05-town-pinch-walk.md](../decisions/2026-12-05-town-pinch-walk.md).
  - **The opening zoom step** is the third (`streetZoomStart` 2, Eric: "number three"); the park's step out goes from there to the
    overview, never further (`streetZoomParkMax`). The rows' culling stays at the in and mockup steps (`zoom <= 1`).
  - **The minimap** (`town/minimap.ts`, `TownMap.tsx`), built from the plan's data (`street.ts`: ground, lots, walls, park,
    Colosseum): small at the box's top right (`mapShare` 26% on a phone, `mapShareComputer` 13% in a computer's frame, at most
    `mapMaxPx`), `mapOpacity` 0.7, rounded; under the chat where the chat takes the whole top (a narrow frame). Drawn once a size to its
    picture; each frame your dot is drawn over it on the map's own canvas, only when it moves (`MapDot`, `mapFrame`; Dec 6, round 3:
    until then an element moved by a transform). The map button (`TownChatTools`) turns it off and on,
    stored per device (`brc.townMap`, on by default), grayed inside a building. A tap opens it large in the middle (every boss home's
    chip portrait, the park (a small chessboard) and Colosseum icons, your dot; no names); a tap anywhere closes it; a tap on the park's
    icon walks you to the park's middle (Nov 27, [2026-11-27-town-map-faces-park.md](../decisions/2026-11-27-town-map-faces-park.md)). A tap on a boss's portrait or its home's
    block (within 2 squares of its middle, the nearest) also walks you to that home as a tap on it in the town would, by its door, with
    no card (Nov 11, `walkHome`; [2026-11-11-map-walk.md](../decisions/2026-11-11-map-walk.md)). The chips and `pick` keep off its box
    (`MAP_BOX`).
  - **Test hooks:** `__townCam()`'s `base`, `snapped`, `gesture`, `run` and `you` (your pawn's drawn box).
  - **Tests:** `packages/app/test/town-controls.test.ts` ("a pinch steps the zoom"), `e2e/town-controls.spec.ts` ("the zoom pair greys
    at each end, a phone's controls are 44 px, and a pinch steps the zoom", phone and computer; the pinch with real two-finger touches).
  - Decision: [2026-11-05-street-controls-map.md](../decisions/2026-11-05-street-controls-map.md). Stills:
    `docs/street-controls-map/`.

## The world engine (everyone's town since Dec 7; `?engine=old` our own switch for now)

`/town` draws the town with the world engine: Three.js, a depth buffer, static geometry built once
([decision](../decisions/2026-12-06-world-engine.md)). Behind `?engine=3d` from Dec 6; everyone's since Dec 7 (Eric: "go keep all
five"), with all five looks on. `?engine=3d` still asks for it. `?engine=old` (anyone's) draws the old renderer: our own switch, kept until
Eric has played the 3D town for about two weeks after it goes live (not Dec 14), when its code goes (`test-switches.ts TOWN_ASKED.engine3d`,
`engine3d.ts ENGINE_3D`).
- **When it can't start** (Eric, Dec 7: "We're not going to support these random ass old phones anyway."). Never the old town. No
  WebGL 2: "Chess Town can't run on this device." at once, nothing loaded. The engine failing to start (`startTown3D` throws: no context,
  or Three.js; its decoded pages let go) or its context lost and not back within `LOST_WAIT_MS` of the page showing: one reload of the 3D
  town, then "The town didn't load. Please retry." (`Town.tsx fail`, gl-fail.ts), reported as "no-context" or "not-back", then "retry".
  (Dec 7 to 8 a failing start loaded the old town once instead.) A context lost and back: the loading card comes up, the town's pages are
  fetched again and put on the GPU (`Town3D.refill`, `Town.tsx restoreTown3D`), then it draws again; nothing is drawn meanwhile
  (`dark()`). Guards (unchanged, now on the engine): `e2e/town-street-render.spec.ts` "the street town's WebGL context lost: …",
  `e2e/problems.spec.ts` "the town on a device without WebGL 2 …"; the failing start: `e2e/town-street-render.spec.ts` "the world engine
  can't start: …".
- **The engine** (`packages/app/src/world/`) knows nothing about the town. `types.ts`: a world as data (ground, blocks, sprites, light).
  `blocks.ts` (pure): every block's walls, roof and lid as triangles by chunk (seen from outside only: no floor, no inside faces),
  the sprites and lights by a chunk four times the blocks' (`chunkSide`; Dec 7, the audit), each block's bounds on its corners, the
  atlas's shelves (`packAtlas`: a narrow page beside another), and the near side's rule (`nearSide`). `lens.ts`
  (pure): the camera's numbers, a world point to the screen, a tap to the ground. `engine.ts`: the Three.js renderer; the only file
  that imports Three.js (`three@0.170.0`, pinned), loaded by a dynamic `import()` only when the switch is on.
- **The town as a world** (`town/world-town.ts`): the plan's ground, every box of `boxes.ts` as a closed block with its baked front,
  sides, rear and roof, the props that aren't boxes as sprites. The pictures are the bake's own pages (`manifest.ts`), found by name.
  Each block's inside color is its front's own tone in shade (`pictureTones`, read from the pages once as the town loads).
- **The town screen's side** (`town/engine3d.ts`, `Town.tsx`'s `eng`): each frame it sets the camera and hands over where every boss,
  bot, sidekick and player stands. Taps (`pick`), a card's anchor and the first-time hint read the engine's projection. A tap finds
  a building on its own drawn outline (`boxUnder`: each box's footprint crossed by the tap's screen column, up to its drawn top), so
  a roof drawn up in the sky is tapped and so is a far building whose foot the curved ground draws on a nearer row; a figure standing
  behind a building isn't tapped through it (`pick`: the building wins unless the figure is nearer, or within 0.35 squares of its
  front). Dec 7, the audit: until then a tap above the horizon found nothing and one on a building could take a bot hidden behind it.
  The engine
  draws on the town's own canvas (`canvas.town-canvas`, `data-engine="3d"`, `data-backend="webgl"`; Dec 7: until then a canvas of its
  own under it, which the door zooms' transform missed), so its taps, its door and board zooms and its WebGL rules are the engine's.
- **The camera is the old one, number for number** (Eric, Dec 7: "the viewing angles should have not changed"). `engine3d.ts aim`
  works the view out with `camera.ts setView` (the zoom step's numbers, the box's shape) and gives the lens its height, distance back,
  pitch, focal length, lens center, the ground's curve and the rim. Heights stand parallel to the screen (`LensSet.upright`): a point
  up a wall is drawn straight above its foot at its foot's size, as the old renderer drew every wall and figure.
  `world-engine.test.ts` holds the lens to `camera.ts proj` at every zoom step, on a phone's box and a computer's.
- **A sprite is never cut or striped.** It stands whole at its foot's depth, 0.12 squares nearer (`engine.ts SPRITE_NEAR`; 0.3 until
  Dec 8, which brought a tree or a pawn a quarter square behind a corner or a fence in front of it: the audit's section 6 #4), and figures on one spot keep the
  order they were handed over in, by a hair of depth (0.02 squares at most; until the audit, up to half a square, which brought a
  later bot in front of a nearer one or a wall). One nearer the camera than that is held at the near plane, never cut away. Only a
  building in front of its foot hides it. The ground is drawn where nothing stands (the
  stencil), so it never cuts into a foot. The art's see-through pixels (a prop's soft shadow, the fountain's spray) are blended after
  everything solid.
- **Smooth figures.** Your pawn, a bot's and a ride's frames are smooth pictures shown at any size: shown smaller than their pixels,
  filtered and mipmapped; shown bigger, nearest, never smoothed up (Eric's rule, Dec 9: docs/rules/eric.md, `town/sharp.ts`); their color
  stored times their alpha (held to 0..1 as it's lit), blended after everything solid and after the lights' glows, the farthest first
  (`engine.ts` `SMOOTH`): the meshes by their farthest figure, and two sharing a picture within their mesh (`Batch` `sorts`). They write
  no depth (Dec 8, the audit's section 6 #1: a nearer pawn's soft edge cut a hole in one behind it); a snowflake just behind one is
  drawn over it. The bosses and sidekicks are
  pixel art: each texel as it is. A figure's shadows are the old renderer's two (the soft one, the contact shadow), flat to the
  screen (`Engine.shadow`).
- **A building is whole or not there** (Eric, Dec 7: "it should just be going up all the way ... really close to the edge"). No
  block is sliced. A block is left out only when it stands across the line of sight: it reaches the near side (from
  `streetNearCut` behind you toward the camera) within `NEAR_WAY` (0.4) squares of the line from the camera to your pawn. Every
  other block stands whole, each face with its picture, down to the screen's edge; a covered side wears its own picture, its
  opposite side's mirrored, or its own front's (`world-town.ts side`). The rule is `blocks.ts nearSide` and the shader's
  `NEAR_SIDE`; a sign and a wall's lights go with their block, a block left out isn't tapped, and its home's name isn't shown.
  Hedges and the Colosseum's ring and portal always stand (`Block.stays`).
- **Against a row, the camera turns to face it, and stays** (with the world engine only; `Town.tsx`, where `turn.aim` is called):
  stopped on a square right against a row's building (`Town3D.buildingOn`) with the row behind the camera, the base heading turns
  half round, so the camera eases round to face the row (`streetTurnMs`) and stays that way as you step away. A row behind it on
  the other side of the street turns it again. Not during a drag's look round, not while you walk, not on a home's strip, not in a
  lane one square wide.
- **Every figure whole on screen** (Eric, Nov 4): a boss, a bot or a sidekick fades out before the box's foot or side would cut it
  (`engine3d.ts edgeFade`, the old renderer's rule).
- **The hour and the weather:** the sky's colors, the tint and the lights from `sky.ts`. What stands stays crisp up to the old rim's
  far band and fades into the sky there (a block melts away over four squares past the rim, never dithered); the ground takes the
  old light haze. The lamps, the lanterns, the flames and a handful of windows shine (below, "The lights"); snow on
  the ground and roofs, and falling as one GPU particle system.
- **Over the world:** name tags (the old rule: yours always, the others' near you), the homes' names, a boss's bubble, each a picture
  made once and drawn at its own size; none for a figure behind a building (`hidden`: the ground from the figure to the camera's foot
  walked for a building drawn over its head). The signs' lettering lies on the fronts as decals. The edge
  chips, the pressed square and the ring where you're headed follow the old renderer's rules from the engine's projection.
- **The look pass** (Dec 7; Eric: "make it look a bit nicer and feel like the animation, the lighting"; why, the calls and the cost: "The look pass" below):
  five switches in `feel.ts look3d`, each on its own, by day none changing a pixel. `?look=` tries them on a page
  (`?look=none`, or the names to keep on: `?look=pools+glow`; `engine3d.ts lookOn`, `townLook`).
  - `pools`: at dusk and night the lamps and the few lit windows light the ground, the walls near them and whoever stands there.
    `world/lightmap.ts` (pure): `lampsOf` finds the lights among the world's glows (one at a foot is a pool, one up a wall a window),
    `bakePools` makes one picture of the ground (`look3dPools.texels` a square), a lamp's light stopped by buildings; `engine.ts LIT`
    reads a texel of it. With it on, the pool drawn under a lamp as a picture is left out.
  - `glow`: a soft glow round each light of its own in its own color, never round a window (`Glow.light`; `blocks.ts` "halo" mesh,
    `engine.ts HALO_FS`; `look3dGlow`), and the flicker of the lights the art marks (`lightFlicker`, `engine.ts SWAY`: a wall's
    lights and the street lamps' flames alike, since Dec 8).
  - `skyEase`: the sky's colors, the tint, the haze and the lights ease to each new reading of the clock over `skyCheckMs`
    (`Engine.setLight`, `easeLight`); the first reading is taken as it is.
  - `camEase`: a turn or a zoom re-aimed midway starts at the speed it had (`turn.ts glideAt`, `Turn`, `LookAround` and
    `StreetZoom`'s `carry`); from rest, the same curve and time as ever. 3D only.
  - `sunSide`: at dawn, dusk and night a wall turned to the sun takes the light's color and one turned away the shade's
    (`look3dSun`; a wall's green in `blocks.ts`, `Light.lit` and `Light.shade`).
  - Each light's own color: `world-town.ts glowTones`, read from the pages as the town loads.
- **One WebGL context.** With the engine the old renderer is on Canvas 2D, on a canvas never shown, and puts nothing on the GPU. A room is
  drawn on this same context, by the engine's ordered layer (Dec 9: "Inside a shop", "Rooms on the engine").
  `Engine.dispose` gives the context back (`forceContextLoss`) and takes its listeners off; a disposed or lost engine draws nothing,
  and a refill landing after the town closed is let go.
- **What it lets go** (Dec 7, the audit): a picture the game is done with leaves the engine with its mesh, geometry and material
  (`Engine.forget`, the kept things a `Set`). Someone leaving or changing clothes lets their outfit and ride go unless someone here
  wears the same (`Town.tsx forget3d`), their name tag goes once no one of that name is here (`Town3D.forgetTags`), your old outfit
  goes as you change (`youArtIs`), and a ride's frames go as rides.ts frees them (`watchRiderDrops`). Guard: `e2e/town-street-render.spec.ts`
  "the world engine lets go of what it made": in and out of a shop ten times, the GPU's counts don't grow (`__town3d().held`).
- **What a frame costs** (Dec 7, the audit): figures, shadows and labels are meshes that grow as a frame needs (`Batch`: 16-bit
  indices, 16,383 at most) and upload only what the frame wrote; a moving front's frame uploads its four corners; the tables write
  only the pieces that move. The sprites and the lights are culled by chunk, the signs and tables by their box; a light past the
  fog's end is moved off the screen whole and its clear pixels aren't blended. A zoom moves the fog alone (`setFog`).
- **Neon's second audit, fixed** (Dec 8; [decision](../decisions/2026-12-08-world-engine-audit-2.md); measured before and after there):
  - *Nothing piles up off the screen:* a static mesh is written only while it's drawn. The moving pictures (`Anims`) skip a chunk off the
    screen and catch up the frame it's back; the game's sprite sets (`OwnSet`, the park's tables) send what was written as one part
    with the next frame that draws them, and the tables write nothing while the park is past the fog. No buffer waits on more than
    `RANGES` (8) parts. Until then Three.js kept every part asked for a mesh it didn't draw, for as long as it stayed off.
  - *The game's own pictures share pages* (`Engine` `spotOf`, `Shelves`): name tags, the homes' names, bubbles, the "zzz", dressed pawns,
    item frames, rides' frames and marks, the sun, the moon and the clouds go on 2048-texel pages (8 texels apart, mipmapped), one draw a
    page and kind (labels, smooth figures, the sky's pictures), not one a picture. A page with nothing left on it starts again empty; a
    full page mostly let go is packed again. A crisp label (the "zzz", the quote's panel) is read texel by texel (`LABEL_FS`).
  - *The soft pass only where it's needed:* a sprite whose picture (or a frame of it) has see-through pixels is drawn again, blended
    (`softOf`, read once from the pages as the world loads; `blocks.ts` kind "soft"). In the town every sprite chunk has some, so this
    saved triangles, not draws.
  - *Past the fog's end, nothing:* a boss, a bot or a player standing there isn't posed, shaded or handed over (`Town3D.pastFog`, the
    shader's own measure). Their shadows fade with the fog as they do (`FLAT_FS`; Eric: yes, Dec 8).
  - *The load a step at a time under the card:* the town's art, its world, the engine, each atlas page's upload, the see-through
    check, the meshes, the light bake, the GPU's meshes, the signs and the tables, each its own task (`startTown3D`, `Engine.load`;
    the bake's buffers taken in turn, 16-bit indices made once). Then `Engine.warmUp`: every shader compiled (Dec 9: `compileAsync`, so
    where the GPU offers KHR_parallel_shader_compile they link side by side without blocking the card), then used once in a frame
    of its own never shown, one after another, and each program's link checked once; then one frame of the town drawn under the card
    with every label and ride frame it needs (`Town3D.warmUp`). The first frame shown costs a frame.
  - *A crowd goes up between frames:* a frame makes no label and puts no picture on the GPU. New labels, a dressed pawn's picture, an
    item's frame or a ride's frame are asked for and made and put on their pages between frames (`Town3D.between`, in Town.tsx's
    `pumpSoon` slice, `picSliceMs`), as the old renderer's picture service did; each is drawn from the frame after (plain, or on foot,
    until then; a tag at a new pixel ratio or a new size keeps drawing its last picture until the new one is made). Fixed on the way:
    `forgetTags` read a sized tag's key (`tag|bot|Name|10`, a screen under 1.5 device pixels a CSS pixel) as the name "Name|10", so every
    sized tag was let go each time it ran. Measured first: making a page's smaller copies again on every frame that brought a picture cost a crowd's arrival a
    third more a frame, and writing each picture's own smaller copies from canvases cost more still.
  - *The old renderer's decoded baked files* (about 150 MB, which it still loads beside the engine's) are let go once the engine has its
    own; none of their pictures is read after (`__townPaint().pictures.lateReads`). Until then they were held for the whole visit.
  - *Close-ups let go:* the statue's finer drawing, quote lines and panel leave the GPU as you leave the statue and at a new pixel ratio
    (`Close3D.clear`).
  - *The full run's two failures* (Dec 8, #1333, both green on main): **a town's load waited on the GPU process** (`town-ranked.spec`,
    a fourth town not ready in 90 s): Three.js reads UNPACK_ROW_LENGTH and UNPACK_IMAGE_HEIGHT back before each copy, which Chrome
    asks the GPU process each time, and its own shader check asks three questions more a program. With three other towns drawing on CI's
    software GPU each question waits a turn behind their frames: about 200 a load, 27 s of a fourth town's 30 (old renderer: 7.5 s).
    The engine's context answers the two settings from its own record (`keepUnpackState`), Three.js's shader check is off and
    `warmUp` checks each link once, and the warm-up's renders go one after another, not a frame apart: 10.4 s. **A tap point 0.3 px off
    a figure** (`town.spec` "Hollow's card"): `Town3D.tapPoint` took a point its `pick` confirmed at that point only, and the tap's whole
    pixel landed on Hollow beside his cave. It now asks for 2 px of room every way, as the old renderer's `clearAt` does.
- **The canvas's pixels:** the old renderer's (at most 2 device pixels a CSS pixel; `?dpr=1.5` tries fewer, in either renderer).
- **The park's tables** (`town/tables3d.ts`, `town/table-games.ts`): each table's slab, board, pieces and clock characters are built
  once (one picture, the tops as decals, one mesh of small sprites with a slot for every piece and clock character). Two sitting
  play a game (`stepGame`: the old renderer's look-only moves); only the pieces a move moves are written, while they slide,
  and the clock once a second (it holds at "99:59") (`Engine.sprites` gives back a set whose `put` moves one sprite). A frame in which no game moves
  writes nothing (`__town3d().tableWrites`). A waiting table's free stool has its ring on the ground.
- **Also in 3D:** rides (their frames put on the GPU a few a frame, ahead), moving fronts and props (the fountain's water: four
  texture points rewritten as a frame turns), and a lost context's recovery (the pages fetched and put back).
- **Taps far off** (Dec 7, found as every town spec moved to the engine): `lens.ts toGround` meets the curved ground exactly (a quadratic;
  its search didn't settle far up the screen, so a tap on ground drawn far ahead landed nowhere), and `engine3d.ts boxUnder` walks down
  the screen from the tap at each foot's own size (an eighth of a square, 2 px at least), so a tall far wall takes a tap from its foot
  to its top (until then only the Colosseum's lowest part did).
- **The specs' hooks answer for the engine** (Dec 7): `__townAt` (`Town3D.tapPoint`: a point the engine's `pick` confirms, with
  `TAP_ROOM_PX` of room every way since Dec 8), `__townCam`'s
  `figures`, `you` and `boxes` (`figureBoxes`, `drawnBox`, `boxDraws`), `__townTags`, `__townNames`, `__townPaint().snow` and `backend`,
  `__townCall`'s spot (`figureSeenAt`), and the canvas's pixels in its own pixels, as `getImageData` takes them (`Engine.pixels`).
  Eight tests of the old renderer's own atlas, districts, picture service and shader open `?engine=old` (our own switch for now), each saying why.
- **A statue's close-up** (Dec 7; Eric: "walking up to the statue no longer zooms in on it like it should"; `town/close3d.ts`): the
  old renderer's on the engine's lens. The same trigger and timing (`Town.tsx stepClose`, whose `close` state the engine shares), the
  same framing (render.ts `lens`'s numbers: the statue magnified to fill `closeTop`..`closeBottom`, above or beside the buttons), handed
  to the lens through `setView`'s `mag` and shift (`engine3d.ts aim`). The finer close-up drawing (made on the loading screen by the old
  renderer's picture service, `Renderer.closeDrawing`) crossfades in over `closeSwap`; figures and their tags nearer than the statue
  fade (`closeNearFade`); no chip lies over it; the quote is written on the panel line by line as labels. Statues take taps
  (`pick`, `tapPoint`). The finer drawing still comes from the old renderer's code: it moves with the leftovers when that code goes.
  Tests: `e2e/town.spec.ts` "the bronze/marble statue …" and "walking up to a statue zooms in on it with the world engine …".
- **The preview's town** (Eric, Dec 7; `settings.ts PREVIEW_TOWN`, `test-switches.ts previewHost`): only on chessroyale-preview on
  workers.dev (the host's start and its end both, so hunchess.com never matches), 25 more guests wander by default, the first 12 on a
  ride each picked at random, and your pawn rides the grasshopper. `?crowd=N` (0: none) and `?ride=` still override. Unit check:
  `test-switches.test.ts` "the preview's town".
- **Everything the old town drew is in 3D** (Dec 8, the finish; `docs/decisions/2026-12-08-world-engine-finish.md`):
  - *The sky:* the sun or the moon and the clouds are the old renderer's own pictures and places (`sky-draw.ts SkyPainter.place`,
    which both renderers call), handed to the engine each frame as sky pictures (`Engine.skyPic`: a screen rectangle, drawn only where
    the sky shows, under the hour's tint). Each look's pictures are made and put on the GPU as the town loads (`Town3D` keeps them by
    key). The stars are one set of points made once a box size (`Engine.setStars`), shown by the night's weight (`starShine`); the
    twinkle is worked out in the shader, so a frame writes nothing for them.
  - *The "zzz"* over an away player: zzz.ts's three Zs (`zAt`, shared with the old renderer) as crisp labels beside the head, at the tag's
    size, for everyone; not over a building the pawn is behind (`Town3D.zzz`).
  - *An item's loop frames:* the frame of the moment (`loopAt`) as a second smooth figure over the still, in the same place, ordered a
    hair nearer (`FigureDraw.over`).
  - *Your trail:* the droplets running on foot (a flat mark, `Engine.mark("drop")`) and on a ride its marks (its pictures lying where
    they landed, as figures), as render.ts `drawMarks`; the destination's ring never on a ride or while its frames are coming.
  - *A ride on its way:* your pawn on foot stands in its box and under its tag (render.ts `soonBox`), so nothing moves as it comes.
  - *Snow caps:* a town wall's and the Colosseum's ring's and portal's tops (`Block.caps`): in the block shader, a wall's texel with a
    clear one up to four texels above it takes the snow, only while it snows.
  - The specs' hooks read these from the engine: `__townRide` (the ride's state, `marks`, `ring`), `__townYou().item`,
    `__townHere` (`drawn`, `tag`: each tag carries its person's index, so two players of one name are told apart), `__townAt("lamp")`
    and `__townAt("light")` (`Town3D.lampAt`, `lightAt`: the lamp's glass and a home's lit doorway as the engine stands them).
- **A boss's home keeps its own lights** (Dec 8): its art's few lights (a lit doorway, a lantern, a counter) always shine, as a light of
  its own does; `litWindows` leaves its block alone and counts only the rows' windows. Until then a lit doorway up off the ground
  counted as a window and went dark unless picked (Babur's Circus, Folio's door: `e2e/town.spec.ts` "the lights at dusk and night",
  "Folio's Folded House").
- **A building's screen box is its own** (Dec 8): `tapPoint` and `boxDraws` put a building's box round its footprint's middle
  (`camX + wrapFX(x - camX)`); they had it round the camera's column (`x - wrapFX(x - camX)` is the camera's x), so only a home you
  stood in front of could be found.
- **The lights** (Eric, Dec 7: night "is way too many lights ... just the street lights is probably enough, and a couple windows in
  a couple of the buildings lit is plenty ... like how the Battle Tower just has a few lights on"). The bake marks each light piece
  (`paint-jobs.ts`, its flags: 1 flickers, 2 a light of its own, the art's spots with a `halo` and the pools). A light of its own (a
  lamp, a lantern, a sconce, a flame) always shines, with its glow in the air. A window shines only if it's one of the handful
  `world-town.ts litWindows` picks: `feel.ts litWindows` (3%) of the town's 2,537 windows, two to a building, on its front where it has windows (76 windows on 39 of 188 on Dec 8, before
  the homes were left out), by a fixed seed; a boss's home keeps all its own lights and isn't counted (below, Dec 8). Every other window is a dark pane: not among its wall's glows, so no light, no pool share and no glow in the air. The
  street lamps' flames flicker (`park.ts PARK_LAMP_LIGHTS`, in both renderers). Halo rectangles: 2,560 a copy of the town before
  (each drawn in up to three wrap copies: the audit's ~7,550 a frame), 23 after (the lanterns, sconces and flames up a wall). The old renderer is unchanged (it lights every window).
  Tests: `world-engine.test.ts` "a handful of windows lit …", "… a light of its own gets its soft glow …; a window none", "a lamp's
  flame flickers …".
- **Building on the world engine** (Eric, Dec 7: "I want to be able to say, let's build a new building, or this new dungeon, and it
  gets built, and it doesn't have sloppy, slow code."). A world is data (`world/types.ts`); only `world/engine.ts` touches Three.js
  (guard: `world-engine.test.ts` "no file of the game but world/engine.ts uses Three.js"). What a world hands it and what it gets free:
  - *A building:* a `Block` (a footprint, a height, a `WallArt` a side, roof faces) in `WorldData.blocks`. Free: merged into its chunk's
    mesh, culled by chunk, closed from outside, left out on the near side whole, faded at the rim, lit by the hour, the pools and the sun's
    side, snow on its roof, freed with the world. Taps and what hides what: `world/index.ts` (`WorldIndex`, built from `WorldData`:
    `at` a ground point, `pick` a screen point on the drawn outline, `hides` a point behind it; `solid` and `top` from the world).
  - *A light:* a `Glow` on a wall or a sprite (`light: true` for a lamp, a lantern, a flame; none for a window, and leave out a window
    that's dark). Free: its picture, its pool on the ground (baked once, stopped by buildings), its glow in the air, its flicker
    (`flicker`), chunked and culled, off by day.
  - *A thing standing:* a `Sprite`. Free: chunked and culled, never cut by a wall behind it, its soft pixels blended, its frames moving.
  - *A figure:* `Engine.figure` each frame (a `FigureDraw` reused, never a new object). Free: an atlas picture (a boss) in one mesh, a
    picture of the game's own (a pawn, an enemy, an effect) on a shared page, a draw a page, not a figure; grown as a crowd needs, only
    what it wrote uploaded, ordered by depth, its shadows (`Engine.shadow`), skipped past the fog by the game (`pastFog`). A label
    (`Engine.label`) the same, on the same pages. New pictures go up with the next frame drawn (`warm` ahead of it); a world that brings
    many at once hands them over between frames (`Town3D.ready`, `between`; `Engine.copyPictures`).
  - *Its load:* `new Engine` then `await engine.load(pages, pause, step)` and `await engine.warmUp(pause, step, sliceMs)`, under the loading
    card: nothing of it is one long task (shaders used a program at a time, a frame every `sliceMs`), each step named on the card
    (`EngineStep`, load-steps.ts), and the first frame shown costs a frame. The engine's code is fetched as the town starts loading,
    beside the pictures (`engineModule`, Dec 8).
  - *A room or a dungeon:* another `WorldData`. Not free yet: below.
  - **Before the first room or dungeon** (neon's second audit, section 2; Eric, Dec 8: "you can make those changes" to this split: not
    built now, as no world uses them yet and they'd be untested code). That job starts with these:
    - *Depth-tested ground, sized from the fog* (#2). The ground is drawn where the stencil says nothing stands, with no depth test, at
      height 0, on a grid of `GRID` (30) squares each way. Stairs, pits, bridges or a second floor break it, and a map zoomed out past
      the fog's 30 squares runs off its edge. Fix: draw the ground depth-tested and depth-writing (drop the stencil trick), size its grid
      from the fog's end (or chunk it), and let `GROUND_FS` read a tile picture, not only a color a square.
    - *Inside faces and a cutaway a wall* (#3). A block is seen from outside only (`FrontSide`), and the near side leaves out a whole block.
      Inside a room its walls vanish, and the near rule hides the whole room. Fix: an interior or two-sided wall in `WorldData` (a wall
      segment of its own), and a cutaway of the walls turned away from the camera on the near side, not the whole block.
    - *Lights that move* (#4). `bakePools` is static, on the main thread, and grows with the map's area (a map 4x bigger: 16x the bake).
      A dungeon needs a torch you carry, spells, braziers lit and put out. Fix: keep the bake for fixed lamps, and add a few (4 to 8)
      nearest moving lights as uniforms, read in `LIT` beside `uPools`.
    - *A world swapped on one context* (#6). The engine and its WebGL context live and die with one world. Going from the town into a
      room means two contexts or a new one (Safari allows few; every shader compiled again). Fix: split the renderer, the shaders and the
      game's pages (kept) from the world's chunks, atlas and light bake (`Engine.setWorld(world, pages)`, swapped).
  - Every GPU object is made by the engine and let go by `Engine.dispose` or `forget`; its frame (`begin`, `figure`, `label`, `mark`,
    `shadow`, `draw`) allocates nothing.
- Test hook: `__town3d()` (draw calls, triangles, meshes and how many of each kind were drawn, the lights whose pools were baked, what the bake lacked, the labels drawn,
  what the GPU holds (`held`), the horizon's line, each home's roof on the screen and each person's drawn box; the game's pictures on the
  shared pages (`own`: pages, pictures, copied, the most with one frame, repacks, looks put up), the atlas's layers, the blocks; null
  with the old renderer). `__townPictureSum()` with the engine: the town's pictures in its bake and a hash of its atlas read back.
- `?report` names the 3D frame's parts (Camera, Bosses, Others, Labels, Chips, Submit: the engine's own draw), and its GPU meter runs
  round the engine's frame (`Engine.meter`).
- `?ride=<ride id>` (a test switch): your pawn on that ride, in either renderer (`/town?ride=riding-chirp`, `&engine=old`).
- Tests: `packages/app/test/world-engine.test.ts` (Dec 8: "nothing piles up off the screen", "the game's own pictures share pages",
  "a world's blocks found by where they stand"), `packages/app/test/town-table-games.test.ts`, `test-switches.test.ts` ("?engine=");
  `e2e/town-street-render.spec.ts` ("/town (Dec 7: the world engine, everyone's …", "the world engine's taps", "the world engine
  lets go of what it made", "the world engine can't start: …"). Since Dec 7 every town spec runs on the engine.


### How the world engine got here (moved from its decision note, Dec 7)

The module map, who owns what, Eric's tries and what each changed, the look pass and the calls made along the way. What the engine does today is the list above.

### The module map

`packages/app/src/world/` knows nothing about the town. A world is data (`types.ts`):

- **ground**: a grid of squares, a color a square (light and dark), seams drawn in the shader; it may wrap east-west.
- **blocks**: closed boxes. A footprint, a height, a picture or a plain color for each wall, roof faces, a lid. A block is seen
  from outside only (no floor, no inside faces) and is whole or not there: every block has all its walls, so any block can be left
  out on its own and its neighbors still stand closed.
- **sprites**: things standing still (trees, lamps, benches): camera-facing rectangles of pixel art, alpha-tested; their
  see-through pixels blended.
- **figures**: sprites that move (players, bots, bosses). The game sets where each stands and which picture it shows, each frame.
- **lights**: the hour's light and fog; lit windows and lamps at dusk and night.
- **weather**: snow, one GPU particle system.

| File | What it is |
| --- | --- |
| `world/types.ts` | The world as data. |
| `world/blocks.ts` | Pure: every block's walls, roof and lid as triangles by chunk, the sprites and lights one mesh a kind, each block's bounds, and the near side's rule (`nearSide`). No Three.js. |
| `world/lens.ts` | Pure: the camera's numbers (height, pitch, distance back, focal length, lens center) as a view and a projection; a world point to the screen and a screen point to the ground. |
| `world/pen.ts` | The ordered layer (Dec 9, `Engine.pen()`): a world seen from inside (a room) drawn far to near as textured rectangles and triangles, taking a 2D canvas's calls. No Three.js, and no canvas or context of its own: the engine's. |
| `world/engine.ts` | Three.js: the renderer, the chunks, the sprites, the figures, the light, the sky, the snow. Loaded only with the town page. |
| `town/world-town.ts` | The town as a world: built from `street.ts`, `boxes.ts`, `world.ts` and the baked pictures. |
| `town/engine3d.ts` | The town screen's side: feeds the engine the camera and the figures each frame, answers taps. |
| `town/tables3d.ts`, `town/table-games.ts` | The park's chess tables: boards and pieces built once, a game's moves written only when they happen. |

### Who owns what

- **The engine owns** drawing: the depth buffer, clipping at the near plane, frustum culling by chunk, the static geometry (merged
  once at load into one mesh a chunk and atlas page), the light and fog, the snow, and the projection (a world point to the screen,
  a tap to the ground).
- **The game owns** everything else: the map, who walks where, the chase camera's numbers (`turn.ts`, `feel.ts`, `zoom-steps.ts`),
  taps and keys, cards, chat. Each frame it hands the engine the camera and where the figures stand. Nothing else changes per frame.

### How a full-size map or a dungeon plugs in

It is other data for the same engine. Static geometry is already cut into chunks (`WorldData.chunk` squares a side), each culled
on its own. A bigger map streams by chunk: build a chunk's mesh when the camera comes near it and drop it when it's far, and load
its atlas page the same way (the town's baked pages are already filed by district). A dungeon is blocks with `fill` on and a ceiling
for a roof, with its own lights. Neither needs engine changes beyond the loader that decides which chunks are in.

### Eric's first try, and what it changed (Dec 7)

Eric tried the first build on his preview: "the viewing angles should have not changed, and I just verified they're not right."
The first build was true 3D: flat ground, real perspective on every wall, figures standing upright in the world. It also showed
sprites cut and striped by the walls behind them and by each other (a lollipop fused into the building behind it, a lamp striped
into a wall, a pawn striped through a boss).

**The camera is now the old one, number for number.** The lens takes the old camera's height, distance back, pitch, focal length
and lens center at each zoom step, its curved ground and its rim. Heights stand parallel to the screen: a point up a wall is drawn
straight above its foot, at its foot's size, as the old renderer drew every wall and figure. A unit test holds the engine's lens
to `camera.ts proj` at every zoom step, on a phone's box and a computer's. This is still a depth buffer and geometry built once:
the bend and the upright heights are a few lines of the vertex shader.

**A sprite is never cut or striped (our call).** A sprite stands whole at its foot's depth, 0.3 squares nearer, so a wall behind
its foot never cuts it. Two figures on one spot keep the order they were handed over in, a tiny step of depth each, so neither
stripes through the other. A sprite is hidden only by a building in front of its foot. The ground is drawn only where nothing
stands (the stencil), so it never cuts into a sprite's foot. The 0.3 is under a third of a square: a thing must stand at least that
far behind a wall's line to go behind it, which nothing in the town comes close to breaking.

### Eric's second try (Dec 7, later)

"Why is this getting worse every time ... stand somewhere and hold like the mouse and do a 360, and every single angle looks
horrific." And of his pawn: "Look at how shitty the coloring is around the [pawn] now ... It's all like pixelated." His own
diagnosis of the slabs: "if you're running down a town street left and right, then yeah, you don't want to show the buildings that
are in front of you because then it would block your view. But ... if you're running ... vertically ... then you would want to
have the sides of you rendered out."

What was wrong, and what replaced it:

- **The near cut sliced buildings.** It was one upright plane across the screen behind your pawn: every building it crossed,
  the rows beside you too, showed a flat face on the cut, a quarter of the screen at some headings. A sign's lettering and an
  arch stayed behind and floated over the face. **Now a block is never sliced: it is whole or not there** (`blocks.ts nearSide`,
  the same rule in the shader; what leaves one out changed once more on his third try, below). A sign and a wall's lights go with
  their block. A block left out isn't tapped, and its home's name isn't shown.
- **Every block has all its walls.** The first builds left out the wall two touching blocks share (Eric's "3 buildings could just
  be one ... if the inner walls are shared"). With blocks left out one by one, a neighbor's shared wall shows, so it has to be
  there. It costs nothing while both stand: it faces into its neighbor and the depth buffer drops it.
- **A covered side has a picture.** The bake makes no picture of a side a taller neighbor covers. Such a side wears its own
  picture where the bake has it (another of that box stands with the side free), else its opposite side's mirrored, else its own
  front's (the same bricks and windows, a little narrower). The old renderer drew nothing there.
- **The pawn was magnified texel by texel and cut out at half alpha.** Your pawn, a bot's and a ride's frames are smooth pictures
  drawn at one size and shown at another. They are now filtered when small, from smaller copies (enlarged, nearest: Dec 9), their color stored
  times their alpha (no dark fringe), and blended after everything solid, the farthest first. The bosses and sidekicks are pixel
  art and stay as they were.
- **The shadows are the old town's two**: the soft one and the contact shadow under the base, flat to the screen, under the hour's
  tint.
- **Far blocks melt into the sky** smoothly, up to four squares past the rim, as the old renderer draws them. They were thinned
  out with a dither pattern: the Colosseum's wings looked like ghosts.
- **A held press's run** steers by the camera the engine drew with: the 3D town sets the town screen's own view.

### Eric's third try (Dec 7, night)

On the build above a block was left out when all of it was nearer the camera than the line behind you (the old renderer's rule
for a wall), or when it reached over that line within 2 squares of the line of sight. Running down a street, that dropped the rows
beside you from your pawn's line down, and the bottom corners of the screen were bare ground. Eric: "it's still like making the
stuff disappear too soon when you're running ... it should just be going up all the way ... really close to the edge ... you
shouldn't see those empty gaps." And of standing against a row that was hidden because it was behind the camera: "when I'm on the
lighter square tile, which is like right up against the building, I think at that point it's fine for it to just rotate around,
like do an auto rotate. So you're facing the buildings."

- **Only what stands across the line of sight is left out.** A block is left out when it reaches the near side (from
  `streetNearCut` behind you toward the camera) within `NEAR_WAY` (0.4) squares of the line from the camera to your pawn: the
  line of sight crosses it or grazes it. Being nearer than you is no reason any more. The rows lining a street stand whole down to
  the bottom of the screen; a row you walk along, a square from your pawn's middle, is outside the way and stands too.
- **Against a row, the camera turns to face it, and stays** (`Town.tsx`, where `turn.aim` is called; with the world engine only, the old renderer's camera is
  left as it is). Stopped on a square right against a building of a row (`Town3D.buildingOn`) with that row behind the camera,
  the camera turns to face the row, the same eased turn as a home's strip (`streetTurnMs`), and that heading is the base heading
  from then on, as a look round locked in is. Eric, on the first version, which turned back as you stepped away: "once the camera
  does its 180 spin, we want to just keep that as now what it's set to. But then if we were to run down to the other side of the
  street ... it would flip 180, but then not auto flip back." So stepping away doesn't turn it; reaching a row behind it on the
  other side turns it again. It never starts during a drag's look round or while you walk (a held key), a home's strip keeps its
  own heading, and it doesn't fire in a lane one square wide (a building right ahead too). Then nothing of the row needs leaving
  out.

The bar from here (the director's): at any of 8 headings and 3 zoom steps, the 3D town looks at least as good as the old renderer
at the same spot. `notes/assets/world-engine/spin/` has the sheets, old next to 3D, for six spots.

### The look pass (Dec 7)

Eric, after the fourth build ("looking better now"): "if we're doing this on the new engine, you'd think we would actually be able to
even improve on the look a little bit ... as opposed to being like, let's cut corners to make it faster ... make it look a bit nicer
and feel like the animation, the lighting ... that's the point of designing your own engine, is that you can have total control."
His bar is unchanged: "butter smooth on a laptop with battery ... it must be smooth and the code clean."

Five small things, each its own switch in `feel.ts look3d` (set one false and the 3D town draws without it), each tried on a page
with `?look=` (`?look=none`, or the names to keep on: `?look=pools+glow`). By day none of them changes a pixel: the spin check drew
144 views (6 spots, 3 zoom steps, 8 headings) with the look off and on, and the only pixels that differ are the walkers'.

1. **`pools`: lamps and lit windows light what's round them.** At dusk and night a lamp lights the ground under it, the walls near it
   and whoever walks through, and a lit window lights the street under it. It is one small picture of the whole ground, 4 texels a
   square (216 x 216 for the town), baked once as the town loads from the glows the world already has (`world/lightmap.ts`): a glow
   lying at a lamp's foot or in front of a door is a pool, a glow up a wall is a window. A lamp's light stops at a building, so the
   ground behind one is in its shadow. Every world shader reads one texel of it at dusk and night and none by day. The light is added
   in the thing's own colors over the tint and by the room left to full brightness, so a lit patch of ground keeps its checks and the
   pale ground of dusk barely changes. It replaces the flat pool that was drawn under each lamp as a picture facing the camera.
   Baked, because a list of lights in the shader costs every pixel a loop and caps how many lights a world can have; a texel costs
   the same for 47 lamps or 4,000.
2. **`glow`: a lit window glows softly, and flames flicker.** Each window's light gets a soft glow in the air round it, 0.42 squares
   out, in the window's own color (Ginger's are ice-blue, the funhouse's pink): one more rectangle a light, shaded by a few lines with no
   texture read, all in one draw at dusk and night. The candles, lanterns and torches the art marks sway as they do in the old town
   (`lightFlicker`), worked out per light in the vertex shader. A full-screen bloom was the other way; it costs two more passes over
   every pixel on a laptop at 2 device pixels, which is the opposite of the bar.
3. **`skyEase`: the hour turns without a step.** The town reads the clock once a minute. The engine now eases the sky's colors, the
   tint, the haze and the lights' strength to each new reading over that minute, where they used to jump (a small jump each minute
   of a blend, a big one coming back to a tab). The fog's distances are the camera's and are still taken at once.
4. **`camEase`: a turn or a zoom caught midway keeps its speed.** A turn re-aimed while it turns (the camera sent on round to face a
   row, a snap locked in by setting off) and a second press of − or + used to stop dead and start again. Now the new move starts at
   the speed the old one had (`turn.ts glideAt`). A move from rest is the same curve and takes the same time as before, so nothing
   is slower and nothing lags a finger: a drag still turns the camera with the finger, frame for frame.
5. **`sunSide` (ours): the low sun has a side.** At dawn, dusk and night the walls turned to the sun (west and a little south, the
   side the art's own shade is lightest on) take a warm light and the ones turned away a cool shade, so a street at dusk catches the
   sunset. By day both are 1. One multiply a pixel of a wall.

**Calls made:**
- The switches are the engine's (`world/types.ts Look`); the town's numbers are in `feel.ts` (`look3dPools`, `look3dGlow`,
  `look3dSun`). The engine still knows nothing about the town: any world with glows gets pools.
- A light's color is read from its own baked piece (its mean color, as the fronts' tones are read), once as the town loads.
- The light on a figure is its foot's, less toward its head. A tall boss's head is a little darker than its feet under a lamp.
- `camEase` is on only with the world engine. The old town's camera is as it was.
- Not done here, and why: the sun, the moon, the stars and the clouds are still missing from the 3D sky (the next job on the list,
  and the biggest lift left at night); shadows cast by figures in lamplight would need the lights per pixel.

**Cost, as measured here** (the same walk under `?report`, at night, medians of three pairs taken in turn): our own code's time is the same; a night frame has 49 draws where it had 46 and 44,700 triangles where it had 29,600; by day
nothing of the look runs. On this machine's software renderer the frame rate at night is 9 to 15% lower with all five on (a laptop's
window at 2 device pixels: 4.78 to 4.07 fps; the slowed phone: 11.75 to 10.15), about half of it the pools' texel and a third the
glows' blending. A software renderer pays for every pixel's work on the CPU; a real GPU could not be measured from here, and that is
the reading that decides whether each switch stays on: `/town?engine=3d&sky=night&report` on Eric's laptop, against `&look=none`.

Stills: `notes/assets/world-engine/look/` (a sheet a switch: day, dusk and night, a laptop and a phone, before and after).

### What changes in the look

- **Solid buildings.** Every building is a closed block drawn with the depth buffer: nothing shows through one, and none is cut at
  a slant or sliced. A building is whole or left out (above).
- **A building near you that the old town dropped wall by wall** now stands whole unless it's across the line of sight: at some headings a
  nearby building fills a corner of the screen where the old renderer showed the street through its missing walls.
- **Far things.** What stands stays crisp up to the old rim's far band, then fades into the sky's own color at its height on the
  screen. The old renderer made far things see-through there.
- **Light.** The walls and roofs take their shade from one sun direction in the world. In the old renderer the light turned with the
  camera.
- **Labels** (name tags, homes' names, a bubble) are drawn at their own size over the world; one whose figure is behind a building is
  left out.
- **The canvas's pixels** are the old renderer's (at most 2 device pixels a CSS pixel). A cap of 1.5 on computers was tried for
  the GPU's sake (44% fewer pixels a frame) and taken back: a name tag and a pawn were a little softer than the old town's on a
  laptop, and Eric's bar is that they're as sharp. `?dpr=1.5` shows the town with fewer, in either renderer, to try on a laptop
  on battery.
- **Not drawn yet in 3D** is listed in the PR body and updated as it lands.

### Calls made along the way

- Three.js `0.170.0` exactly, with `@types/three` `0.170.0`, in `packages/app/package.json`. It is imported only by `world/engine.ts`,
  which the town page loads with a dynamic `import()` when the switch is on: home and the games don't pay for it (126 kB gzipped).
- The 3D engine reads the same baked pictures as the old renderer (the manifest and the district pages under `/town-pictures/`). No
  new art and no new bake. Every page goes on the layers of one texture array, so a chunk is one draw whatever pages its pictures
  are on. The sprites and the lights were one mesh a kind for the whole world (a rectangle each, a few hundred in all: cheaper drawn
  whole in one call than chunk by chunk in ten); since the audit (Dec 7) they're by a chunk four times the blocks'. About 40 draws a
  frame by day, about 50 by night.
- Three.js always makes the drawing buffer with an alpha channel. A blended pixel that left the frame's alpha under 1 let the page
  show through the canvas: the first build's shadows were lighter than the ground. Every blended material now keeps the frame's
  alpha at 1 (`engine.ts OVER`).
- Opaque things are drawn nearest first (blocks, sprites, figures), then the ground, then the sky, so the depth buffer skips hidden
  pixels. Cut-outs are alpha-tested and fades are dithered: nothing is sorted and nothing is blended but shadows, lights and labels.
- A block's lid sits just under its lower eave, so it never lies in a flat roof's own plane.
- Under the switch the old renderer is kept for what the town screen still reads from it (the chips' faces, a dressed pawn's picture,
  the labels' fonts), on Canvas 2D: it puts nothing on the GPU and the page holds one WebGL context. Its loading of the first
  districts' files still runs; retiring that is listed as next.
- All full pages are loaded at once (88 MB on the GPU for a player's town). Streaming them by district, with the far copies, is the
  phone's follow-up.
- A block has no inside: no floor and no faces turned away, and the blocks are drawn nearest first. Drawing the insides was most
  of a frame's overdraw (a frame at 1360 x 948, 2 device pixels a CSS pixel, software GL: 155 ms with them, 120 ms without).
- The park's table games keep the old renderer's look-only rules in a module of their own (`table-games.ts`), so the old renderer is
  left as it is; when it goes, its copy inside `render.ts` goes with it. A board costs one comparison a frame while no move is on.

**The look pass, one switch at a time** (one run each, at night, a laptop's window at CPU 1x / at 4x / the slowed phone, against the look off
at 4.74 and 4.61 / 3.94 and 3.61 / 10.83 and 10.49 fps at the start and the end of the set): `pools` 4.31 / 3.56 / 10.12 fps, the same
46 draws; `glow` 4.44 / 3.54 / 10.34 fps, 48 or 49 draws and 15,300 more triangles; `sunSide` 4.60 / 3.72 / 11.08 fps, the same
draws; `skyEase` and `camEase` not measurable. By day, off and on: 4.96 and 5.11, 3.81 and 3.92, 11.11 and 11.08 fps.
**By day nothing matched moved:** 144 day views (6 spots, 3 zoom steps, 8 headings), the look off next to the look on
(`notes/assets/world-engine/look/spin-day/`, 18 sheets): the median view differs in 0.8% of its pixels and the most in 9.1%, and what
differs is the walkers (each page has its own bots and bosses; `most-different-cells.png`).

### Local runs (from the PR's notes, Dec 7)

- The look pass, locally: the `/town?engine=3d` test passed on the desktop project alone 5 of 5 and on the phone 6 of 6. Run on
  both projects in one go, its desktop half failed 3 times in 8 at the "against a row" step: the second ArrowDown left you on
  (47, 26). The commit before the look pass passed 4 of 4 the same way. The step tapped the key (`keyboard.press`), and a tap walks
  you only if a frame comes while the key is down; the camera's numbers there are the same with `camEase` on. The two presses now
  hold the key until you've stepped, as the other specs' arrows do: 6 of 6 on both projects since. Why the tap lost the race more
  often on this build wasn't found.
- Locally: that spec file passed whole on both projects (13 of 13) at the last build. Once in seven runs its old-renderer `?report`
  test failed on the phone project (the panel 602 px tall in a 599 px box, since #1315's GPU line); 4 of 4 on a rerun. Not from this
  PR, and not fixed here. Lane: targeted (`packages/app/package.json` changed: every spec runs).
- The director's "a drag walks you in 3D": from a fresh page a drag walks you in neither renderer; a press held still for over a
  second starts the game's run in both (the script's middle step). The run's steering did read a stale camera in 3D: fixed.

## Frame-rate pill (`?fps`)
`/town?fps` shows anyone (Eric, Oct 30: no admin needed, the site is behind Cloudflare Access) a pill in the world's top-right corner, "60 fps · 16.7 ms · 2D": frames over the last second and their mean time, text set twice a second from plain counters in the frame loop, then the drawing's backend ("· WebGL" in the street town; added by town.css from `data-backend`, so the pill's text stays the numbers). Without `?fps` there is none. `?crowd=N` is anyone's too (only that device draws the pawns). Since Nov 11 the count is shared (`FpsCount`, `FPS` in `frame-report.ts`): the town's frames and a room's both tick it, so inside a building it reads the room (before, it stood still on the town's last reading there, and its first two readings out divided the frames from before you went in by the whole visit: Eric's "42-44 inside, 2-4 going out", Nov 11). A hidden tab restarts it; the black between the town and a room doesn't (that wait is real).
`?fps`, `?report` and `?crowd=N` are read once as the page opens (`TOWN_ASKED`, test-switches.ts), so a later replaceState can't lose them; they apply as the town opens.

**The town doubled (Nov 29, phase 4, job D; [decision](../decisions/2026-11-29-town-doubled.md); `town/plan.ts`):** every module reads the plan through `PLAN`, and the world's width and depth are apart (`camera.ts` `TOWN_W`, `TOWN_D`; a view spans the width at most, so a town wider than the reach ends its view at the rim). `?towndouble` (a test switch, `town/test-plan.ts`; only in a build that baked it, `TOWN_DOUBLED=1`: the e2e's, never a deploy's) is the test plan, `doublePlan`: the town twice, side by side (108 x 54). The second half: districts `<id>-2`, the same rows (the same seeds), lots, props, tables and Colosseum ring one width east, its art under its own names (`boxes.ts` `twinBox`, `<id>@2`), stored apart by the bake (`bakeTown(out, level, true)`); its homes are buildings only (a home is its boss's: no second boss, name or chip). A player's doubled town is 56 files, 23.4 M pixels, 2.21 MB (today's: 36, 14.3, 1.30).
**Measured (a player's town, today's → doubled; five runs each, taken in turn, medians; one walk: the promenade, South Street, Seam Avenue, Fountain Street, the park; four passes in all, their spread in brackets):** our frame 10.7 → 11.5 ms on the slowed phone, +7% (+2 to +7%), and 2.9 → 3.1 on a computer, +7% (+5 to +12%): DESIGN.md's bar is 10%, so inside it on the phone and about at it on a computer. What grew is placing and sorting (2.67 → 3.21, 0.76 → 0.91): today's town, 54 across, is narrower than the camera's reach across (58 to 66), so a frame plans at most the town once round (134 boxes, 726 things); a wider town fills the reach (142 and 778; a computer's 158 and 860, of 376 and 2,037), and by the grid's rule (not measured past twice the size) no more however big it grows. The tap to the first frame: 2.22 → 2.07 s on a computer (the same, every pass); 4.15 → 5.07 s on the slowed phone, +22% (+16 to +26%): over the bar. From the plan's start 20 of the 24 districts are within reach (35 squares each way of 108), so the card waits for 56 files, 2.16 MB (today 36, 1.30). By the loader's rule (not measured) that is as far as it grows: a still bigger town adds a far copy a district.
**The atlas must grow with it:** the card's files take 9 pages for a player's doubled town and 10 for an admin's, from any square, at a phone's reach and a computer's (`atlasPages` is 6). The painter makes the atlas as deep as the card needs, so nothing was drawn from afar or bare on the walks; each page is 16 MB on the GPU (10 → 13 pages, 160 → 208 MB). What's left, and the director's call to leave it (Nov 29): [town-districts.md](../ideas/town-districts.md). The second half's park tables (12 to 23) aren't shared: the server takes 0 to 11. Tests: `town-doubled.test.ts`, `e2e/town-street-load.spec.ts` ("the town doubled"), `@perf` "Chess Town doubled".
## Frame report (`?report`, Nov 11)
`/town?report`, anyone's: from your first move, every frame for 30 s (or until **Done** on the pill at the top) is recorded in typed arrays made once (`town/frame-report.ts`; `REC` null without it, so the marks in `Town.tsx`, `render.ts` and `paint-gl.ts` are null checks): its time, the time of each part (logic, camera, sky, ground, placing and sorting, buildings, props, bosses, you, other players, lights, labels, WebGL submit, chips, minimap, and wherever they happen new pictures painted, sight lines and texture uploads; the rest is "outside our code": the browser, the GPU, garbage collection), and what was happening (walking, turning and how fast, zoom, pictures painted, uploads, an atlas reset, a long gap). Then one panel the size of the box to screenshot (`frame-report-panel.ts`): device, fps median / 5th / 1st percentile, the mean and worst ms a part, all and split by walk / turn / load, where the most time went, the worst 10 frames, and (Nov 26) the uploads by source ("Uploads by source: glow 1145 · bubble 3": each picture
named where it's made, `upName`, only with `?report`; a reason after it: "redrawn", "after a lost context", "its page started again";
"other W×H" for one not named). The chat does no per-frame work. `?report=S` (Nov 26; 5 to 300 seconds, else 30: `reportMs`) records S s
instead: the night guard asks for 120, as its roam outlasts 30 s at a CI runner's 4 fps (the town's steps are capped at 0.1 s, so a slow
frame rate stretches every walk), and checks the run still records as it presses Done. Hook `__townReport()`; tests `packages/app/test/town-frame-report.test.ts`, `e2e/town-street-render.spec.ts`.
**After the card (Dec 9; [decision](../decisions/2026-12-09-back-to-tower-card.md)):** with `?report`, each loading card's going
(the street's, or a building's opened straight into) starts a watch of its own (`CardWatch`, frame-report.ts): its longest 5 frames
and how many went over 50 ms in the next `AFTER_CARD_MS` (10 s), and every shader program the page linked after it (`watchPrograms`
wraps `linkProgram`, only with `?report`). The panel's "After the card" lines (the last two cards; `data-tfr-after-programs`) and
`__townReport().cards`. On Windows a program's first use compiles HLSL (ANGLE on D3D11): a software GPU never shows that stall.
**The GPU meter (Dec 6; [decision](../decisions/2026-12-06-town-gpu-meter.md)):** with `?report` only, `GpuGauge` (`frame-report.ts`, called from `paint-gl.ts` `frame` and `done` through `REC`) sets a fence after each frame and reads it at the next frame's start without waiting, and where the browser offers `EXT_disjoint_timer_query_webgl2` times each frame on the GPU (at most 4 queries in flight, a disjoint's results dropped). The panel's line: "GPU N ms a frame · busy at the next frame P%" (or "GPU time not offered · busy at the next frame P%": one short line, a phone's panel being at its full height, Dec 7; `data-tfr-gpu-busy`). `scripts/town-render-pass.mjs` takes `dpr=` and reports `gpu` per run.
**Waiting vs stalls (Nov 27; [decision](../decisions/2026-11-27-town-hitches-2.md)):** the panel splits "outside our code" into **waiting for the screen** (idle until the next refresh) and **stalls** (past it), worked out at the summary (`splitParts`), and adds the browser's long animation frames (`watchLongFrames`: other scripts by what ran them, style and layout; Chrome and Edge). **A busy town:** newcomers' tags are painted between frames (`queueTags`, an idle callback; one new tag a frame at most), chat lines render once (TownChat's `lineEls`). `@perf` "Chess Town busy": 55 others and a line every 250 ms against an empty town. **Squeezed:** a mouse device's box under `narrowAspect` (0.45) pauses under "Make the window wider to keep playing" (e2e `town-desktop.spec.ts`, "squeezed too narrow").
**Rooms (Nov 11):** a room's own loop (`shops/ShopRoom.tsx`) records into the same run, its parts under the town's names (ceiling and what's past the walls: sky; floor: ground; sorting: placing; pieces and the fight's set: props; you, the boss, everyone else; glows and darks: lights; tags and bubbles: labels; the card: chips), each frame marked "in a room"; from a home's Go in until the room's black lifts the frames are "going in", from Go out until the town's zoom ends "going out" (`REC.door`, set by `TownScreen`). Two columns more: **Room** and **In/out** (Walk, Turn and Load are the town's own frames); a room's first frame is recorded with the wait before it (the room's art painting behind the black on a first visit), not dropped as a pause. The pill's seconds come from the recorder (`FrameRec.onSec`), so they count on inside a room too (Nov 11: they were set by the town's loop alone, and Eric saw the report "pausing" as he went in). Tests: the same unit file, "rooms, and going in and out"; `e2e/shop.spec.ts`, "?fps in a room" and "a room's report records while walking".
**The loading screen (Nov 11; [decision](../decisions/2026-11-11-town-loading.md)):** the street town opens on "Loading Chess Town…"
(`.town-loading`, the boss loading card's look, its bar real progress; under the bar, what's loading (Nov 14, Eric: "what happened to it
showing what it's downloading?"; Dec 8: "make it a smoother load bar and add more lines of what's actually being loaded";
[decision](../decisions/2026-12-08-town-load-bar.md)): `town/load-steps.ts` lists the load's pieces in order (`LOAD_3D`, the old renderer's
`LOAD_OLD`), each a real step with its line ("Loading Meadow Street West…", "Writing the name tags…", "Sending the pictures to the graphics
card…", "Compiling the walls and roofs…", "Drawing the first view…": about 45 in a 3D load) and its weight on the bar from its measured
time (`f.loadWeights`); a piece that knows how far it is moves the bar inside its share. The newest line shows under the three before it,
faded (`f.loadLinesShown`), the card a fixed size. The bar eases on the compositor (CSS transition), only up, full only when the town is
drawn. Each line and its time: `__townPaint().loadSteps`. `Town.tsx` `loadTown`, `LoadBar`, `f.loadSliceMs`). It loads every picture (`render.ts` `warm`; baked, below) and uploads them for good
(`paint-gl.ts` `keep`, `kept`: tallest first, the atlas made once as deep as they need; since Nov 28, phase 2, what the device makes itself
is on pages of its own with room to spare, and no page ever starts again). Then the frames start. Measured then, painted on the device, headless at 1x:
4.5 s (painting 4.3, uploading 0.2); slowed 4x: about 21 s. 10 kept pages, 12 in all (192 MB). After it, 30 s of walking and turning: 0 painted,
0 uploads, 0 resets. A building in and out uploads nothing of the town. **The labels too (Nov 25; [decision](../decisions/2026-11-25-town-hitches.md)):**
Eric's laptop's report showed 1,063 uploads in 15 s of walking, every worst frame one with uploads. The labels were made as they first
showed at each size: a home's name at each size it came to, a sign at each scale, a tag at each size, a cloud, a table clock's every second,
and the speech bubble every frame its speaker glided a fraction of a pixel. Now `askAhead` (render.ts, once its fonts are in or
have failed: `labelFonts`) asks the picture service for every home's name (one picture, made at 20 px and scaled to 12 to 20; two rows, outline and white), every sign once at its font's
own pixels (drawn `s` times over, nearest), everyone's tag (one, made at 12 px), the clouds and sun of every hour, the tables' pieces, the clock's
digits and the bubble's tail. The bubble is one picture a line (body, shadow and words), made ahead of its line, laid on whole device pixels.
A picture drawn in its own font is never drawn again when another font loads (tags, names, the WebGL text). What's left to make while
walking: someone arriving later (their tag's sizes, once) and a boss's new line (one picture). About 55 ms more on the loading screen;
one more atlas page at 1.25x, two at 3x (16 MB each). The town's 2D pictures are made in memory (`paint.ts`
`art2d`): uploading a GPU canvas waits for the GPU. Hooks: `__townPaint()`'s `loading`, `loadMs`, `loadPaintMs`, `atlas`. Tests:
`packages/app/test/town-atlas.test.ts`, `e2e/town-street-load.spec.ts` ("the town's loading screen…": walking, a full turn and zooming
in and out after it upload nothing, on a first visit and a second, Nov 25). **The lights too (Nov 26; [decision](../decisions/2026-11-26-town-lights-uploads.md)):**
Eric's laptop at night: 1,211 uploads in 16.7 s of walking; every lit window's, front's, side's and lamp's glow was baked and uploaded as it
first shone (the guard walked by day, when none shine). Now the loading screen bakes every glow, whatever the sky (`plan`'s "glow:" jobs),
each glow's pieces on one sheet 2 px apart (`paint-jobs.ts` `glowPixels`, `GLOW_GAP`; drawn with a source rectangle: `light`, `lightT`),
as the build baked them (the manifest's `glows`, since Nov 28); the pawns' crate items are waited for
(no time cap, Nov 28) and kept; the sky's sun and clouds are kept for every look. Headless at night, 30 s of walking: 1,145 uploads → 3
(the bosses' bubbles). Load: about +0.4 s on a first visit at 1x, +0.75 s at 4x; +0.07 / +0.2 s on a later one; 14 atlas pages. A glow's lit
pixels (`litOf`, the tests' `lightAt`) are worked out when first asked for. The guard spec walks across the town at `?sky=night&crowd=12`.
**Baked by the build, loaded as files (Nov 28, phase 1; decisions: [the bake](../decisions/2026-11-28-town-bake.md), [the load](../decisions/2026-11-28-town-load-baked.md), [no painting on the device](../decisions/2026-11-28-town-no-device-painting.md)):**
the pictures' list is its own module, `town/pictures.ts` (`townWants`), and `npm run build` paints it in Node (`scripts/bake-town.ts`, `town/bake.ts`, `town/paint-jobs.ts`; by
hand `npx tsx scripts/bake-town.ts`, which prints each file's cost) into `/town-pictures/`: a PNG a district's page (phase 4, below; until Nov 29 a page a home, a street's row, the park…) and a
sidekick's frames (`.player` / `.admin` what one town alone draws), `manifest.<hash>.json` (`town/manifest.ts`), `order.json`. The
pages are packed as the atlas packs (`paint.ts` `ATLAS`: 2048 px, 2 px padding, a picture over 1024 px alone; `keep-pictures.ts` `packPictures`). The
sidekicks' frames (phase 1c) are cut from their sheets (`town/sidekicks/<name>.png`, `scripts/bake-sidekicks.ts`), each a padded picture of its own,
`sidekick:<sheet>:<animation>#<frame>`, by the sheet's name in `SIDEKICK_SHEETS` (so Rivet, whose art's id is another, shows in an admin's town).
**Every visit loads them, and nothing else can make them** (`town/baked.ts`, `loadTown`): the manifest by the name the build hands the app
(`__TOWN_PICTURES__`), its town's pages fetched (`town/baked-files.ts`), decoded off the main thread, each picture a stand-in canvas by name (`takeBaked`,
`plan`), each page uploaded whole onto the atlas's layers (`adopt`, `FileRoom`); frame counts and tops from the manifest. A stand-in is empty until
something reads it (its 2D context: hit tests, statue masks; a 2D context drawing from it: the chips' and the large map's faces, `cutBeforeDraw`); what
the town reads later (each home's and park thing's first frame, each boss's and sidekick's) is cut under the card. **Memory:** once uploaded the decoded
pages are let go (`Baked.release`), and a stand-in read after that gets its pixels back from the GPU (`Painter.read`). **A lost context:** the loading
card comes back up (nothing is brought in while it's lost), the files that were on the GPU and the reach's full pages are fetched again (`Baked.load`, `Districts.first`) and everything is uploaded as on the loading screen (`restoreTown`, `onGpu`), then it draws.
**No time caps:** the labels' fonts, the pawns' crate items and the rides are each waited for until in or failed; only nothing arriving for `stallMs`
(15 s, the page showing) ends a wait (`settledOrStalled`; said once, `reportTownLate`, `TOWN_LOAD_LATE`). **A file that fails** is asked for again twice
(`TOWN_PICTURES.retryMs`); then, or with no byte for `stallMs`, the box says "The town didn't load. Please retry." with Retry, said once
(`reportBakedFallback`, `TOWN_BAKED_FALLBACK`): never a half town. The service worker keeps the files across versions (`sw-template.js` `TOWN_FILE`). Home
fetches them when idle (`fetchTownAhead`: by the names the build hands it, `__TOWN_PAGES__`; only while home shows no queue; once its worker answers the
page; each file once a page; not on `saveData` or `homeFetchNotOn`'s slow connections). The dev server bakes when the town first asks. Measured (phase
1c, a player's town on the slowed phone, before → after): the tap to the first frame 4.9 to 5.2 s → 4.0 to 5.2 s, a first visit as a later one; our frame 15.0 → 15.0 ms; decoded pages 144.5 MB → 0, canvases 57.6 → 54.2 MB, textures 251.7 MB as before (454 → 306 MB in all). Hooks: `__townPaint().pictures` (`baked`, `files`, `bytes`, `open`), `__townPictureSum()` (`gpu`:
what the atlas holds; `(true)`: each picture's hash). Tests: `town-bake.test.ts`, `town-baked.test.ts`, `sw-versions.test.ts`, `e2e/town-street-load.spec.ts`
("the town loads the build's baked pictures…", "home fetches…", "the town's loading screen…": a lost context), `e2e/perf.spec.ts` ("a first visit and a second…").
**Warm before it shows (Nov 28; [decision](../decisions/2026-11-28-town-load-smooth.md)):** the loading screen keeps every rider's frames and trail
marks (`Rider.pictures`; "ride frame", "ride trail" in the report), then draws `loadWarmFrames` (3) frames under the card, each waited for on the GPU
(`settle`), until 3 in a row take under `loadWarmSmoothMs`; no time cap (Eric, Nov 28: "load the town first so it doesn't lag"; only a device slow with
everything loaded lifts after `loadWarmMaxFrames`). Hook: `__townPaint()`'s `warmMs`. Test: `@perf` "Chess Town busy" (you ride the Chirp: its first
walk uploads nothing).
**The music is no step (Nov 14; [decision](../decisions/2026-11-14-town-load-fast.md)):** until Nov 14 every boss theme was fetched from the
bar's start beside the painting, and "Loading music…" waited up to 3 s more once the town was built (Nov 12, [decision](../decisions/2026-11-12-music-mono-preload.md));
at 44 MB (stereo 192 kbps) Eric found the town "taking forever". Now `preloadMusic` starts `MUSIC.townPreloadAfterMs` (2 s) after the first
frame, in the background, one piece at a time at low priority, and fetches only the town's own (its theme and solos): a boss's theme is
fetched as you challenge him (Eric, Nov 29, [decision](../decisions/2026-11-29-music-on-challenge.md)). The service worker
keeps the music in a cache of its own across deploys (`brc-music`, `MUSIC_HASHES` in `sw-template.js`). Music or Sound off: nothing fetched.
Test: `e2e/town-street-load.spec.ts` ("the town's first frame doesn't wait for the music": every piece held unanswered, the first frame drawn, then
one piece at a time).
**The town's own theme (Nov 15; [decision](../decisions/2026-11-15-town-music.md)):** at the same moment, `townMusic(true)` (music.ts):
its theme (themes.json's `town`, `town-loop.mp3`, 2:59) is fetched first and plays once decoded, then its two piano solos' bytes, then the
bosses' (fetched only). In memory: the theme while the town is open (~69 MB decoded), and at most one solo (~16 MB), decoded
`TOWN_MUSIC.aheadS + decodeS` (150 s) before it plays and let go once it has rung out; not decoded in time, one more pass. It loops in the street and in buildings with no theme of their own; now and then a solo
(`TOWN_MUSIC.order`: a, b, a…) plays instead of the next pass, the theme back from its top as it ends, all joins on the audio clock.
**When (Nov 16; [decision](../decisions/2026-11-16-town-solos.md)):** rolled each time it starts: with `earlyChance` (0.33) it starts
partway in at one of `earlyEntries` (bar 77 or bar 61, fading in over `earlyFadeS`), its first solo 0:37 or 1:07 in (decoded at once);
otherwise from its top, the first solo `firstPasses` (1) pass in, at 2:59. After each solo, 1 or 2 passes at random (`passesAfterSolo`).
The `?townsolo` test switch makes every start the early one at bar 77 (log `music:town:entry:<s>`, then `music:town:solo:<id>`). A challenge's splash or a battle takes over (a boss's room too, only with `ROOM_BOSS_MUSIC` on: off since Nov 23, so it carries on inside every building); out of the room it comes back from its top. The town
closing (Town.tsx's cleanup, the Hidden Boss's summoning) ends it and lets its pieces go. Tests: `packages/app/test/music.test.ts`
("the town's own theme", its "in memory" block), the e2e above (the theme first, its source started in the street).

**One roof painting a building, the darker step in the shader (Nov 28, phase 3; [decision](../decisions/2026-11-28-town-roofs-one-texture.md)):** each roof face is painted once (`box-draw.ts` `roofCuts`: a flat face at its one step, the others at the base; a building's faces on one sheet, `roof:<box>/0`), and no wall comes a second time a step darker. The light's step is taken as a picture is drawn: `ctx.step` (`paint.ts`; -1 a wall turned from the light or a slope in shade, 1 a lit slope), worked out in the shader to the ramp's own color (`paint-gl.ts` `stepLevel`, `kit/bake.ts` `rampOf`). A slope's step is the camera's quarter's (`render.ts` `drawRoof`), the two blended through a turn; a face too foreshortened for one affine is drawn as two halves of its one picture, cut along its diagonal (`halves`, `ctx.drawPoly`).
Against the paintings it replaces: every roof texel the same but a slope's ink edge, which takes its face's step (9 of 255 at most); the darker walls the same but 0.6% of their texels, 1 level off. Measured (a player's town, before → after; headless, the phone slowed 4x, runs taken in turn): baked pixels 29.9 M → 14.3 M (roofs 10.6 → 1.4, darker copies 6.5 → 0); the files 2.50 → 1.22 MB; pictures 3,125 → 2,405 on 10 → 6 atlas pages (14 → 10 with the text's, the looks' and the spare: 224 → 160 MB of textures); tap to the first frame 5.3 → about 4.1 s on the slowed phone (a first visit 4.2 to 5.2, a later one 3.8 to 4.1), 2.1 s on a computer as before; our frame walking 10.8 → 10.5 ms (a computer 3.2 → 3.1); the bake 15.7 → 10.0 s. In software WebGL (the tests' renderer) the shader's step costs every textured pixel a little: the whole frame 59 → 62 ms on the computer's size; a GPU's cost isn't measured here (`/town?report`). Tests: `town-kit.test.ts` ("one roof painting a building…", "…worked out in the shader…", "…two halves…"), `town-bake.test.ts`, `e2e/town-fixed.spec.ts` ("a front seen at a slant…": the GPU's own pixels), `e2e/town-street.spec.ts` (the town's pictures on 7 atlas pages at most).
**Only what's near: the grid (Nov 28, phase 4's first job; [decision](../decisions/2026-11-28-town-only-whats-near.md); `town/grid.ts`):** what stands still (each box, each home's and prop's item, each box's sides, back and roof) is listed once in a grid of `gridCell` (6) squares, a box's items where their box is. A frame asks for the cells within the camera's reach (the rim and 4 squares past it ahead, `rimX` times that across, nothing wholly behind) and plans, places and sorts only those (`render.ts` `planBoxes`, `drawThings`, `place`; the bosses and the people are always on the list); what leaves the reach comes off it, its plan switched off. The sight lines join two windows and clear the last two (`seenEither`), never every square. Still walking the places each frame: the edge chips and the homes' names (16).
Measured (a player's town, runs taken in turn, before → after; `?report` on one walk): our frame 11.5 → 11.1 ms on the slowed phone (placing and sorting 2.96 → 2.85) and 2.8 → 3.0 on a computer (0.65 → 0.77; the ground, untouched, read 0.82 → 0.88 in the same runs); the tap to the first frame 4.3 → 4.0 s and 2.3 → 2.3 s. At the start a phone plans 123 of 188 boxes and places 679 of 1,020 things (before: all). The ground isn't on the GPU: 2.9 ms of the slowed phone's frame (0.8 on a computer), bounded by the rim. Districts, far copies and the doubled test plan are jobs to come: [town-districts.md](../ideas/town-districts.md). Hook: `__townGrid()` (`missed`: what a walk over the whole town would draw that the grid left out; none, ever). Tests: `town-grid.test.ts`, `town-rows.test.ts` ("the sight lines touch only what's in reach"), `e2e/town-street.spec.ts` ("only what's near").
**By district, with far copies: the bake (Nov 29, phase 4, job B; [decision](../decisions/2026-11-29-town-districts-bake.md); `town/districts.ts`):** `street-plan.json` `districts` names 12 pieces of the plan (west, middle and east of Meadow Street, South Street, the park and the Colosseum; every square in exactly one). The bake files a picture under the one district that draws it (`pictures.ts` `Want.at`: a home's lot, a prop's square, so a street's row is cut at the district lines), or under `common` when several do (one page there, `shared`), as for the sidekicks (a page each); so a district's files and `common`'s are all it draws. A district's pictures are one full page (`full.<district>`; what only a player's or an admin's town draws there, a page of its own), so adding a building usually changes its district's file and no other (one whose wall has another district's wall's pixels moves that wall to `common`). Each district's pictures come again at half size on its far copies (`far.<district>`, one file a district and its towns: a pixel the mean of the 2 x 2 of the picture's premultiplied pixels; none for `common`).
Manifest v4 (`manifest.ts`): each file's `district` and `far`, each picture's far copy and place there, the `start` district. Measured (a player's town, main → now; the slowed phone, eight loads each, taken in turn): 48 → 36 files, 1.22 → 1.26 MB, 6 atlas pages as before; fetching and decoding 0.65 → 0.58 s (0.49 to 0.91 → 0.50 to 0.73), the tap to the first frame 3.7 → 3.6 s (3.4 to 4.0 both); its 20 far copies, 0.79 MB, on the server (27 and 1.05 MB for both towns); its start, `common` and the rest from afar 36 files, 6.2 of 14.3 M pixels, 1.03 MB. The bake prints a line a district. Tests: `town-bake.test.ts` ("the districts", "the far copies").
**By district: the load (Nov 29, phase 4, job C; [decision](../decisions/2026-11-29-town-loads-by-district.md); `town/district-load.ts`):** the loading card waits for `common`'s pages, the full page of every district within the camera's reach of where you stand (`render.ts` `reachAll`: any heading, any zoom step; `TOWN_PICTURES.fullAhead` 6 squares more, which also covers a lot across its district's line) and the far copy of every other (`Districts.first`): never a district with nothing. After it, between frames (`tick`, in the picture service's slice): the nearest district not in full is fetched, decoded off the main thread and uploaded a strip of `TOWN_PICTURES.strip` (64) rows at a time, one strip at least a slice in the service's one `kept` (`paint-gl.ts` `adopt`, `fileUp`), drawn from once all of it is up; with no room on the town's atlas pages (`atlasPages` 6, as before; `FileRoom`: shelves that split and rejoin) the farthest district's page goes, its far copy up first (in that page's place, at once, where there's no room beside it), only one out of reach and `swapGap` 4 squares farther. It aims at where the camera is going (a chip's or the map's glide: nearest there first; what goes is out of reach of both), and a box grown looks again at once. The painter draws a picture's full page where it's on the GPU, else its far copy stretched (`uvOf`: its texels as w/2); nothing in reach is drawn at half size or less on a phone or a computer (2x to 8x at your feet), so the far copy is never picked for size. What a 2D context reads wherever you stand: each place's face is `common`'s (`pictures.ts` `faceArt`), each place's top row the manifest's (`rows`, v5), a park thing's tap mask from whichever copy is in, cut again from its full page as that comes (`cutAfar`).
**Today nothing changes for a visit:** the town is 54 squares and the reach 24 to 29 on a phone, 32 to 46 on a computer, so every district is in reach from the start and almost anywhere, and the card loads the same 36 files; home still fetches the full pages only. It takes hold when the town outgrows the reach (measured: "The town doubled", below). Room (`FileRoom`, tallest first, rows to the last shelf): a player's 36 files 10,859 of 6 layers' 12,288 rows, an admin's 37 files 11,788 (96%: its next building may take a 7th layer, 16 MB, still under the card); with every far copy too, 7 and 8 layers. Test switches: `?townat=c,r`, `?townreach=N`, `?townpages=N`. Measured (a player's town, main → now, runs in turn): tap to first frame 4.1 → 4.1 s slowed phone (3.7 to 4.7 both), 2.2 → 2.2 s computer; our frame on three laps of the town 10.2 → 10.1 ms and 2.6 → 2.7; 10 atlas pages (160 MB), 6 the town's, as before. With the reach taken as 4 squares from the south-west corner: 6 districts in full and 6 from afar under the card (1.15 MB against 1.24, 5 pages), 5 more in over the next seconds, about 220 strips in 0.5 s between frames, our frame 10.2 to 10.8 ms, no upload inside one; a slice with a strip 4.7 to 5.1 ms on average and 9.8 at most (15.8 when a slice could take two, before Nov 29's review). Hook: `__townPaint().districts`, `.atlas.town`. Tests: `town-districts.test.ts`, `town-baked.test.ts` ("by district", `FileRoom`), `town-bake.test.ts` (faces, rows), `e2e/town-street.spec.ts` ("by district").
**The picture service (Nov 28, phase 2; [decision](../decisions/2026-11-28-town-picture-service.md); `town/picture-service.ts`):** the one door for what the device still makes (tags, names, bubbles, signs, pawns, outfits, rides, the sky, the statues' close-ups and quotes). The frame only asks (`svc.ask(group, key, stamp, make)`: the picture if it's ready, else null, and it's left out); a slice between frames makes and uploads (`pump`, `feel.ts` `picSliceMs` 3 ms, after every frame that leaves it work; under the loading card until nothing waits). A job in steps (the statues' close-ups, asked for on the loading screen so all of it runs under the card) takes a step and goes to the back of the queue. A `make` that throws fails alone: left out, reported once (`town-picture:<what>`, problems.ts), made again when its stamp changes or, if it isn't held, about a second later while it's still asked for (`RETRY_TICKS`); a boss whose next line's bubble failed gives that line up and says another (`world.ts` `lineBubble`). Whoever leaves the town takes their pictures with them, in the same step that marks them gone (here-net.ts `applyHere`, then `Town.tsx` `others`: `render.ts` `forgetTags`, a tag by name and kind, and `forgetLook`, unless someone here shares it), so the text's pages hold only who's here: room for about 127 names at once on a phone and 105 on a 1x screen (counted Nov 28; the server shows 100 others at most), and no emptied shelf is given back. Under the loading card the load fails (Retry) only for a picture the service holds for good (a sign, a home's name, a pawn, the sky), never for someone's tag, look or line, or a close-up. The painter uploads nothing as it draws and makes no picture of its own (its text and shadowed-fill canvases are gone), so a picture that didn't come through the door isn't drawn. The text and the looks have atlas pages of their own (`PIC_GROUP`, `picRoom`): a full group lets go the pictures least lately asked for (never one held, or asked for in this frame or the last) whose shelf would take the new one (`fits`: a freed place keeps its shelf's height), one round of up to 4 a try; a place freed is the next picture's, cleared first, its padding too. One no shelf takes waits, and nothing is let go for it (a shelf is never given back). A boss's next line is picked ahead, in the tick (`world.ts` `pickLines`: the draw takes none of the town's random numbers), and it talks once its bubble is made (`lineReady`). `planBoxes` paints nothing ahead any more (every roof and wall is the build's), and a roof or glow that isn't baked is an error on the loading screen, not a picture made in a frame. Text is one picture a name from a pixel ratio of 1.5 (`picOneSizeFrom`); a 1x screen keeps a picture a size (scaled down there, small text goes dim); while a label's picture isn't made yet (the pixel ratio just changed), the nearest size that is gets drawn. Measured (slowed phone): text 8.67 M pixels → 1.29 M, the atlas 15 pages → 14. Hooks read what's made and ask for nothing (`tags.ts` `tagMade`; Nov 29: `__townHere` asking for the last frame's tags made a leaver's again after `forgetTags`, for good): `__townPaint()`'s `service` and `atlas.groups`, `__townTags()`'s `size` and `made`, `__townNames()`, `__townCam()`'s `speechWanted` and `speechBubble`, `__townPadding()` (the texels round reused places that aren't clear: none); the report's "Between frames" count. Tests: `test/town-picture-service.test.ts`; e2e town-street ("a boss's line starts with its bubble there", the loading screen's roam), `@perf` "Chess Town busy".

**Render pass (Dec 6; [decision](../decisions/2026-12-06-town-render-pass.md)):** neon's outside review of how the town draws, each
finding measured and fixed where real with no pixel of the still scene changed. The vertex buffer is written on from where the last draw
left off and orphaned when full (`paint-gl.ts` `vboRoom`); a flush runs the shader's soft build only from its first soft draw to its last
(`drawRange`); a night's light layer is cleared whole (`PaintLayer.clear`) and what's drawn after the lights is checked against their union
first; each box's world points and normals are worked out once (`boxes.ts` `preOf`); the camera's view only when its zoom step or size
changes (`setView`'s `setsKey`); the ground's bytes only when the sight lines change (`sqGen`); the haze is drawn in the ground's clip; a
whole ellipse's cosines come from a table; the frame's picture asks make no closure when the picture is there (`PictureService.touch`); a
home's tap reads a mask made on the loading screen. Measured (`scripts/town-render-pass.mjs`, one walk, before and after taken in turn,
three pairs, medians; this machine's speed drifts by 20% over an hour, so only runs taken in turn compare): our frame on the slowed phone
15.9 → 13.1 ms by day and 16.8 → 16.4 at night (within the runs' spread), on a 1360 x 948 window at CPU 2x 7.5 → 6.8 and 8.7 → 8.4; the
GPU process 4 to 6% less a frame. Headless WebGL is software here (SwiftShader, with 4x multisampling), and it sets the frame rate here. **Pixel changes, as
switches only** (anyone's, read once as the page opens; test-switches.ts `drawAsked`): `?opaque` (no alpha), `?msaa=0`, `?dpr=1.5`,
`?lighthalf` (the light layer at half resolution) and `?snowcap=N`. Stills build against build: `scripts/town-render-stills.mjs`.

## The feel: `town/feel.ts`

Every number that shapes how it feels is in `TOWN_FEEL`, one line each: the walk (90 ms a square, the hobble), the rides' feet and shadows, the camera
sets, the zoom, the camera's follow and glide, the drag, the haze, the clouds' parallax, how often bosses roam and talk,
how often bots walk, the sizes, the names, the sky's hours and its four looks' colors, the lights at dusk and night (`lightsAt`, their glow's bands, the flicker), the rim line. The earlier value is
noted wherever a slice changed one.

- **The Hidden Boss's child's room (Nov 12, a mockup; since Nov 13 the Walk-up's top floor: "The Walk-up" above).** A 12 x 12 room (`shops/recluse-art.ts`: oak boards
  and the window's sun baked into the floor, a braided rug, sailboat wallpaper, a rocket poster, the bed, the rocking horse, the little
  table) drawn by the real room: `loadRoomWith(key, def, art)` loads a room no home lists, and `ShopRoom`'s optional `fx` (`RoomFx`:
  figures sorted by row among the pieces and you, a pass over everything, `hideYou`) lets a caller draw its own scene; no `fx`, no
  change. The scene (`shops/recluse-scene.ts`): the child (age 9, `recluse-ages.ts` `RECLUSE_CHILD_SIT`) plays his 1956 game against
  himself on a board on the floor (`shops/recluse-game.ts`, stored squares, no engine; the last move tinted, a fade back to the start),
  and the summoning with four stand-in pawns. Times: `feel.ts` `HIDDEN_ROOM_FEEL`. Seen only on the dev server,
  `/hidden-room-preview.html` (`src/dev/hidden-room-preview.tsx`; `?t=`, `?summon=`, `?ui=0`). Test: `test/recluse-room.test.ts`.
  [2026-11-12-hidden-boss-room-mockup.md](../decisions/2026-11-12-hidden-boss-room-mockup.md).
  **Round 2 (Nov 13):** 9 x 9 (about half the floor), everything brought in (the bed's foot just onto the rug, the sun's panes across the
  rug), the door at the front's east end; a 1.15-square board. He plays Black seated (a lean, a short reach) and walks round for every
  White move, kneeling beside the board on the piece's side (`recluse-game.ts` `stepsOf`, `walkPath`; `recluse-ages.ts` `PLAY_POSES`:
  standing, walking, kneeling, from the front and behind); the game takes about 14 minutes. In this room only, each side wall is one
  surface (`sideWallGrid`, the scene's `drawSideWalls`: about 70 affine strips a wall, the layout's side squares solid blanks);
  `?walls=cards` shows round 1's cards; `__hiddenSeek(ms)` jumps the game for stills.
  [2026-11-13-hidden-boss-room-r2.md](../decisions/2026-11-13-hidden-boss-room-r2.md).
  **Round 3 (Nov 13):** the board sideways (White's rank 1 on our left, the a-file farthest). For every half-move he walks round
  behind the board (never between us and it) to that color's side and sits back on his heels centered on it, side on to us; to play
  he comes up on his knees and leans in (`recluse-ages.ts` `RECLUSE_CHILD_SIDE`, `SIDE_POSES`: five leans, four dips toward us, a
  4-step side walk; mirrored for Black's side), shuffling up to a quarter square toward the move's files and back. `recluse-scene.ts`
  `leanFor` picks each move's pose so his reach is short; his arm is two fixed lengths jointed at the elbow (`drawArm`), longer only
  when straight; the test holds every move under half again his arm (worst about 1.07; on screen 1.08 computer, 1.13 phone).
  [2026-11-13-hidden-boss-room-r3.md](../decisions/2026-11-13-hidden-boss-room-r3.md).

## Adding a home

1. Draw it in `town/houses/<boss>.ts` like the others (the game's pixel art: `characters/sprite.ts` parts and frames,
   painted with `houses/kit.ts`), about 144 × 120 pixels standing on its foot (a landmark may stand bigger: Hollow Peak
   is taller, Alfil's Pyramid is 208 × 160), with a blank sign board (`signBoard`) and
   an `idle` of a few frames. Export the `Character` and its sign's face (`signFace`).
2. Add it to `HOUSES` in `houses/index.ts`, its boss's sprite to `BOSS_ART` and the box round its head to `BOSS_FACE` in
   `render.ts`, and a `Home` to `HOMES` in `world.ts` (its id, its boss's name, its name, its chip color and its plot's
   middle square, clear of the Colosseum's ground and about 8 to 10 squares from its neighbors).
3. Look at it at real size and at 2× (`npm run preview:characters -- <dir> extra=packages/app/src/town/houses/<boss>.ts
   only=house-<boss> looks=none`), and in the square.

## Files

- `packages/app/src/town/`: `TownPage.tsx` (the lazy load, and on a computer the frame round it), `Town.tsx` (the screen, the loop, input, chips, cards, the sky's
  clock, the statues' close-up, the backend and its fallbacks), `press.ts` (a finger as a button), `camera.ts`, `world.ts`, `render.ts`, the street town's `street.ts`, `turn.ts`, `boxes.ts`, `box-draw.ts` (and the art's `town-kit.ts`, `buildings.ts`, `home-boxes.ts`, `dressing.ts`), `paint.ts` (the drawing layer; Canvas 2D),
  `paint-gl.ts` (its WebGL 2 backend), `picture-service.ts` (the one door for the pictures the device makes), `you-look.ts`, `rides.ts`, `ride-cells.ts` (the rides' views measured, generated), `sky.ts`, `sky-draw.ts`, `sign-font.ts`, `feel.ts`, `town.css`, `chat.ts`, `TownChat.tsx` and `town-chat.css` (the chat log), `houses/`
  (one file per home, fourteen in all, the Colosseum's `coliseum.ts`, the park's `park.ts`, the kit of shared pieces and the index),
  `sidekick-sheets.ts` and `sidekicks/*.png` (the sidekicks' baked frames, generated), `CardIcons.tsx` (the card's crossed swords and
  rating bars, inline SVG), `shops/` (inside a shop: `shops.ts` which homes and the crate's words and the buy stub, `room.ts` the room's
  walking, `ShopRoom.tsx` the room's loop, `room-kit.ts` what it hands an intro or a scene, `intro-fx/` each boss's own intro's part in its room, the scenes (`grex-crew-scene.ts`, `ginger-elves-scene.ts`, `boingo-claw.ts`, `birdie-flaps.ts`, `chandy-water.ts`, `zebra-people.ts`), `babur-art.ts` and `puddles-art.ts` the rooms' art; the Walk-up's: `houses/recluse.ts`, `shops/recluse-stairs-art.ts`,
  `recluse-art.ts`, `recluse-scene.ts`, `recluse-game.ts`).
- The sidekicks' art: `packages/app/src/characters/sidekicks/<boss>.ts` (one `Character` each, `sidekick-<boss>`, copied
  as drawn from `claude/boss-art`), baked by `scripts/bake-sidekicks.ts` (`npx tsx scripts/bake-sidekicks.ts`).
- References: `docs/mockups/town-square/` (the prototype Eric tested, and the pictures for the homes: Eric's for the
  igloo, the peak and the meadow, his suggestions for seven more). Alfil's Pyramid has no picture: it's our design.

## Tests

- **A test's walk or arrow step needs a square no bot stands on (Nov 25):** the bots pick spots in columns 14 to 29, rows 21 to 34
  (world.ts `freeSpot`). A bot standing on the square claims it (`taken`), so a step onto it waits as long as the bot stays, sometimes
  over a minute. Walk and step outside that area, as town-controls' minimap test does since Nov 25
  ([2026-11-25-town-arrowstep-bots.md](../decisions/2026-11-25-town-arrowstep-bots.md)).
- **Tapping in the street town from a spec (Nov 13):** `tapInTown(page, kind, id, card)` in `e2e/helpers.ts` opens a figure's or a
  place's card. It waits until the view holds still over 3 drawn frames (`townTapPoint`), glides there once if the target is off the screen
  or covered, and taps with the press and release together (`quickTap`). Read a point mid-glide, or a separate `page.mouse.click`, and
  the tap fails on CI's software WebGL ([2026-11-13-street-town-taps-on-ci.md](../decisions/2026-11-13-street-town-taps-on-ci.md)).
  Since Nov 14 the tap lands on the frame its point was read from: `townTap` holds the town's frames (`__townHold`) in the frame
  `townTapPoint` reads the point, taps, and lets them go, so a figure walking about (Big Boy by his crib, a bot) can't move off it
  first. `__townAt`'s points keep 2 px of room on their target (`clearAt`): a point on the edge of what's clear became your pawn once the
  tap was rounded to a whole pixel. A tap on a town figure or place from a spec goes through `townTap` or `tapInTown`, never its own
  `__townAt` and click ([2026-11-14-flaky-round4.md](../decisions/2026-11-14-flaky-round4.md)). Since Nov 16 its first try at a target
  with a glide to fall back on gives up after 6 drawn frames without a tap point (it was 3 s, mostly spent on homes off the screen), and
  a signed-in spec signs in before the town first opens, not after a guest's load
  ([2026-11-16-town-tap-speed.md](../decisions/2026-11-16-town-tap-speed.md)). On the tests' software WebGL a town load takes 5 to 9 s
  and every round trip to a page with a town waits on its frames: open a town only where the test needs it.
- `e2e/shop.spec.ts` (Nov 2, inside a shop; phone and computer): Babur's card's "Go in", inside zoomed out (+ and − switch to Close and back), a tap
  on the Shopkeeper walks you up and its card's Talk opens "Babur's Boss Crate" (the price line, Balloon Pup, what you have, both buys
  greyed with nothing to pay), the header saying "Babur's Circus", then the view dragged back to the door, "Go out" and you're outside
  at the tent's door ("Town square" again); Puddles' greenhouse: Drizzle's crate with Puddles's Mower, and the back button takes you out.
  Round 2: an admin's test grants and both buys, the counts following and the card not growing (shop.md, "Boss tokens"); since Nov 2 the
  crates bought go into the inventory and are opened there with the usual strip. Nov 2: the home card's "Go in" alone; the chat's tone
  in each room (Babur's by day outside, Puddles' by night); a drag inside follows the finger as the town's, a finger and a mouse. Unit:
  `packages/app/test/shop-room.test.ts` (both rooms' walls, counter, pieces and pond solid, the way out, every free square reachable,
  the talk squares and where a tap on the Shopkeeper sends you; the crates' words; a way's button needing its price; the buy going
  to the server).
- **The street town's specs run on WebGL** (Nov 6; town-street, town-rows, town-fixed, town-controls, once each): their pixel reads
  work because a WebGL canvas's `getContext("2d")` gives the last frame's pixels under the test switches (Town.tsx's `shim`).
  Headless WebGL is software (SwiftShader, about 14 to 20 fps), so their timeouts are longer. Today's town's `?gl=1` and its
  CI jobs are retired.

- `e2e/town-desktop.spec.ts` (Oct 29, the town on a computer): at 1280 × 800, 1440 × 900 and 1920 × 1080 the town's box is home's `.fd-center`
  (within a pixel), the menu and the right column are home's with the global chat showing, Chess Town is marked, no bar (Nov 7): the chat icon
  and the gear centered in the right column's slot under TOWN, the world fills the box, the buttons keep
  their corner and the chat box its place, the chips and an open card are inside the box and the page doesn't scroll; the side menu's Main menu and
  Chess Town go home and back; the four pages open over the town (Nov 22) and close back to the same town, your square kept and no goodbye
  sent, Home still asking to leave; a phone's bar at 320 px holds back and home's six buttons at 40 px, and its Shop & crates and Play
  with friends open over the town and close back to it; the center column, the menu and the right column keep one box each while the town loads; a 900 × 700 mouse
  window has the whole screen and both icons at the right; and phones (390 × 844, 430 × 932) and tablets (768 × 1024, 1024 × 768 touch) have
  main's boxes (taken at 5e70aeed) for the screen, the bar, its four buttons, the world, the controls and the chat box, and no frame.
- `packages/app/test/town-camera.test.ts`: the projection (the focus in the middle column, wrapping both ways, a tap picks
  the square drawn there, far squares shrink, zooming out shows more rows, the phone / computer blend, a table's board
  fitting its picture on every row of the screen: never more than `tableBoardGrow` its foot's scale, unchanged where it
  always fit), the layout
  (fourteen homes 8 to 10 squares from their nearest neighbors, none near the start, the Colosseum's ground and the park
  clear, and the start south of it on the park's promenade), the walk around a home, and the eased steps meeting the even ones at the same speed.
- `packages/app/test/town-rides.test.ts` (Oct 31, rides; Nov 1, sizes; Nov 1, every boss's with views and trails): every ride item
  has its drawing (its name and line the drawing's) and its measured views, every drawing is a ride item; every ride has a
  back, a front and a trail inside the art's limits; the cells are each drawing as drawn now (the hash: run
  `npx tsx scripts/measure-rides.ts` after a change); every ride 0.75 by one default, Cheetah Shoes' speed 2; in each view a rider
  stands its ride's feet on the square's middle, its tag over the higher of the ride and its pawn, its times and lift the view's; from
  behind it carries the pawn without its face items; at a size, the ride scaled about its saddle, the pawn its size on it, the ride on
  the square (every view, and its trail mark); its idle on its own times, its move one cycle a step in its drawn shares, its trail on
  the mark's times; a walker's step progress and its view (side, back walking up, front walking down, kept standing); a step's time
  settable (the shoes: 45 ms); (Nov 1, rides lazy) the measured numbers are each drawing's (tile box, every view's frames, trail), and
  only `load.ts` imports a drawing, never statically; riders who look the same share one set of frames, freed by the last one out and by the town's close; a
  rider whose pictures don't come is forgotten, so the next one makes them again.
- `e2e/town.spec.ts`, "rides (Oct 31; Nov 1, every boss's)" (phone and desktop): wearing Riding Chirp, nothing is fetched for it but
  its drawing's chunk;
  standing, its idle frame after frame at 0.75; a tap on the square beside you walks you there, either way (the square read once the
  camera has settled, the bots standing still: Nov 1, the fix for main's flaky "beside you"); walking up, right, left and down: its
  back, its side facing each way and its front (watched every frame; back and front never mirrored), the idle of each view standing;
  its prints in all three directions and never the droplets, none once you stand; your tag over your head; test players on Moon's
  Ride and Cheetah Shoes drawn riding (the shoes' steps 100 ms), Moon's tag over it; with `?rideScale=1` your ride as drawn, your tap
  box as wide, the picture taller, your head higher, the tag over it; Cheetah Shoes worn, your step 45 ms.
- `e2e/town.spec.ts`, "rides lazy" (Nov 1, phone and desktop): Riding Chirp's chunk held back, you stand on foot in the box and under
  the tag your rider will have (`__townRide().you.coming`); let through, the ride appears there: the tap box and the tag unchanged.
- `packages/app/test/town-sky.test.ts`: which look shows when, the looks always adding up to 1 and blending over their
  half hour in order, `?sky=`, and the tint (none by day, softer at dawn than dusk, coolest and darkest at night).
- `packages/app/test/town-world.test.ts`: one pawn a square (a taken square ends you next to it, the end is always free
  tap after tap, a later claim gives way, three bots ring round one spot, a ring fills nearest first); the Colosseum (its
  ground solid and walked round, its apron open, a tap ends you at its gate and a crowd gathers on the apron).
- `packages/app/test/town-press.test.ts`: down presses, up on the same thing walks, a drag cancels, up elsewhere lets go.
- `packages/app/test/town-world.test.ts` also, the park (slice 6): in front of the gate, paving and grass, no home's roaming
  ground on it; ten tables, each solid with two stools facing each other; the fountain in its middle and the solid things
  walked round; a paved way from the plaza past the fountain to the gate, and every stool reachable; a tap on a table ends
  you on its nearer free stool, where you sit (both taken: beside it); bots sit now and then, a stool each.
- `packages/app/test/town-world.test.ts` also: the statues' squares (on the apron, in front of the ground's end columns,
  symmetric), their quotes word for word, a tap on one walks you there (or beside it), the bots never stop there.
- `packages/app/test/town-bots.test.ts` (Oct 27; Oct 28): the bot table (twenty, 600 to 2500 by 100, each rung once,
  names at most 10 characters, Glim (Hollow's) on top; the six pawns' names, rungs and one or two real crate items each; the
  fourteen sidekicks, one a boss, in the ladder's order, each sheet with idle, walk, sit and wave and its hash matching its
  sprite, so a sheet can't go stale), a sidekick's card line ("Hollow's sidekick"), Hollow's three lines in turn, a sidekick's
  animation (wave once after a tap, walk, sit), "<name> (bot)" everywhere, the walk to the nearest free table (your stool the nearer), sitting and
  when the game opens, calling it off, every table taken (no table; Play greyed) and one freeing, a held bot staying put, the
  bot waiting at a table, a seat in the address and back, and coming back to the table (the bot across, then wandering off).
  The turns (Oct 28): ten out, ten in the world all along, the ones out standing in the square; one sent home a minute,
  only on the minute; rounds of ten (every bot out once before any twice), never sent within 90 s of coming out; busy bots
  (held, seated, on their way to or from a game, near you, just out) passed over and still due, the held one next once
  free; the one home longest comes out next, as the other gets home, never the same; a sidekick to its boss's door and a
  pawn to the gate, fading out there over `botFadeMs`, and the next fading in at its own door and walking to the square;
  a bot going home held by its card and carrying on; one you play stays, and never goes while seated across from you.
  The testers' crowd (`addCrowd`: at most 100, named, wandering, not counted in the turns).
  `packages/app/test/town-bot-game.test.ts`: the game (its name and rating, the loading step before the vote, casual; a
  sidekick's face on its strip).
- `packages/app/test/town-lights.test.ts`: the park's lamps (8 to 12, solid, on paving, off every path, every square and
  stool still reached, a pawn and a half tall, lit glass with a halo and a pool), every home's and the Colosseum's light
  spots inside its picture and off its sign (Hollow's green window untouched, none near the statues), and when they shine
  (off at dawn and day, on at dusk and night, following the blend).
- `packages/app/test/town-chat.test.ts` (Oct 28; v2, v3 and v4 the same day): the line only you see (`tooSoonText`'s seconds rounded up, "1 second";
  `whisper`: gray system line, one at a time, gone after its time), the name palette (ten to twelve deep/light pairs, random picks, the
  device's number or a steady one, riding on the line) and the sky's tone (`townTone`: day, dawn, dusk ink and night white, flipping at 5:30 and 19:30,
  `?sky=`); the time's format (12-hour, no am/pm); the three modes (their
  order and cycle, always on, new messages and off; the icon's and the sheet's words; remembered on this device and read back after
  a reload, a stranger or a blocked storage meaning always on); **"Chat background"** (its words, off to begin with, remembered and read
  back after a reload, a stranger or a blocked storage meaning off, told to whoever shows it); **what each mode does** (always on never
  fades, after the wait or minutes on; new messages fades `fadeAfterMs` after a message, not before; typing in new messages, `talk`: every
  line and no fade until you finish, then the fade, the next burst only its own; `chatBlurs` over every mode, shown, typing and setting);
  **the history** (5 minutes and 100 lines, the server's and the device's numbers in one place; a line 4 minutes old still there and gone at
  5; the oldest dropped first past 100, the private lines counting; the next line's time timed after one goes to the cap); the log
  (the fade after `fadeAfterMs` and a message bringing the box back; always on showing every line, new messages the burst on show, off
  none; a tap bringing back every line, a poke while reading, the fade again, the next burst only its own; held; `say` from every kind; when
  it tells the screen); the stream pinned to its foot unless scrolled up (`Stick`:
  the "↓ new" count, back at the foot); the chatter table (every boss with a home: two lines, its kid one or two, all under 60
  characters, never the Hidden Boss, anyone but who spoke last, all 28 reached, every 20 to 45 s); players' lines (who said them and
  their number, `unsay` by number or by player, a tap reaching the menu; the server's numbers); the box's place (`clampBox`: inside
  the map, off the buttons; stored and read in a try/catch).
- `e2e/town-chat.spec.ts` (phone and desktop; the chat log): the box flush in the top left (8 px in) with its size per platform, a
  line's time and bold name colored by kind (a player's from the palette), nothing behind or round the text until you type (computed: no
  background color, image or gradient, border, outline, box-shadow, text-shadow, backdrop, mask or filter on the box, the blur's `.tc-back`,
  the stream, a line, a name, the typing line and its placeholder), ink by day, the lines from the box's top and the newest last above the
  strip, no box round the typing line, no bar under it and no send button, no "Say something…" anywhere, two lines then "…", the box unchanged
  and never fading always on; **the stream taking touches itself** (`pointer-events: auto`, `overflow-y: auto`, `touch-action: pan-y`; the
  point over its empty part is the stream's) and scrolling back to a line 4 minutes old by finger (a phone, CDP touch events) and by wheel (a
  computer) with the map under it not panning or zooming, a line 5 minutes old gone, the wheel off the box still zooming the map; 100 lines
  at most; **a tap on the box anywhere but a name opening typing** (the blur behind the whole box with a slight blur and a faint light tint,
  a focused typing line with no placeholder at the box's foot, no line moved, the box unchanged, the map not seeing the tap; Escape and a press
  on the map closing it and keeping the words; a name's tap the menu's, a text tap typing's; Enter sending and closing it); **typing works wherever the
  box shows** (always on; new messages while the lines show; off has none; Off stays off; the faint hint on the foot line while the box shows
  and you aren't typing, gone while you type and with the box: Eric's rule, changed Nov 12); **Nov 12**: a second player entering shows "Bo
  has entered the town." to the first (gray, upright, no name, its tap opens typing), the hint in line with the "[" within 2 px, thin and
  faint, hidden while typing, and the computer's framed box 190 px; "Chat background"
  (off by default; on, the blur stays behind the box with nothing typed, in always on and new messages while they show, remembered across a
  reload, a faint dark tint by night); **always on never fading** (`page.clock`: after the wait, minutes on, the lines still taking touches, a 4
  minute line there, a 5 minute one gone); the text's colors by sky (ink by day, dawn and dusk, white by night, the names' and gray lines' shades,
  no backing in either) and flipping with the device's clock (`page.clock`, 19:30 and 5:30); the stream pinned to its foot, staying put when
  scrolled up with "↓ new" (its tap, and the foot by hand, giving it up); new messages (the lines showing with a message and fading after
  the wait, not before, the stream the same as always on's, the box unchanged, a faded box taking no taps, the next burst only its own lines, a
  tap on a line opening typing as "high text": every line, no fade, scrollable, the icon unchanged, fading after Escape; sending from there;
  a name's tap the menu's); the header's icon (never over the title, on its line: at the right end on a phone, right after the title on a computer; always on (both bubbles green), new messages
  only (the top one), off (none) with the bubbles' colors and
  the accessible names; off hiding the box and the lines that came meanwhile showing when it's on again; remembered
  across a reload) and the gear's "Town settings" sheet (the chat's three radios, "Chat background" as a switch with its line under them, setting
  the mode, closed by Escape, its X and a tap outside); the typing line for a signed-in player (80 characters, the count shown whole, one every
  15 s, a try inside the wait giving the gray "Sorry, you can't send another message for N seconds." line and nothing sent to the server, your line
  back from the server as a player in a palette color, the same all visit, Enter sending and closing typing); a greyed line with the reason for a guest
  on a tap; press and hold moves the box (remembered across a reload, never over the buttons or off the map), a tap on it opens typing and a drag
  without the hold neither moves the box nor the map; the chips keep off the box (always
  on and new messages, shown, faded or moved over one of their places) and use its space with the chat off; the keyboard doesn't
  resize or move the town (the visual viewport's offset stood in). Players' messages (its players are made signed in in the local
  database, `asSignedIn` in `e2e/helpers.ts`): two signed-in players see each other's lines within a few seconds, with each name bold
  in the same palette color on both screens, a guest none (greyed line, never asks); a refused message's reason as a gray line only you
  see (a swear word, a link, a phone number; one at a time, your words kept), 80 characters and the 15 s
  wait on the server; a line's menu (your own: Mute and Report greyed; Report reaching fair play's case page with the line; a
  moderator's Remove leaving every log; Profile over the town and back; Mute hiding the player); the switch off ("Chat is
  paused.", the chatter going on); the privacy page's two 5-minute sentences. Only each test's own lines are counted: other tests' players share the room.
- `e2e/town-chat-history.spec.ts` (a phone since Nov 2: the wait is the same on a computer; real time, its own file so it runs beside the others): a line another player said is still on
  the screen 4 minutes later, Report reaches fair play with it and a moderator's Remove takes it out of every log (the room holds 5 minutes).
- `packages/app/test/town-tags.test.ts` (Oct 28, name tags): the near rule's alpha at 4, 4.5, 5, 5.5 and 6 squares (1, 1, 0.5, 0, 0; a straight line between, never rising with
  distance; its numbers are `feel.ts`'), the smaller of it and the far fade, your tag / an open card's figure / a table partner always shown (at any distance), "Everyone"
  taking no near rule; the "Names" setting (its words, near to begin with, remembered and read back after a reload, a stranger or a blocked storage meaning near); the
  kinds' colors (white and gold as they were; the sidekick's blue with white text at 4.5:1 or more, over white, black, sand, grass and a night backdrop) and the cache keyed
  by name, size and kind (a sidekick's blue and a pawn's white of one name and size are two drawings; the least lately used goes, never one drawn this frame or the last).
- `e2e/town-tags.spec.ts` (phone and desktop; `?crowd=50`, `__townTags()`): a far figure has no tag in Near you and has one in Everyone (the near ones keep theirs), a near one
  has one, yours is always there; a sidekick's tag is blue with white text, in `__townTags()` and in the pixels on the canvas; the sheet's "Names" under Chat with its two choices and
  its line; the setting survives a reload; a tag fades (frames between 1 and 0, never rising) as you walk away from a held figure and is gone past the radius, and a figure whose
  card is open keeps its tag wherever it is.
- `packages/app/test/town-chat-net.test.ts`: a guest or a young device never asks; lines ride on the live poll; muted and
  blocked players' lines never reach the log; a removal and the switch reach it; sending mirrors the limits and shows the
  server's reasons, a try inside the 15 s never reaching the server, and the name color picked when the town opens (a new one
  each time) going out with each message; Report and Remove.
- `e2e/town.spec.ts` (phone and desktop; `e2e/areas.json`, "the town square"): the page loads, the world is drawn and
  fills its box, a tap ahead walks you there, the zoom pair works (both live at the opening step) and sits in one row with the round focus
  button ("Back to me": no words, 14 px from the bottom right corner, bringing the camera back to you), back goes home; each statue (a
  tap walks you up, the camera zooms in close on it, its quote word for word in the live region, its letters at least 12
  pixels; a tap elsewhere glides back to the zoom you had, zoomed out or in, and clears it); `?sky=day` and
  `?sky=night` draw different skies; a boss's card, its confirm (Stay, then Leave to the Boss raid screen, his tile
  picked); a home's card (Shop greyed, "Coming soon", closed by a tap elsewhere); the Colosseum's (a tap on its gate walks
  you to the apron; "Raids with people" greyed, "Coming soon"); a park table's (slice 6: a tap walks you to a stool and you
sit, its card with "Casual" and "Ranked" greyed and "Coming soon"; a tap elsewhere closes it and you stand; Oct 27: no
title; a bot waiting, two playing (the board's pixels change), a tap on their game: "Spectate" greyed, and you don't sit); the lights (at `?sky=night` a park lamp's glass and Babur's Circus's lit doorway are clearly warmer and brighter than at `?sky=day`); Folio's Folded House (a tap walks you there, to the ring round its plot from column 33 east, and opens its card; at night its doorway keeps its lamplight, warm, as the town darkens). Test hooks: the canvas's `data-you` (your square),
  `data-ready` (a frame is drawn) and `data-sit` ("1" while you sit at a table); with the test switches on, `window.__townAt(kind, id)` (where to tap a boss, a home or
  the Colosseum's gate) and `window.__townGather()` (the three nearest bots come and stand beside you), `window.__townAt("statue", "bronze" | "marble")`, `window.__townAt("table", i)` (a table by its index in `TABLES`), `window.__townAt("lamp", i)` (a park lamp's glass, by its index in `LAMPS`), `window.__townAt("light", id)` (a lit pixel of a home's, or `"coliseum"`'s, first light with nothing in front of it) and
  `window.__townCam()` (the zoom, the lens, the focus, the statue up close, whether its quote shows and its letters' size),
  `window.__townSeat(i, n)` (the nearest free bots sit on table i's first n stools, and every bot holds still from then on), `window.__townStill()` (no bot sets off from then on; the walks under way end: a check that a walker's name tag could nudge, Nov 9)
  and `window.__townTables()` (each table's state: "still", "waiting:<free stool>" or "playing"); the bots (Oct 27):
  `window.__townAt("bot", i)` (where to tap BOTS[i]), `window.__townCall(i)` (BOTS[i] comes to stand beside you where the camera sees it whole, on its own (`figureSeenAt`: on screen, clear of the edge fade, its box clear of every other figure's), out from home first if it's there, and every bot
  holds still; -1: only the holding still) and `window.__townBots()` (each bot: its name, square, the table it sits at, whether
  it walks, whether it's at home, a sidekick's animation; since Oct 28 whether it's going home, where it's headed, `fading`
  "out" or "in", its door, whether it stands in the square, its place in the queue home) and `window.__townTurns(ms)` (the
  bots' turns every `ms`, the next one now). The turns (Oct 28, phone and desktop): ten out; one walks home and fades out
  at its door, gone; the one home longest fades in at its own door, ten in the world all along, and walks to the square. Playing a bot (Oct 27, phone and desktop): a tap on Tempo Tess opens her card ("Tempo Tess (bot)", "Rating
  1500", Play), nothing of Maia's fetched yet; Play walks you both to a table, the game opens (the gear, her name and
  rating on her strip, Maia's worker started), one move each, resign ("Casual game"), "Back to town": you on your stool, she
  across, then she wanders off; a bot sitting alone at a table: its card's "Play <name> (bot) · <rating>" (Casual and
  Ranked greyed), the game; a reload, then again and the back button, each lands you back at the table. The sidekicks
  (Oct 28): a tap on Glim, it waves, then stands while its card is open ("Glim (bot)", "Hollow's sidekick", "Rating
  2500", Play); Play, the game with its face on its strip, resign, back at the table with Glim across in its sit; Hollow
  Peak's card shows his first line, closed and opened again the second (`__townGlide("hollow")` takes the camera there;
  `__townGlide([c, r])` to any square, to measure a spot's frame rate,
  `__townBossBack("hollow")` keeps Hollow behind his home); Babur's card has no line. `__townBots()` also gives each bot's
  animation (`anim`: a sidekick's, null for a pawn).
  The person card (Oct 28, Eric's mockup, phone and desktop; `town.spec.ts`, "a person's card" and after): `window.__townPlayer(uid, name,
  icon?, rating?)` stands a test player (a pawn with an account id: a real player's card) beside you and answers its index,
  `window.__townAt("player", uid)` says where to tap it, and `window.__townFull(on)` puts someone unseen on one stool of every table
  (no table is free: a bot's Play greys). A sidekick's card (Glim): dark (`#20212a`, a gold border), 210 × 53 px, the picture a
  face in a blue ring that is no button (a `div`, no tab stop, the ordinary cursor, a tap does nothing), the name bold white
  and " (bot)" gray (the heading still reads "Glim (bot)"), its line, the rating with its gold bars, Play with a crossed-swords
  SVG (`aria-hidden`, the button's text color) and no triangle, Play the only button; a pawn's (Tempo Tess): an ivory ring, her
  own picture, no line, every part where the sidekick's was; tables full (`__townFull`): Play greyed reading "Full" (named
  "Play: tables are full"), the card, the picture, the words and Play not moved a hundredth of a pixel, and back when a table
  frees; every bot's name and line shrinks to fit its row at or above its floor (10 px, 7.5 px), Tempo Tess's name and Bun &
  Bug's line shrunk on the card and whole, Glim's at full size with every row where Bun & Bug's was; the boss's,
  home's, Colosseum's, table's and confirm cards dark, with their words and buttons, a gold primary, greyed buttons and "Coming
  soon" all 4.5:1 or better (computed from the page's colors); a test player: the same row and size, an ivory ring, no "(bot)",
  Play greyed with "Coming soon", its picture a button "View Cyrus's profile" with the pointer cursor that opens that account's
  profile over the town (Back: the town and its card as they were). `packages/app/test/town-card.test.ts`: the test player (beside
  you, out of the crowd, the only one with an id), the table-filling hook and the rating's words.
  The chat log's hooks (the test switches on): `window.__townSay()` (someone from `CHATTER` talks now), `__townSay(name, text, kind,
  agoMs)` (that line, said `agoMs` ago: a line 4 minutes old to scroll back to), `__townChatter(false)` (no chatter of its own; true
  starts it again) and `window.__townTapped` (the text of each tapped player's line).

## Not built yet

The bottom strip, a player's card's Play and "Invite to party" (their card has the row, with Play greyed: Oct 28), the other homes'
insides (and their crates), battles in a shop's circle, your ride inside a shop, the Colosseum's menu (raids with people,
party), the park's matchmaking (sitting at a table queues you: `ROADMAP.md`, "The park"), quick chats, other people's dressed pawns, the Simple map setting, rooms (one shared town today), sounds.
