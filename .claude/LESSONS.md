# Lessons

Things learned the hard way. Every session reads this before changing anything a player sees. Each lesson below is
its rules; the whole story (what Eric saw, the cause, how it was found, the fix) is in
[`docs/history/lessons.md`](../docs/history/lessons.md), and the rules for one area are on its page in
[`docs/areas/`](../docs/areas/README.md) too. When something slips past the tests, write the story at the end of
`docs/history/lessons.md` and add its rules here, under the theme they fit.

## Watch it frame by frame, not just the tests

Tests check *what* ends up on the screen, not *how it gets there*, nor how long a frame takes.

- **A move that snaps back** (Oct 6, [story](../docs/history/lessons.md#a-move-that-snaps-back-oct-6-2026)):
  - Before calling any change to a board, a move or an animation done, watch it frame by frame, with real taps on a
    phone-sized screen. Use `npm run frames:boss`, or a script like it for other modes.
  - Look for any piece that moves twice, jumps back or flickers.
  - Do this for the most common path (one plain move), not only for the new feature: a feature can be perfect and the
    plain move next to it still broken.
- **A white flash between moves** (Oct 6, [story](../docs/history/lessons.md#a-white-flash-between-moves-oct-6-2026)):
  - Anything imperative that draws what a player sees on a screen's first frame (the board's size, a canvas, measured
    sizes) goes in `useLayoutEffect`, not `useEffect`.
  - No opacity entrance on screens that replace each other during play.
  - Check a change to screens or transitions with `npm run frames:flash` in light **and** dark mode: a blink that's
    invisible in one scheme is glaring in the other.
- **A board that vanished after it flipped** (Oct 8, [story](../docs/history/lessons.md#a-board-that-vanished-after-it-flipped-oct-8-2026)):
  never change what the board draws (its orientation, its size) while a transform is on it or an ancestor. Animate
  it, then change it once the transform is gone, and watch the frames after the change too.
- **A move that went silent, a card that said "undefined", a prompt gone too soon** (Oct 10, [story](../docs/history/lessons.md#a-move-that-went-silent-a-card-that-said-undefined-a-prompt-gone-too-soon-oct-10-2026)):
  - A table keyed by a closed set (powers, events, beats) is typed by that set (`Record<PowerId, …>`), so a new member
    without an entry doesn't compile.
  - Anything a player hears or sees *as* something changes (a sound, a first frame) goes in a layout effect, and must
    not depend on a screen surviving to its next paint: screens can be replaced within a frame.
  - Test the realistic pace too: a test that moves at once takes a different path from a player who thinks.
  - Text a player must read to play (a prompt, a target) stays on screen for as long as it applies, in a place that's
    in view on every screen. A speech bubble is extra, never the only copy. Measure it through the whole moment, not
    in one screenshot.

- **Lines that went with their screen** (Oct 10, [story](../docs/history/lessons.md#lines-that-went-with-their-screen-oct-10-2026)):
  - A line a character says goes into that speaker's voice (`packages/app/src/speech.tsx`), never into a box a screen
    or a moment owns. How long it stays comes from the one rule (its length), not from how long the screen lasts.
  - Test a line's whole time on screen, every frame, from before it can appear (`e2e/boss-speech.spec.ts`), at the
    pace the mode really has (Boss alone's 0.45 s boss move is a different path from a raid's).
  - Nothing hides a text box to make it fit, and hiding a figure mustn't hide the words beside it.

- **A scoreboard that rebuilt itself every phase** (Nov 1, [story](../docs/history/lessons.md#a-scoreboard-that-rebuilt-itself-every-phase-nov-1-2026)):
  - A component that sizes what it shows from its own box measures in a layout effect, from its last size, so a copy
    drawn anew shows the same first frame.
  - Something that should stay put through a match's phases (a box under the board) is one element, not one per
    screen: count the elements across the phases (a MutationObserver or a per-frame sampler), not only their boxes.

- **A level that popped twice a move, and a Back tap that was lost** (Nov 12, [story](../docs/history/lessons.md#a-level-that-popped-twice-a-move-and-a-back-tap-that-was-lost-nov-12-2026)):
  - An animation that plays as a state begins (a pop, a slash) must not play again when its element is drawn again: the match's
    screens are rebuilt at every phase. Keep when the state began outside the component and give a redrawn copy a negative
    `animation-delay` from it. A test records every insertion of the element and whether its animation is running.
  - A delay worked out from a timestamp is worked out once, at the element's first draw, with `useStartDelay` or `<Timed at>`
    (`components/Timed.tsx`). A delay set from each draw's clock retimes the running animation (Dec 19, `2026-12-19-start-delay-hook.md`).
  - A guard that refuses an action while something is busy (a door's fade) keeps the tap for when it's free, or greys the button: it
    never drops it silently. Test the tap at the first moment it can come (a MutationObserver that taps as the thing is drawn).

- **A plip that never played on a busy page** (Nov 12, [story](../docs/history/lessons.md#a-plip-that-never-played-on-a-busy-page-nov-12-2026)):
  - Anything tied to a frame or a moment (a sound, a haptic) happens even when that frame is never drawn, including an element's first
    drawing coming late. Try a moment's path with the page's CPU slowed 4x (CDP `Emulation.setCPUThrottlingRate`), not only at full speed.
  - A test of a short-lived state (under about 300 ms) records it as the app sets it (a MutationObserver), never with a once-a-frame sampler.
  - Every frame loop that plays cues catches up the frames it skipped, not only the sprites (Dec 2, `docs/decisions/2026-12-02-figure-skipped-cues.md`:
    the boss figure where it stands didn't, so a computer's Smudgy dripped in silence on a busy page). A new loop that plays a frame's
    sound reuses `framesSince` (one sprite) or `skippedFrames` (a figure whose runs change under it).

- **A storm that showed before its scene, and sheets let go every turn** (Nov 27, [story](../docs/history/lessons.md#a-storm-that-showed-before-its-scene-and-sheets-let-go-every-turn-nov-27-2026)):
  - A layer drawn from the rules' state (a power's turn has begun) waits for its moment too: the state is set as the boss's move shows,
    before its scene plays. A test records it from the battle's first frame: nothing before, every frame after.
  - A banner covers what plays under it: a scene's beats begin as its banner leaves.
  - A component's cleanup isn't "the battle is over": the match's screens are drawn again every phase. What must outlive a redraw (a
    decoded sheet, a layer over the page) is let go a moment after, called off by the next drawing (`keepStranger`).
  - What a player opens or types in a panel every phase's screen draws (a name's menu, the quick lines, a half-typed message) is kept
    outside the panel, on what outlives the screens (the match chat's `menuFor`, `pick`, `typeBar`): in the panel it closed at each turn
    (Oct 16, the menu; Dec 19, the quick lines under chat.spec's click: `docs/decisions/2026-12-19-chat-open-across-screens.md`).
  - A figure a moment takes over starts and ends in the box of the figure it replaces, measured, to a pixel.
  - A hole in a headless recording isn't a freeze: check a trace's draws before blaming the game, and record true screenshots
    (`scripts/frames-stranger-storm.mjs`); a still taken mid-recording holes it too.

- **A moon seen through the land as it faded in** (Dec 2, [story](../docs/history/lessons.md#a-moon-seen-through-the-land-as-it-faded-in-dec-2-2026)):
  - Layers of one picture (a sky, a thing behind the land, the land) are drawn on one canvas in one go and fade as one, by that canvas's
    opacity. Separate elements each faded show what's under through what's over, and each can be decoded and painted on its own frame.
  - A check that one layer is "over" another (z-index, a fetch done) can't see what the screen shows: read the drawn pixels, every
    frame, and look at the frames of the fade itself.
- **A boss crate that opened over a busy room** (Dec 2, [story](../docs/history/lessons.md#a-boss-crate-that-opened-over-a-busy-room-dec-2-2026)):
  - "The same component" isn't "the same experience": a thing opened from several places (a crate from its page, a shop, the claw
    machine) is watched frame by frame from each of them, since what's under it differs.
  - A layer over a screen that draws every frame (the town, a shop room) stops that screen's frames while it's up: one shared signal
    (`crate-open/cover.ts`), never one copy per opener.
- **A crate opening that stumbled as it began** (Dec 2, [story](../docs/history/lessons.md#a-crate-opening-that-stumbled-as-it-began-dec-2-2026)):
  - A page left under a layer doesn't draw again when the layer comes up or its answer lands: memoize the part that doesn't change.
  - Read sizes before making animations: a paused animation with a delay (`fill: both`) already holds its first keyframe.
  - An element's CSS is its animation's first frame, or it changes as the animation is made after the first paint.
- **A beam that stood without its card** (Dec 27, [story](../docs/history/lessons.md#the-beam-that-stood-without-its-card-dec-27-2026)):
  - Things that only make sense together (a light and what hides its foot) start in the same frame and move by `transform` and `opacity` alone:
    an animation of `visibility` waits for a busy page while the others go on. Show the group only once all of it is decoded and ready.

## Measure what's on screen; don't trust a screenshot

- **Lines on the star's seat** (Nov 17, [story](../docs/history/lessons.md#lines-on-the-stars-seat-nov-17-2026)): never draw a
  masked copy of a drawing in front of a figure to hide part of it: every edge of the copy lands on the figure as a line. Draw the thing
  once, behind, and clip the figure by a shape whose edge is a line that drawing already has (a ride's `pose.hide`). When a fix moves a
  seam and Eric sees another, change the structure, not the mask. Check his own look, zoomed 4×, every frame and view.
- **A shared component's sheet weighs nothing; a place sizes it with its own class** (Dec 9, [story](../docs/history/lessons.md#the-god-kings-menu-icons-drawn-huge-on-a-phone-dec-9-2026)):
  the app's sheets load in chunks, and their order changes with the path a player took (home loads the match's chunk first; the tests
  went straight to the town). Two rules of the same weight in different chunks then win by load order. A component used in more than one
  chunk writes its own defaults inside `:where()`, so a consumer's class wins in any order; check a fix on the path a player takes.
- **Something cast for you plays as its owner plays it, and a per-boss layer can't draw what only the side has** (Dec 9, [story](../docs/history/lessons.md#a-rolled-boss-move-that-showed-nothing-dec-9-2026)):
  an item that casts a boss's power reuses that boss's own effects (his sprites, his flights, his marks), never a stand-in ring or glow
  of its own. And a screen draws `PowerBoard` once a boss from each boss's part of the view, which carries none of the side's things (the
  tower's items are on the view's top level): whatever reads them is drawn once, from the top level (`ItemBoard`). Check an item on a
  floor of several, not only floor 1.
- **A card hung off to the left** (Nov 20, [story](../docs/history/lessons.md#a-card-hung-off-to-the-left-nov-20-2026)):
  - One rule for every card and panel: the card stands centered, and its title, labels and short lines are centered. Long body
    text and true lists of rows may stay left inside it. Never a left label under a centered title. `docs/decisions/2026-11-20-ui-centered.md`.
  - A big panel (more than a line or two of buttons) stands in the middle of its screen, not over its speaker; on a phone it keeps
    clear of the walking keys and other fixed controls. Check it at 390 × 664 with them in view.
  - A fixed box that can hold "nothing yet" puts that line in its middle, and a fixed-height line box centers its words, so a short
    state never looks like an empty well. Measure where the words sit, not only the box.
- **Purity that didn't match the item** (Oct 6, [story](../docs/history/lessons.md#purity-that-didnt-match-the-item-oct-6-2026)):
  when a number on screen describes a drawing (a purity, a meter, a share), measure the drawing against the number
  over many cases, not one preview. Then add a test that does the same.
- **Colored squares instead of the item** (Oct 6, [story](../docs/history/lessons.md#colored-squares-instead-of-the-item-oct-6-2026)):
  wherever an item is named on screen, show the item, drawn by `ItemArt` or `Avatar`, never a stand-in (a swatch, an
  emoji, an icon). When a mockup uses a placeholder for real art, build it with the real art.
- **Cut names that lost their chips, and a top bar too wide for phones** (Oct 7, [story](../docs/history/lessons.md#cut-names-that-lost-their-chips-and-a-top-bar-too-wide-for-phones-oct-7-2026)):
  - When a screen adopts a shared component, check its own styles still apply: computed styles, not only the markup.
  - Check anything kept to one line on a phone at 360 px with its widest real content (long names, six-character
    scores). Measure it; don't only look at a screenshot at the test phone's size.
  - A fixed-height box with `overflow: hidden` hides what doesn't fit, and no test fails. Show whole items and count
    the rest instead.
- **An empty box under the board** (Oct 7, [story](../docs/history/lessons.md#an-empty-box-under-the-board-oct-7-2026)):
  - Give state classes a prefix (`ub-board`, not `board`). A plain word can already be another component's rule.
  - One state per view, changed only by named actions, not one setting per button. When a control makes something
    bigger, it shows its content.
  - For a panel with several controls, test every button from every state, with a reload after each, and assert the
    panel is never an empty box (`e2e/panel.spec.ts`).
- **A vote board that jumped, and zones that pulsed green** (Oct 7, [story](../docs/history/lessons.md#a-vote-board-that-jumped-and-zones-that-pulsed-green-oct-7-2026)):
  - When one screen hands a board to the next, give both the same frame (top line, the line above the board, the eval
    bar's slot, the sidebar) and measure the board's box on both, on a phone and a computer. Don't trust a screenshot.
  - Don't transition or animate between colors made with `color-mix(…, transparent)`. Switch them, or fade a layer's
    opacity, or animate a shadow.
  - An emoji or symbol in a line above the board gets `line-height: 1` (its font is taller than the text's).
- **A board that shrank as the boss fell** (Oct 18, [story](../docs/history/lessons.md#a-board-that-shrank-as-the-boss-fell-oct-18-2026)):
  - A rule that sizes the board from something on the screen (`:has(.mini-tower.closed)`) must hold on every screen
    that hands the board on: when the next screen lacks that thing, it carries the state itself (`rc-folded`).
  - Measure a board handed between screens with each setting that changes its size (the scoreboard minimized), in a
    window short enough that the height sizes it (390 × 600), not only at the test phone's size.
- **A top bar that only fit a new player** (Oct 8, [story](../docs/history/lessons.md#a-top-bar-that-only-fit-a-new-player-oct-8-2026)):
  - A number on screen that grows (coins, ratings, counts, scores) is tested at its widest realistic value, not the
    value a fresh test account has. Fake the server's answer in the test (`page.route`) if that's the only way to get
    it.
  - When something new joins a row of fixed-size items, measure the row at 320 px with that widest content first.
- **A ring a few pixels off its square** (Oct 9, [story](../docs/history/lessons.md#a-ring-a-few-pixels-off-its-square-oct-9-2026)):
  - Anything drawn over the squares sizes and places itself in eighths of the board's own size (`--board-size`, from
    the `--board-width` the board writes on the wrap), never in % of the wrap.
  - Check an overlay against the square it marks, within 1 px, at a size where the rounding gap is widest (wrap width
    times the display scale just under a multiple of 8), not only at the test phone's size.
- **Coordinates a column off** (Oct 11, [story](../docs/history/lessons.md#coordinates-a-column-off-oct-11-2026)):
  - Anything a library draws on our screens (a board's coordinates, a ghost, a highlight) gets a look against what it
    marks, with our CSS, either way up: a library's defaults are made for its own page.
  - Board coordinates sit inside their edge squares. A test measures each label's text against the square it names,
    both ways up, on a phone and a computer (`expectCoordsInSquares` in `e2e/helpers.ts`).
- **A rage meter drawn at a fifth of its color** (Oct 11, [story](../docs/history/lessons.md#a-rage-meter-drawn-at-a-fifth-of-its-color-oct-11-2026)):
  - A rule on a bare element under a box (`.box i`) styles every component nested in that box too: use a child
    selector or a class of its own, and check the computed style of what sits inside.
  - Look at a drawn number (a meter, a bar) in true color, alone and enlarged, not only in a frame of the whole screen.
- **A menu glued to a laptop's taskbar, and two numbers for one boss** (Oct 17, [story](../docs/history/lessons.md#a-menu-glued-to-a-laptops-taskbar-and-two-numbers-for-one-boss-oct-17-2026)):
  - Test a computer's screens at a laptop's maximized window too (1280×600 and 1366×768), not only a tall test
    window. A sheet on a computer sits in the middle with room all round, never on the window's edge.
  - A number shown in two places comes from one function, and a test reads both on the same screen.
- **Names that looked short** (Oct 7, [story](../docs/history/lessons.md#tests-that-leaned-on-a-lucky-seed-and-names-that-looked-short-oct-7-2026)):
  check text that must fit by measuring it in the real font and box, with some room for other fonts (an iPhone's runs
  wider than headless Chrome's), not by counting characters. (The same lesson's rule about seeds is under "Tests".)
  A size worked out from words measured in one font or browser is wrong in the next: let the box hold its own widest words, or keep 10%
  to spare and force wider letters in the test. Measure in CI's browser, the headless shell: it rounds each letter to whole pixels (Dec 24).

- **Bosses off their platform's middle, one at a time** (Dec 4, [story](../docs/history/lessons.md#bosses-off-their-platforms-middle-one-at-a-time-dec-4-2026)):
  - A figure's place comes from its drawing, measured (characters/stand.ts `bodyOf`), never from a number per character: a fix for one
    boss is the sign of a rule that's missing for all.
  - A layout that sizes one thing from "the window less N px" holds only where N was measured: measure the room the rest leaves instead.
  - Check a placement at every key size for every boss (one sweep), not the boss and size in the report.
- **A black shadow the tower still drew** (Dec 13, [story](../docs/history/lessons.md#a-black-shadow-the-tower-still-drew-dec-13-2026)):
  a rule about how something is drawn lives in the one function every drawing goes through (sprite.ts `frameKeys`), keyed by the data
  itself (`Character.boss`, carried by every copy), never in a wrapper each place must remember to call or a list filled as some module
  loads. Sweep every path that draws the thing (grep the drawing calls), not the screen in the report.
- **A kept place is checked against what it promises** (Dec 8, [story](../docs/history/lessons.md#words-at-a-bosss-feet-kept-there-dec-8-2026)): a
  layout that keeps a placement (a line's bubble) re-checks every condition that placed it, not a looser one. Test it with the thing
  placed while the screen is still moving (an entrance, a crouch), then measured once it settles.

- **A browser we never ran** (Dec 24, [story](../docs/decisions/2026-12-24-safari.md)):
  Safari drops what it doesn't know without a word, and Chromium's emulated iPhone isn't Safari. A CSS or canvas feature new to the code is
  looked up for Safari first. Known so far: a canvas has no `filter`; `user-select` needs its `-webkit-` name; a `vw`, `dvh` or `cqw` in
  `atan2()` is 0 (`--len-a`), and inside a `zoom` that length comes out times the zoom (`--len-b: 1px` cancels it);
  a font's height goes in its file; a failed preload stays failed after a reload (`stale.ts`); a square box in a flex row keeps its old height when the window shrinks (`align-self`); a `select` keeps the Mac's own menu, 22 px tall, unless `appearance: none`. `safari-css.test.ts` guards the styles. Ubuntu's `webkit2gtk-driver` runs the
  game in WebKit without GitHub's machines.

## Performance: nothing may grow with the match

- **Uploads that waited for the GPU, and an atlas that never gave room back** (Nov 11, [story](../docs/history/lessons.md#uploads-that-waited-for-the-gpu-and-an-atlas-that-never-gave-room-back-nov-11-2026)):
  - A canvas WebGL uploads is drawn in memory (`art2d`: `willReadFrequently`), never on the GPU: uploading a GPU canvas waits for the
    GPU to finish the frame (30 to 120 ms each).
  - An atlas that hands out room must get it back, or start pages again knowingly. Letting a picture go without its room only fills
    the atlas for the next reset.
  - Measure on a device: a headless frame report can miss what costs a phone (Eric's iPhone run found both).

- **Floor tiles that stood up** (Nov 11, [story](../docs/history/lessons.md#floor-tiles-that-stood-up-nov-11-2026)):
  - A room's floor tiles' names start `floor-` (room.ts `isFloor`), or they stand up as pieces every frame. A new room's test
    checks every square has a floor tile baked in (`shop-zebra.test.ts`).
  - A rule made for one kind of room (a cave's see-through) is opted into by what it's for, not by a field another room also
    has. Walk round every piece in a new room mid-walk, not only at rest.

- **Lag that grows with the match** (Oct 9, [story](../docs/history/lessons.md#lag-that-grows-with-the-match-oct-9-2026)):
  - Anything a screen reads while rendering must be cheap and must not depend on how long the match is. A getter that
    looks like a field gets read dozens of times a frame, so it must never rebuild anything.
  - Never replay a game from move 0 per redraw, per read or per round. Use the board's FEN or the remembered
    `fenAfter`.
  - Before calling a change to a board, the boss or an animation done, run
    `npm run perf:boss -- <dir> gingerbread phone 25`. Frame times late in the match must match the early ones. The
    same script runs `clown`, `crowd` and `online` (an online raid on a local server).
  - The guards: `packages/chess/test/long-match.test.ts` and `e2e/perf.spec.ts`.
- **A dozen sprites, a dozen loops** (Oct 9, [story](../docs/history/lessons.md#a-dozen-sprites-a-dozen-loops-oct-9-2026)):
  an effect that can appear many times at once goes on a shared canvas, not a canvas each; never start a loop per
  sprite. Measure the worst case at once on a slowed phone
  (`npm run frames:character -- <dir> Boingo phone kit="Jefferson" fxperf`), not one effect at a time.
- **A stall the first time an effect shows** (Oct 9, [story](../docs/history/lessons.md#a-stall-the-first-time-an-effect-shows-oct-9-2026)):
  - Measure a new effect's first showing on a slowed phone, not only its steady state: a second at a time, from the
    moment it starts.
  - Anything that shows many new frames at once (a board of tiles) is drawn ahead, a slice a frame. A sound made in
    code is made before its cue, and costs no more than about 30 ms on a computer.
  - Nothing a boss needs only in its battle is made when the app loads.
  - A slice a frame can't split one frame's work: a frame that paints a big part of its own (Moo's auras, 5 to 20 ms each,
    a hundred and fifty of them) is a long task on a phone however small the slice. Those go one at a time, a beat apart
    (`drip` in `components/Moo.tsx`, Oct 20), in the order they'll be needed. Measure the first move with
    `npm run perf:boss -- <dir> <boss> phone 4`: the long tasks and slow frames in the first row.
  - Boss sounds are made ahead in the sound worker (`sound-worker.ts`, Oct 14), never on the page: a new boss's sounds
    go in `MAKE` in `sound.ts` and `characters/boss-sounds.ts`.
  - A sound laid ahead on the audio clock, or a long one, goes through `gameBus()` or `play`: they go quiet with the Sound switch and a
    hidden page (`levelGame`, Dec 24, [note](../docs/decisions/2026-12-24-sounds-stop.md)). A check as it starts isn't enough.
  - Big Boy's perf check (`e2e/perf.spec.ts`) sat near its budget on a slowed phone (8 to 16% dropped against 15%)
    until Maia's loading step took her load out of his intro (Oct 14) and the boss screen stopped drawing its still
    parts every frame (Oct 15, DECISIONS.md, "The boss screen draws only what changed"): 1 to 2% on a quiet machine
    since. A red perf run: re-run it alone on a quiet machine before blaming a PR.
- **Every window its own light** (Dec 8, Eric: "that would be really dumb"; `docs/areas/world-engine.md`, "The lights"): a new world's
  building, light, figure or room is data handed to the world engine (`world/types.ts`), never Three.js of its own; a light is a
  `Glow` (`light: true` for a lamp or a flame, a window only if it's meant to be lit), and the engine chunks, culls and frees it.
- **A test hook reads what the drawing renderer drew** (Dec 8; `docs/decisions/2026-12-08-world-engine-finish.md`): with the world
  engine the old renderer draws nothing, so a hook reading its state (`r.youRide`, `r.zzzList()`, `r.lampAt`) read a frame that never
  came and five specs went red. A hook reads `(eng ?? r)`, and whatever the engine draws records what the hook reads.
- **Nothing the GPU waits on piles up, and nothing a frame does is done once** (Dec 8, neon's second audit;
  `docs/decisions/2026-12-08-world-engine-audit-2.md`): Three.js keeps every part of a buffer asked for until it draws the mesh, so a
  mesh off the screen written each frame piled up parts for as long as it stayed off. Write a static mesh only while it's drawn (the
  engine's `Anims`, `OwnSet`). Work done once (a shader's compile, a page's upload, a crowd's tags) goes under the loading card a step
  at a time (`Engine.load`, `warmUp`) or between frames (`Town3D.between`), never in a frame. And when a renderer is
  replaced, look for what the old one still loads for nothing (its 150 MB of decoded files were held for every visit).

## Game state

- **A move only legal after a burn** (Oct 9, [story](../docs/history/lessons.md#a-move-only-legal-after-a-burn-oct-9-2026)):
  anything that changes the position outside a move must leave a base, and nothing may replay a board's history from
  move 0 directly: use `fenAtPly(history, ply, bases)`. When adding such a power, grep for `fenAfter(` and `.history`
  and check each.
- **A paint bucket that ran out of memory** (Oct 10, [story](../docs/history/lessons.md#a-paint-bucket-that-ran-out-of-memory-oct-10-2026)):
  - A pixel or packed value compared with what a typed array holds is made unsigned (`>>> 0`) first.
  - A loop that ends only when a check says "done" (a flood fill, a search) also has a bound it can't pass: a visited
    set, each item queued once.
  - Test a tool the way it gets used: many times in a row, on its own result, not once on a fresh state.
- **A queen won for free** (Oct 13, [story](../docs/history/lessons.md#a-queen-won-for-free-oct-13-2026)): a power's
  follow-up move that its engine search scored is played by the engine (`BossRules.bestReply`), never the boss's brain
  or a slip; a test plays the move after the power, on the weakest brain the boss can have.
- **A showdown that never came** (Oct 13, [story](../docs/history/lessons.md#a-showdown-that-never-came-oct-13-2026)):
  a search in rounds carries its source on (one that starts again re-scans the same candidates; test that a later round
  sees new ones); a power that fires only when a search finds something is measured in real battles, on a phone's
  budget, before it ships (`showdown-sim.ts`).

- **A move scored twice, another not at all** (Oct 14, [story](../docs/history/lessons.md#a-move-scored-twice-another-not-at-all-oct-14-2026)):
  a slot's last exact line in Stockfish's MultiPV output may name another move: read through `searchLines`, never by
  slot alone.
  When an engine's answer looks impossible, find out why and measure how often across many positions before adding a
  fallback where it showed.

- **A rook that had to look like a pawn** (Oct 19, Smudgy, [decision](../docs/decisions/2026-10-19-smudgy-wired.md)):
  - A position drawn differently from the one the game plays (a hidden piece) is drawn in one place that every screen goes
    through (`camo.ts`'s `seenFen`, called by `Board.tsx`), with the names of moves through the same (`seenSan`); fixing
    screens one by one leaks from the one forgotten. The e2e reads the board from the page and compares it with the game,
    every frame and every ply of the history.
  - Code that asks chess.js about the board as drawn (a check to ring, a knock) catches the throw: it refuses a pawn on rank 1 or 8, which a
    piece drawn as a pawn can stand on. Code that asks about the game gets the game's position (Dec 23).
  - A power's moves that can't be forced by the engine in a test get a scripted test switch (`?paint=1`), not a retry loop.
- **A Dice Block rolled with every power off** (Dec 6, [story](../docs/history/lessons.md#a-dice-block-rolled-with-every-power-off-dec-6-2026)):
  - Anything that changes the board outside a move (an item, a roll, a power) reads what the side's powers hold now: the squares they
    mark, the pieces they hide or track, and the pieces in the air (`ItemMarks`, from the runner). It never reads only the board as it stands.
  - Its runner test runs against every boss with his powers live (passive on, trigger live, floors of several), timed for when something
    is hidden, tracked or in the air, with the kit's checks on every position. A test with the powers off only shows the change works alone.
- **Three Dice Blocks on one turn** (Dec 10, [story](../docs/history/lessons.md#three-dice-blocks-on-one-turn-dec-10-2026)):
  - A memo's key names everything its answer is worked out from. A step's ask kept by the board and the turn alone read the last roll's
    ask once a roll (a hold) left the board as it was. When a test switch can repeat what the game allows once, check what it repeats.
- **A queen banner that came back after the ult** (Oct 16, [story](../docs/history/lessons.md#a-queen-banner-that-came-back-after-the-ult-oct-16-2026)):
  - A banner for something that happened (a capture, a power) is keyed to that event happening, never to a state that
    stays true afterwards: a power that pauses the turn shows the same state again (`queenSlain`, not "the last move
    took a queen").
  - When a turn has more than one screen of the same kind (a thinking before a power and one after it), check
    everything drawn from that state on each of them.

- **A drag that outlived its step** (Oct 21, [story](../docs/history/lessons.md#a-drag-that-outlived-its-step-oct-21-2026)):
  - A press, its drag's ghost and a selection end in one function (`cancelGesture()` in `AutoChess.tsx`) that every step change,
    lock, round turn, blur, cancelled pointer and lost capture calls.
  - A sale, a place or a buy from a "hold" checks what the hold points at is there now, of that kind, before it pays or changes
    anything (`sellPiece(army, square, kind)` returns null otherwise).
  - A drag test holds the drag through each moment that can cut it off (the lock, the step's end, lock in, a cancelled pointer),
    and asserts no ghost, gold or piece changed; and a finger's drag is tested with real touch events, not only a mouse.

- **Three review rounds, one cause** (Nov 22, #885, [story](../docs/history/lessons.md#three-review-rounds-one-cause-nov-22-2026)):
  - A kept battle never shows what it hasn't kept. It keeps in the one place its updates reach the screen (`SoloMatch.show`: `set`
    and `emit`), before they do, and at each beat a timed moment shows by the clock alone (`moment().reveals`), a little ahead of it.
    Those beats are written once, beside the power's timeline, from the times its screen draws by (`dodgeTimeline().beats`,
    `rushBeats`, `lightsOutTimeline().beats`): `moment()` and the walk read that list, never a copy (Nov 22, F1: the Rush's sweep
    was its screen's own times, in no list, and a copied list missed it). A sweep's or a drop's beats include its end.
    Never a keep at the power a review named: the next power is the next finding.
  - A new timed power (one whose screen changes with its clock, nobody's turn running) exports its beats beside its timeline and adds
    itself to `SoloMatch.moment()`: when it began, your inputs in it, those beats; and a rejoin carries it on from `KeptGame.moment`,
    never starting it again.
  - When reviews keep finding the same kind of bug in new places, stop patching places: name the rule they all break, put it where
    every path passes, and walk every path in one test against it (`solo-resume.test.ts`, "keep before show").

## Servers: everything ends

- **A lobby that never closed** (Oct 7, [story](../docs/history/lessons.md#a-lobby-that-never-closed-oct-7-2026)):
  - Anything the server starts (a lobby, a queue, a session) has an end, written down with its numbers, and a test for
    each way it ends, including "nobody is there any more".
  - Test the stale case: the old link, the tab reopened later, the app back from the background.
  - A refused WebSocket says nothing about why: ask the server (an ordinary request) before retrying.
- **A deploy that took an open tab's files** (Nov 15, [story](../docs/history/lessons.md#a-deploy-that-took-an-open-tabs-files-nov-15-2026)):
  - A deploy reaches tabs already open: what they load later comes from what the service worker kept. Never delete a version's
    files while a tab may still run it (`sw-template.js`, `prune`).
  - A test of the stale case runs the way players do, the service worker in charge (town.spec, "a deploy landed, the service worker
    in charge"): a test that blocks the worker only tests the fallback.
- **A heartbeat that kept the old service worker** (Dec 2, [story](../docs/history/lessons.md#a-heartbeat-that-kept-the-old-service-worker-dec-2-2026)):
  - Requests the service worker only passes on (the API) are routed past it as it installs (`routeApiPast`), never just returned from its
    fetch handler: a handler is woken for every request of every tab, so a page that polls keeps it running, and after a deploy a worker
    restarted by one request holds the new version up to 5 minutes.
  - A test that waits on the browser's own machinery (a worker taking over) logs the browser's view of it: each worker version's running
    status from CDP's `ServiceWorker` domain. The page's open requests showed nothing, because the request that did it came and went.
- **Nothing holds the logo but what gives up by itself** (Dec 24, [story](../docs/history/lessons.md#the-logo-that-waited-for-an-account-dec-24-2026)):
  a wait before home shows ends on failure and silence as well as on success. Test each one with `/api` blocked and with `/api` never answering,
  and with this device's older notes gone.

## Tests

- **The tests' database refuses what D1 wouldn't keep** (Dec 22): D1 stores `Infinity` and `NaN` as NULL without an error. Bind a finite
  number, and use `memoryDb` (`packages/server/test/memory-db.ts`), which throws on them, over a stand-in of the test's own. It throws on a
  `LIKE` or `GLOB` pattern over 50 bytes too (Dec 31, [story](../docs/history/lessons.md#the-pattern-two-bytes-too-long-dec-31-2026)): match
  the start of a stored sentence with `substr(…) = …`.

- **Two flaky solo tests: leftover pages, the test's own thinking, the engine's first line** (Oct 6, [story](../docs/history/lessons.md#two-flaky-solo-tests-leftover-pages-the-tests-own-thinking-the-engines-first-line-oct-6-2026)):
  - A test that opens a context uses `test` from `e2e/helpers.ts`. A page left open keeps playing.
  - The player's clock is part of what's tested: do the test's own work (engine lookups) before the clock starts, not
    on it.
  - Wait for what the screen says (a prompt, a phase), with a deadline for slow machines. Not a fixed pause, not a
    count of looks.
  - When a test passes alone and fails in the full suite, look at what else is running in that worker (the trace lists
    every live context).
  - "The engine's best move" is the line with the highest score, not the first line.
- **Tests that leaned on a lucky seed** (Oct 7, [story](../docs/history/lessons.md#tests-that-leaned-on-a-lucky-seed-and-names-that-looked-short-oct-7-2026)):
  a test that needs a particular random outcome looks for a seed that gives it (and says what it needs), rather than
  trusting that a fixed seed always will. Anything new that draws from the match's random source moves everything
  drawn after it.
- **A saw cut that waited for a check** (Oct 18, `docs/decisions/2026-10-18-flaky-e2e-batch-5.md`): a test that
  expects a power on a set turn checks the power's own condition in the position the game reached (`chooseCut`, the
  allowed moves) and expects what the rule says there. A boss's reply can give check, and a check leaves the crowd
  only a few moves, so a limit can stop none of them and a passive can find nothing to act on.
- **One lucky pass taken for a cause** (Oct 8, [story](../docs/history/lessons.md#one-lucky-pass-taken-for-a-cause-oct-8-2026)):
  - One passing run doesn't confirm a cause. Before changing anything for a suspected cause, log what the test sees at
    each step on both branches (the phase, times, boxes) and find the step where they differ.
  - A test that measures a layout waits for the phase it means to measure; a phase change in the middle is a different
    screen.
- **A navigation that never happened** (Oct 9, [story](../docs/history/lessons.md#a-navigation-that-never-happened-oct-9-2026)):
  - Never await long app work (an engine search, a server round trip) inside `page.evaluate`. Start it in the page,
    keep the answer on `window`, and poll for it from the test (`engineTop` in `e2e/helpers.ts`). ("Execution context
    was destroyed" without a navigation is this.) `formats.spec.ts` and `boss-character.spec.ts` still await
    `topMovesFor` inside an evaluate: move them to `engineTop` when they're next touched (`crowd.spec.ts` moved Oct 18,
    after it hit CI 4 times in 59 runs).
  - Something on screen for a moment is checked by watching for it from before it can appear (`watchFor`), not by
    looking for it after a wait for something else.
- **A melt the test blinked through** (Oct 12, [story](../docs/history/lessons.md#a-melt-the-test-blinked-through-oct-12-2026)):
  - A longer timeout doesn't make `toBeVisible` a watch: Playwright looks 0.1, 0.25 and 0.5 s apart, then once a
    second, so anything on screen for less than about a second (a melt, a flash) can fall between two looks.
    Watch for it from before it can appear (`watchFor`, or `watchSquares` in `boss-powers.spec.ts` for which squares).
  - Before blaming the game for a test that fails now and then, log every frame of the moment in the page and the
    test's own times next to it: where the two don't overlap is the answer.
- **The flaky batch of Nov 9** (`docs/decisions/2026-11-09-flaky-batch.md`):
  - A test that fails on both tries in one run and passes locally is usually a condition, not timing: read the CI
    trace's last snapshot (what's on screen, the turn order, the cards open) before changing a wait. Two of three were
    app bugs.
  - A test that taps until something opens closes whatever else its earlier taps opened first: an open card covers the
    point a canvas hook returns (hooks see the canvas, not the page over it).
  - A test lobby's "strong" bots must be deterministic for what the test relies on: no random move.
  - A list that hides "what's done" must not key off "what's been created": a next round made ahead of its start
    isn't the round being played.

- **A defeat that never came** (Nov 9, [story](../docs/history/lessons.md#a-defeat-that-never-came-nov-9-2026)):
  - A test that leans on a test switch names the boss (`?boss=`) unless it checks every boss on purpose: START's pick is
    random, and a switch can fail for one boss in seven (`?mate=1` against Wrangler's pull or Sawyer's pawn first move).
  - A spec that fails now and then on a random pick: run it once per boss (`?boss=<id>`) before calling it flaky.
- **A report that looked paused in every room** (Nov 11, [story](../docs/history/lessons.md#a-report-that-looked-paused-in-every-room-nov-11-2026)):
  anything a player reads about a run (a count, a pill) is set by the thing that records it, not by one of the loops that feed it:
  a second loop (a room's) then keeps it going. Test it where the other loop runs (inside a room), by what's on screen.
- **Escapes lost as a pop-up opened** (Nov 11, [story](../docs/history/lessons.md#escapes-lost-as-a-pop-up-opened-nov-11-2026)):
  - A pop-up's, menu's or sheet's key and tap-away listeners go in a layout effect, never `useEffect` (which waits for a paint): a
    test presses Escape the moment it is in the page (a MutationObserver), not after looking at it.
  - Such a watcher waits for that pop-up's own class: `index.html` always holds a hidden `[role="dialog"]` ("Turn your phone upright").
- **The flaky batch of Nov 11, second half** (`docs/decisions/2026-11-11-flaky-batch.md`, batch 2):
  - A layout read straight after `setViewportSize` can come before the app's ResizeObserver (which runs before the next paint): wait
    for the boxes to hold over a few painted frames, then measure.
  - A tap aimed at something on a moving camera (a glide, a zoom back out of a room) is read again once the point holds still: a
    missed tap walks you off, and the camera follows you.
  - A state that changes after the judge (a timer's minute, a meter) is read from a per-frame watcher, not a 5 s poll: the judge took
    over 5 s on CI's desktop.
  - A value whose `null` means "everything" (`allowed`: every legal move) is checked as everything, never assumed to be a list.
  - An answer that can't be read is a failure, never `{}` taken for it; and a request the app waits on before asking again has a
    timeout (`AbortSignal.timeout`): one that never answered stopped the live line and every chat riding on it.

- **The flaky batch of Nov 12** (`docs/decisions/2026-11-11-flaky-batch.md`, batch 3):
  - A test hook's tap point is a point a finger can reach this frame: the middle of the part of the target that's on screen, not its
    middle (a guard's feet below a computer's room edge made his middle null once the camera rested). A check that passes only while
    the camera still moves is tested with the camera at rest.
  - The local server frees an idle Durable Object within seconds, and in-memory state (the town's chat) goes with it; on Cloudflare
    every app's heartbeat keeps the hub in use. A spec that reads in-memory server state across a long quiet stretch (a battle, a
    result screen) keeps the object in use, as other players would. Read the room id in the recorder's answers first: a new one
    means a restart, not a lost line.

- **The flaky causes of Nov 13** (`docs/decisions/2026-11-14-flaky-causes.md`; Eric: "fix the cause, not add a checker"):
  - A font that arrives after the first paint reflows the page (`font-display: swap`): the fonts are preloaded in `index.html`, and a
    text whose `normal` line height differs between fonts gets a fixed one. A test that measures "nothing moved" first waits for
    `document.fonts.ready`, so it measures its own effect, not the font's.
  - Every busy guard keeps its tap (Go out's `outNext`, then a way through's `passNext`): a test comment saying a tap "is dropped" is a
    game bug to fix, not a retry to keep.
  - "Wait until it holds still" in a test is `settled(page, read, ms)` (`e2e/helpers.ts`); a tap in the street town is `tapInTown`.
    Never a fixed `waitForTimeout` before a measure or a tap.
  - The tests' own requests (`page.request`, `request`, a route's `route.fetch()`) are Node's, not the browser's: a kept-alive connection
    the local server closed at 5 s idle came back ECONNRESET or "socket hang up" where a browser would send the request again. Since
    Dec 11 none reuses a connection (`playwright.config.ts` `noIdleReuse`), so no test retries one; a retry for it hid the cause.
  - Once the service worker has a page, `page.route` misses what the worker answers from its cache, and the app's `keepalive` saves
    (the inventory's, the results') unless the route was on before the worker took the page (Dec 11, shop.spec's inventory tap). A test that
    routes either blocks the worker or adds its route before the page loads and keeps it. Since Dec 11 every test blocks it
    (`playwright.config.ts`); a test of the worker itself opts in with `test.use({ serviceWorkers: "allow" })` and routes the first way.
  - Never `page.route(…, { times: n })`: as the last one is answered it turns the page's interception off, and a file asked for just then
    sometimes never comes (Dec 31: Chess Town left blank). Use `routeFirst` (`e2e/helpers.ts`).
  - A pop-up with a step in the history (`BackStep`) closes on the player's tap, never on a server's answer: its `history.back()` cancels
    a reload or a link under way at that moment (Dec 30: `page.reload: net::ERR_ABORTED`, the old page still up).
    One that has to wait for the answer (Edit name's Save, to show a refusal): a test waits for the window to close before it reloads or goes
    on, never for the server to have the change.
  - What the app keeps on the device is taken off as the next page starts (`page.addInitScript`), never on the page that's up: that one may
    write it again before it goes (Dec 30, the 50 v 50 party's screen).

- **The flaky causes of Nov 14** (`docs/decisions/2026-11-14-flaky-round3.md`):
  - A gesture is judged on the input's own times (`e.timeStamp`), at every step: a frame's check on `performance.now()` can run before
    a release that already happened. Check what the tool really sends before blaming it (Playwright's tap sends start and end together).
    And a frame's check counts from the first frame that saw the input: a frame can run between two events that came together (a
    pinch's two downs, Dec 5, [story](../docs/history/lessons.md#a-pinch-that-ran-you-a-square-dec-5-2026)). Whatever a frame decides
    early, an event stamped before the decision can take back.
  - A hook that subscribes in `useEffect` misses a change between its render and the effect. Listen with `useRedrawOn` (hooks.ts), or in
    `useLayoutEffect` where it sets a value: neither leaves a gap (`useFriends`, Dec 23,
    [story](../docs/history/lessons.md#the-friends-list-that-came-while-nobody-was-listening-dec-23-2026); the Squads party's window, Dec 24,
    `docs/decisions/2026-12-24-listen-hook.md`). `keydown-layout-effect.test.ts` finds the bare form. The same goes for a timer that redraws at a moment: pick the moment at drawing time
    and clamp its delay to 0, never "the next one after now" inside the effect, which can be past the last on a busy device (Squads'
    move replay stayed up until the next lobby message, Nov 23: `docs/decisions/2026-11-23-squads-replay-end.md`).
  - CI's trace is of the retry (`--trace on-first-retry`): for a retry-pass it shows the run that passed. The failure's own record is
    its error-context page snapshot; read that first.

- **The flaky causes of Nov 14, round 4** (`docs/decisions/2026-11-14-flaky-round4.md`):
  - A spec's tap on a town figure or place lands on the frame its point was read from (`townTap`, `tapInTown`: the frames held as the
    point is read). Never its own `__townAt` and click: a figure walking about moves off the point in the round trips between.
  - A test hook's tap point has room round it on its target (2 px, `clearAt`): a point on an edge becomes something else once a tap is
    rounded to a whole pixel.
  - Holding the frames for a test showed what a busy phone shows for a frame: anything placed by the frame loop (a card) is placed in a
    layout effect as it appears too.
  - A test that holds something the game times from its first frame (the bot across, 4 s) holds it from the page as that frame is drawn
    (an init script on the ready attribute), not after the test's own poll sees it.
- **The lobby chat spec's 1.8 s** (Nov 15, `docs/decisions/2026-11-15-flaky-lobby-chat.md`):
  - A moment the server times (the full lobby, 1.8 s before the votes) is checked from inside the page, in one frame: everything the
    check needs (the count, the line, the phase, the boxes) read together by a per-frame watcher put on the page before the moment
    begins. `watchFor` says only that each thing showed, not that they showed together. Never a string of round trips after it starts.
  - A spec run with `--repeat-each` gives each repeat its own queue pool (`test.info().repeatEachIndex`): repeats share module state.

- **The town specs' time** (Nov 16, `docs/decisions/2026-11-16-town-tap-speed.md`):
  - A margin between something read from the page and an action sent after it (a clock's pause, a hold) is bigger than the round trips
    between them on a busy runner (0.2 to 0.7 s beside a WebGL town), or both go to the browser together (CDP).
    Pausing the page's clock once a page is up is `holdClock` (`e2e/helpers.ts`), never a bare `pauseAt` a second on: it tries again (Dec 22).
    A wait for something on a room's or the town's own clock (at most 0.1 s a frame) is sized for a third of real speed, never its bare length (Dec 22).
    A page shows as soon as what's in sight is drawn; what comes later is made while it's looked at (the Champions tab drew every move first: 1.5 s, and 6 s on a slow phone, Dec 22).
  - A wait that has another way through (a glide) gives up as soon as it can tell, counted in frames, not after a fixed time.
  - A town load costs 5 to 9 s on software WebGL: a spec opens the town once it needs it, signed in first.
  - A test of a game's real-time window (the town chat's 15 s wait) holds the page's date (`page.clock.setFixedTime`) and moves it,
    never racing real time with round trips (Dec 2, [story](../docs/history/lessons.md#a-15-second-wait-raced-by-the-test-dec-2-2026)).
    Not `pauseAt` for longer than a moment in the town: it stops the live line, and the local server forgets a room after about 10 s.

- **A mate the test walked into** (Nov 20, [story](../docs/history/lessons.md#a-mate-the-test-walked-into-and-a-figure-measured-before-it-came-nov-20-2026)):
  - A spec that just needs a move plays `pickMove` (`e2e/helpers.ts`): a move the game takes, quiet, never one that lets the boss mate at
    once. Never a picker of its own: blind pawn pushes against a real engine lose by move 5 now and then, and the match ends early.
  - A shared fix replaces every copy, not only the one that failed (Nov 22: Smudgy's own picker, left out on Nov 20, walked into Qxf2#).
    A spec's `yourMove` fails at once when the battle has ended, naming its end (`smudgy.spec.ts`'s `ended`), never after a 90 s wait.
  - A test that plays against a boss picks its moves with `pickMove`, its own choice as `prefer` (Nov 30, Boingo's pie: the plan's
    4.h3?? let in Qxf2#; the sweep that routed the rest: `docs/decisions/2026-11-30-pickmove-sweep.md`).
  - A check on the boss select's stage figure waits for its paint (`figureDrawn`): it comes with the match's chunk, and a first tap can beat it.

- **A battle a move longer or shorter than the test assumed** (Nov 23, the pipeline sweep's N5, `docs/decisions/2026-11-23-e2e-end-hook.md`):
  - A test of what comes after a battle (the result screen, XP, rewards, quests, what's kept) ends it with the hook, `endBattle` in
    `e2e/helpers.ts` (win, loss or draw, through the battle's real end); only a test of playing a battle plays it to its end. A spec that
    plays real moves to reach a screen assumes how long the battle lasts, and any engine or boss change ends it a move early or late.
  - A test of playing that needs the battle to last N moves plays strong moves (the engine's best, as xp.spec's `playOwnMoves`), not quiet ones.
  - Strong moves fill the boss's meter soonest too: a test that plays past about 10 turns takes his ultimate out (`?ult=0`, which isn't a
    test game), or its ice can end the battle for it (xp.spec's kept game, Dec 4: Ginger's Blizzard a turn early, then mate). A wait for
    your turn says how a battle ended (xp.spec's `yourTurn`), so a real mate isn't read as the app stopping early.
  - In a raid with bots, their votes pick the crowd's move, so no pick of the test's keeps the battle going. A test that needs the battle to
    reach a move plays another battle when one ends first (grex.spec's char test, Dec 3).

- **A trigger pulled into a Slam already on its way** (Nov 21, [story](../docs/history/lessons.md#a-trigger-pulled-into-a-slam-already-on-its-way-nov-21-2026)):
  - A test that pulls the test trigger (`triggerUltimate`) states that it took (`powers.ultNext`): it's refused while an ultimate is
    warned-and-coming or under way, and a later one from the meter then passes for it. The test sets its moment up only when nothing is
    pending (`powers.warned`, `powers.ultAt`), never counting on the meter staying low.
- **A zzz read cleared while the last frame still drew it** (Nov 25, `docs/decisions/2026-11-25-town-afk-drawn-race.md`): a hook's "drawn"
  (`__townHere().drawn`, `tag`, `dressed` and the like) is what the last frame drew; the state it follows (a server's answer, a timer)
  changes between frames. Poll the state and what was drawn together, in one read (`[zzz, drawn]`), never one then the other: the
  second read can come before the next frame.

- **A server starved by the browsers beside it** (Dec 2, [story](../docs/history/lessons.md#a-server-starved-by-the-browsers-beside-it-dec-2-2026)):
  - A test that failed waiting on the server (home not drawn, a fetch slow, "recovered on attempt 2" in the job log) is first read as
    the server's CPU: probe its answer time beside the specs and sample its CPU from `/proc`, before touching the test or the app.
  - The browsers run a step below the e2e server (`e2e/browser-nice.sh`, playwright.config.ts); a change to how either starts keeps
    it so. Lower the browsers, never raise the server: raising needs SYS_NICE, and Chromium then raises its own threads too (a page's
    script went unanswered for 55 s on CI).

- **A fake engine container with no limits, twice** (Dec 3, #1194, [story](../docs/history/lessons.md#a-fake-engine-container-with-no-limits-twice-dec-3-2026)):
  - A fake of the engine container models its limits: the moves one search takes (`ENGINE_SERVER.movesMax`), the time each search costs
    by its nodes, and the one queue every lobby shares, with a request's 12 s from when it's sent (`ENGINE_SERVER.requestMs`). Every test
    and sim that answers for it goes through the one shared fake (`packages/server/test/engine-fake.ts`: `serveAll` with a clock,
    `ContainerQueue`), and a limit the container gains is added there first. A rule the fake doesn't hold is a rule no test can see.
  - Two lists that must name the same things are one function both use (`jobMoves`: what a judge's board carries and what the engine
    server is asked). A test of one list checks the other too.

- **Two guests for one page** (Dec 3, [story](../docs/history/lessons.md#two-guests-for-one-page-dec-3-2026)):
  - A page's account id comes from `pageAccountId` (`e2e/helpers.ts`), which waits for the page's session cookie. A bare /api/me just
    after `goto` can race the app's first one: two guests, and the rows a test writes go on the one the page never plays as.
  - A "no wait" promise is checked by the server's own measure (the first answer already has the game, within its hold), never the
    test's wall clock: a loaded runner's round trips are not the server's wait.

- **A beat skipped by a stalled page, and a bounce on empty squares** (Dec 13, [story](../docs/history/lessons.md#a-beat-skipped-by-a-stalled-page-and-a-bounce-on-empty-squares-dec-13-2026)):
  - A moment's beats keep to the clock (every screen sees the same beat at the same time), so a page that draws nothing for seconds skips
    them. A spec that watches for a short beat times the frames too (`watchFrames` in `e2e/helpers.ts`) and excuses a missed beat only when
    a stretch with no frame covers its whole window, saying the stretches when it fails. Never excuse a beat without that proof.
  - Before calling a flake a stall, check that the rules did the same as the passing retry (moves, events, line-up) and that the turn ran
    its full length: a stalled page runs long, a cut-short moment runs short.
  - A power that can come to nothing (no pick) still shows on something real: Big Boy's free bounce spots land on the crowd's pieces.
- **A layer that woke by a clock that had stopped** (Dec 22, [story](../docs/history/lessons.md#a-layer-that-woke-by-a-clock-that-had-stopped-dec-22-2026)):
  - A part that redraws itself at its own times (`useWake`) reads `Date.now()` as it draws. A `now` from its props is when its parent last
    drew, so by it the beat it woke for hasn't come. A unit test draws it once and never draws its parent again.
- **A new default that moved nearly every boss spec** (Dec 23, [story](../docs/history/lessons.md#a-new-default-that-moved-nearly-every-boss-spec-dec-23-2026)):
  a change to a default moves every test that never set it. Set the tests' own value in `e2e/helpers.ts` in the same PR, and keep one test of the new default.

## Eric's rules hold

- **A God King move that moved the whole page** (Dec 2, [story](../docs/history/lessons.md#a-god-king-move-that-moved-the-whole-page-dec-2-2026)):
  - A class every screen of a mode shares (`bf-frame`) goes on every screen that mode's phases can show: list them from the router
    (App.tsx's phase switch), not from the common path. A rare path (a power, a reveal) is a screen too.
  - "Nothing shifts" is checked through the moment itself: the boxes of the side menu, the board and the dock, every frame, against the first.

- **A boss's sounds are its own** (Nov 18, [story](../docs/history/lessons.md#chandy-played-other-bosses-sounds-nov-18-2026)):
  - A boss never plays a sound from another boss's pack, not even as a placeholder: a placeholder ships. Until its own pack
    exists, a cue is silent or the app's own (the soft `pop`). Its own sound is named after its pack (`chandy…`) **and** made
    from its own module (sound.ts's MAKE): a name alone can hide another pack's sound.
  - `packages/app/test/boss-sounds-own.test.ts` checks every boss's kit, select sound, intro cues and board art; a new boss adds
    its line to its `PACKS` (and its effects file to `FX_FILES`).
- **Don Dough's music that never started** (Dec 2, [story](../docs/history/lessons.md#don-doughs-music-that-never-started-dec-2-2026)):
  - A rule about *when* something happens ("his theme downloads the moment you challenge him") is put at every way in to it: list the
    ways (the street's door, a room's Challenge card, the boss menu) and give each one a test that checks the moment, not only the end.
  - A late async result is kept whenever what it was for is still on (the battle), not only while the step that asked for it is: a
    token bumped by a step's end drops a result the next step needed.

- **An options panel that disappeared** (Oct 25, [story](../docs/history/lessons.md#an-options-panel-that-disappeared-oct-25-2026)):
  - Eric's standing rules are in [`docs/rules/eric.md`](../docs/rules/eric.md). A change that breaks one, or edits a test that
    guards one, needs his OK first. Above all, the default for every change: nothing hidden behind another tap (greyed
    instead), nothing shifts; screens already built aren't swept for it, and exceptions are Eric's to name.
  - A brief lists the rules of the area it touches; a PR lists every test check it changed or removed and whether one guards
    a rule. A clash between Eric's new words and a standing rule is a question for him, not a call to make.

## Explaining the game

- **A countdown that seemed to fire early** (Oct 15, [story](../docs/history/lessons.md#a-countdown-that-seemed-to-fire-early-oct-15-2026)):
  - A clock the player plays against is on screen all the time, in one place, readable at a glance, in the same
    rounding as any countdown over the board (the dock's `DockClock`): never only inside a line that changes.
  - Before hunting a "fired early" bug, work out the player's own time on the path they really played (bank,
    increment, pace), check it against what they last saw, and test that path.

- **A saw the boss crossed** (Oct 17, [story](../docs/history/lessons.md#a-saw-the-boss-crossed-oct-17-2026)):
  - A limit that refuses a move, or lifts for one (the only way out of check), says so on screen in the power's words
    (`refused.ts`): a piece that only goes back, or a boss crossing his own saw, reads as a glitch.
  - Before fixing "the boss broke the rule", rebuild the position from the screenshot and list its legal moves: the
    rule's own exceptions come first.

- **Street-town taps on CI** (Nov 13, `docs/decisions/2026-11-13-street-town-taps-on-ci.md`):
  - A spec taps a figure or a place in the street town with `tapInTown` / `quickTap` (e2e/helpers.ts), never a separate press and
    release: a slow frame between them is a run. It waits for the view to hold still in drawn frames, not wall time: at a few frames a
    second, reads 100 ms apart see a gliding camera as at rest.
  - A tap point that's null for a whole wait is a placement question before it's a timing one: under the chase camera, a figure behind
    you sits at the box's foot and fades out, and you stand in front of a door you just walked to.
  - A test that acts at a step of the app (loses the context "while Loading", reads a fade) is triggered by that step itself: a
    MutationObserver on the card's line, a hook, or the state's own clock. Never "the first sampled frame where…": frames on CI are about
    100 ms apart and a cached step can begin and end between two (Dec 11, `e2e/town-street-render.spec.ts`, the context lost while loading).

- **Hollow's dark at Babur's mate** (Nov 11, [story](../docs/history/lessons.md#hollows-dark-at-baburs-mate-nov-11-2026)):
  - Code shared by every boss draws nothing of one boss's (his effect, his color): a boss's own look goes in its kit,
    and a test walks every kit (king-attack.test.ts: each boss's hits and mate its own).

- **His words over his face as he grew** (Nov 14, [story](../docs/history/lessons.md#his-words-over-his-face-as-he-grew-nov-14-2026)):
  - A speech bubble stands on the drawing shown now: a figure whose height or place changes (grows, leaps onto the board) carries its
    heights from the art (measured in a unit test), never one number per character, and a check measures the bubble against his head.

- **A cleared browser marked again by its own open tab** (Nov 15, [story](../docs/history/lessons.md#a-cleared-browser-marked-again-by-its-own-open-tab-nov-15-2026)):
  - "A fresh browser" in a test is a new context (`browser.newContext({ ...test.info().project.use })`), never the open tab's
    cookies and storage cleared: that tab's requests already on their way answer after the clear and set them again.
  - A failure that only passes on CI's retry may be hidden by the retry's trace (it slows the page): repeat it locally with
    `--trace off`, and log requests in the test instead.

- **Windows lit over Chandy's Swamp** (Nov 16, [story](../docs/history/lessons.md#windows-lit-over-chandys-swamp-nov-16-2026)):
  - A frame's bookkeeping never caps silently: a list that's full grows (or fails loudly in tests), never drops what comes after.
  - A home you can see into (no solid front) is open: nothing of the town may stand inside its box (`street.ts OPEN_HOMES`).

- **Off the first load is onto the first tap** (Nov 17, [story](../docs/history/lessons.md#off-the-first-load-onto-the-first-tap-nov-17-2026)):
  - Work moved off the first load still runs: find which tap now pays for it, a fast one (every e2e test taps within a second of home).
    Load it when that tap is next (the box or sheet before it), and keep the screen until it's here, never a blank one between.
  - Tests wait for it once, in the shared helper, where a player would have it (`matchScreens`), never with a longer timeout per test.

- **Babur's pump in the taller bar after a toss** (Nov 17, [story](../docs/history/lessons.md#baburs-pump-in-the-taller-bar-after-a-toss-nov-17-2026)):
  - A layout is measured from settled state (a figure at rest in its place, `figureRestBox`), never from what's drawn this moment: a
    turn, a hop or a mid-animation frame changes the box for a moment, and a measure taken then can stick for the whole match.
  - A test reads a layout after a resize only once two frames have run (Dec 19, `2026-12-19-flakes-friends-and-resize.md`): what
    re-fits in a ResizeObserver changes only in a frame, so a read straight after the resize sees the new size with the old contents,
    a state no frame paints. "Holds still" watches every box the test measures, not one of them.
  - A screen's "settled" mark for tests covers every late part it draws (the account, then the friends list), and says when one failed
    to load: a page missing a section is never compared.

- **The FAQ follows the rules** (Oct 11): a PR that changes a rule, a number's meaning or a boss updates its words in `packages/app/src/faq/content.ts` in the same PR; numbers there come from the settings objects, never typed in.

- **A test never waits to catch a moment live** (Nov 22, main's run on d30c64b: a shared floor's test polled for Grex's turn and
  it passed between two polls): a phase that can last under a second (a boss's quick turn, a reveal, a banner) is recorded every frame
  by an init script and read afterward; poll only for states that hold until the player acts.
- **A recording read whole on every poll** (Nov 27, `docs/decisions/2026-11-27-birdie-flakes.md`): a test that polls a per-frame
  recording copies out only the frames since its last read (`recorded()` in `e2e/birdie.spec.ts`). Copying all of it each time stalls
  the page longer as it grows, and the stall lands on the moment being timed.
- **A per-frame recorder sees only the frames drawn** (Nov 27, `docs/decisions/2026-11-27-rides-test-pace.md`): CI's software WebGL can
  draw a phone's town 3 or 4 frames a second, so a moment the test must see drawn lasts well over a second there. Slow it with a test
  hook (`__townPace`), never a shorter check; prove it with the CPU slowed (CDP `Emulation.setCPUThrottlingRate`).
  Never assert how many frames were drawn (Dec 19, #1549: "more than 5 mid-walk" and "more than 10 through the change" each failed
  on CI at 4 and 10): assert what the frames show and that they reach the screen the change ends on. Nor that the frames drawn differ
  (Dec 19, #1553: a slow runner's few drew one move frame): check each drawn frame against the time or progress it was drawn at.

- **A typed "hello" that never left** (Nov 25, [story](../docs/history/lessons.md#a-typed-hello-that-never-left-nov-25-2026)):
  - Code that passes a message between two protocols forwards it whole (spread it, leave off only what the other side can't take),
    never rebuilt field by field: a field added later is dropped silently.
  - A feature added to every mode gets one real use in each mode's e2e (a typed line in a lobby, a team match, a 1 v 1), not only in one.

- **Folio's Draft that never came in the smoke** (Nov 25, [story](../docs/history/lessons.md#folios-draft-that-never-came-in-the-smoke-nov-25-2026)):
  - A passive's test switch (`?power=<passive>`) makes its condition certain from its start, whatever the engine plays: a fixed start
    position where needed (BALLOON_TEST_MOVES, REPAINT_TEST_MOVES), proved over every reply in a unit test. A crowd line in the smoke
    that bets on the engine's choice (SMOKE_FIRST) is a patch, not the fix.

- **The town that never went away** (Nov 27, [story](../docs/history/lessons.md#the-town-that-never-went-away-nov-27-2026)):
  - A screen's test hooks go on and off together (`setHooks`, window-hooks.ts); a hook taken off by hand is one forgotten.
  - No JSX at module level: Preact writes each vnode's place into it, so a constant vnode keeps the last screen it showed in alive.
  - A screen that holds big pictures lets go of its refs as it closes; a heavy flow (a battle and back) gets a memory number on a
    slowed phone (`e2e/mem-probe.js`, the tower's "memory across two floors"), and a leak is found by its retaining path, not by guessing.
  - A function put on a DOM element holds its screen's closure, and an old vnode can hold the element: take it off as the screen closes,
    and empty its big canvases (Dec 22, [story](../docs/history/lessons.md#the-town-held-by-its-own-canvas-dec-22-2026)).

- **Tests that assumed something of a random position** (Nov 28: Squads' Cheat lines "always 3", the Relay replay's "a quiet move"):
  - A position the bots reached at random may have any number and kind of legal moves (in check: two replies; every move a capture). A
    test that needs a move prefers the kind it wants and falls back to any legal one, and names the position if none fits; a count of
    lines or arrows is `min(n, legal moves)`. A fixed, scripted position is the only place to rely on a move's kind.
  - A random reward is the same (Dec 19, scoresheets.spec on #1552's run: "1/3" met a 2-in-100 Transcendent, which fills 3/3): a test
    that shows what came reads the roll the server stored and expects what the rule gives for it (`slotsUsed`), never the common case.
  - A battle's first position is a boss's, not always the starting one (Dec 4, tower-party.spec, `docs/decisions/2026-12-04-tower-party-pick.md`):
    Big Boy's snack takes the crowd's d2 or e2 pawn before move 1, so a fixed `e2e4` was refused on half his floors and the floor waited out
    the team's clock. Where the bosses aren't fixed (a tower floor, a dealt raid), read the position and the allowed moves from the page
    and play `pickMove`'s.
  - Repeating a spec whose tests make an admin (`asServerAdmin`: one address a file and project) with several workers lets each copy take
    the address from the copy before, and the server then refuses the earlier page's admin controls while the page still shows them.
    Repeat such a spec with `--workers 1`, as CI runs a file's tests (Dec 4: the flake hunt's "🏆 win that didn't happen" was this).

- **Scores set across the lobby, cut by team** (Dec 2, `crowd.spec.ts:7`, `docs/decisions/2026-12-02-flaky-crowd-cut.md`): a test that
  sets standings to put you through sets them where the rule draws its line (a 50 v 50's cut is a team's line). Who lands on your team
  is a random draw, so scores set by place in the whole list left you below your own line about once in 600 runs.

- **The town's wandering bots in tests** (Nov 28: town-ranked twice, town-rows): each device's bots walk and sit where they like, so a
  test that taps a table, a player or a square, or walks to a fixed square, holds them as the town opens (`__townStill`). A test
  about the bots themselves is the only one that leaves them free.

- **A scene's end is a state, not a stop** (Nov 30: the Stranger back on his mark beside floor 11's bosses): ending something drops it
  from the scene; don't reuse a "stop, start again later" path for it. A recorder that skips frames where the thing "isn't running"
  can't see it come back: record every frame after the end too.

- **Compare layout boxes with `expectSameBoxes` (e2e/helpers.ts), never exactly** (Dec 3: xp.spec and profile.spec failed with nothing
  moved, 341.1 against 341.09999999999997): a box, a difference of boxes or a list of them is "the same" to 0.1 px; exact `toBe`/`toEqual`
  fails on float noise once a layout is fractional (a centered column, `zoom`). In an `expect.poll`, `toBeCloseTo(v, 1)`.
- **A measure inside a scroller reads the scroll** (Dec 3, the 50 v 50's standings jumping back on every update): a box's on-screen top
  (`getBoundingClientRect`) inside a scrolled element is moved by the scroll. A size or padding worked out from it, and written back into
  that scroller, chases the player's scroll at every render. Measure the laid-out place (add `scrollTop`), or put the scroll inside the box
  you measure; check any measured layout scrolled, not only at rest.
- **A pick at the clock's edge waits for the game's moment, not the screen's** (Dec 3, [story](../docs/history/lessons.md#a-pick-inside-the-late-pick-grace-dec-3-2026)):
  the game takes a pick up to `lateGraceMs` (300 ms) past a deadline as made in time, so what starts at the deadline on screen (an amber
  clock, Extra time) starts for the game only that much later. A test that needs the later state waits in the page for
  `Date.now() > deadline + lateGraceMs` before it acts.
- **A wait for something the game does under its loading card waits for the card** (Dec 5, [story](../docs/history/lessons.md#the-town-back-after-a-lost-context-on-a-busy-runner-dec-5-2026)):
  a town load (the first, or again after a lost context) has no time cap, so a test waits for `.town-loading` to go with a load's budget
  (40 s, as `openStreet`), never an `expect.poll` default of 5 s. A PR that turns a quick step into a load greps the specs for every wait on it.
  A spec's own `reload()` into a match or its queue loads the match's chunk again: `await matchScreens(page)` after it, before any 5 s check
  (Dec 9, `docs/decisions/2026-12-09-friends-party-reload-flake.md`).
- **A figure's entrance is no pose he keeps** (Dec 8, [story](../docs/history/lessons.md#words-placed-against-a-frame-of-his-entrance-dec-8-2026);
  twice in two days on Smudgy's words): anything measured from his drawing while it plays his entrance (a bubble's place, a size, a reach)
  is measured again once he stands, or taken from his rest pose. A check on it says its line during the entrance and measures it at rest.
  Nor is one frame of his breath (Dec 11, Moo): a place kept through his idle holds at its highest frame, not only the one it was taken on.
- **A fix is checked against the screenshot it answers** (Dec 8, [story](../docs/history/lessons.md#a-fix-checked-against-the-window-not-the-screenshot-dec-8-2026);
  Eric asked twice): lay the fix's still beside Eric's, at his window, and say for each of his points what changed in it. "Inside the window" is
  not "whole": a figure is measured against every box that clips it (an `overflow` other than visible), which may end well inside the window.
- **A figure is never smoothed up; a picture's scale is counted in the screen's own pixels** (Dec 9, [story](../docs/history/lessons.md#a-figure-smoothed-up-by-a-rule-written-in-css-pixels-dec-9-2026);
  Eric's rule): a figure drawn bigger than its picture is drawn nearest; only drawn smaller is it smoothed. Use `smoothDown` (town/sharp.ts)
  with the canvas's pixel ratio, never a threshold in CSS pixels. A new figure draw, or a new picture filter in the street's engine, follows it.
- **A path that skips a load's card skips what the card waited for, too** (Dec 9, [story](../docs/history/lessons.md#work-a-card-waited-for-left-running-where-the-card-was-skipped-dec-9-2026)):
  work a loading card hides (riders' frames, pictures, uploads) must not start on a path that never shows that card; hold it until the card's
  load, or do it under the card that does show. Measure such a path with the preview's busy town (`?crowd=25&crowdRides=12`), not an empty one.
- **A sequence a player must see step by step steps on drawn frames, never on timers alone** (Dec 11, [story](../docs/history/lessons.md#a-replayed-ply-never-drawn-dec-11-2026)):
  a busy page can go 100 ms or more without a frame while its timers still run, so a step on a timer can come and go unseen. Start
  each step's wait in the frame that draws the one before (`afterDrawn`, `hooks.ts`).
- **A rule's test checks the rule, not one way of breaking it** (Dec 11, [story](../docs/history/lessons.md#art-painted-at-import-past-the-lazy-art-test-dec-11-2026)):
  "art is made on first use" was tested by counting `lazyAnim` builds, so parts painted at import slipped past for a month. Measure what
  the rule is about (here, the code a module runs as it loads: `test/lazy-art-paint.test.ts`).
- **Whoever draws a picture sets its smoothing; nothing inherits it** (Dec 13, [story](../docs/history/lessons.md#the-town-shops-table-blurred-by-the-shoppers-before-it-dec-13-2026)):
  a draw that turns `imageSmoothingEnabled` on leaves it on for everything after it in the frame (a 2D canvas and the engine's pen alike).
  Pixel art sets nearest right before it draws; a figure drawn smoothed restores it (or uses save/restore). Look at stills at pixel ratio 1.
- **Measure a blur before naming its cause, and test a rule where it switches** (Dec 17, [story](../docs/history/lessons.md#erics-pawn-blurred-on-the-plaza-zoomed-out-dec-17-2026)):
  the third blurred figure looked like another smoothing leak, but the pixels showed the GPU filtering a figure drawn 0.94x on its own.
  Read the figure's own pixels against its picture at the sizes players really get (zoomed out, a shorter window, a laptop), and check a
  size threshold on both sides of it: the Dec 9 guard skipped everything under 1.05. One rule lives in one place that every drawer reads
  (`town/sharp.ts` `SHARP_DOWN`: the rooms and the street's shader). A picture made from other pictures (a ride's frame) can hold a blur
  before anyone draws it: copying a picture at its own size onto a fraction of a pixel with smoothing on blurs it by half a pixel, so
  put it on whole pixels and copy it nearest (`rides.ts` `frame`).
- **What can show next is loaded before it's asked for, whole** (Dec 17, [story](../docs/history/lessons.md#three-flakes-on-dec-17-two-loads-on-first-use-and-a-freeze-the-rules-couldnt-give-dec-17-2026)):
  a picture set (an item's loop, a ride's frames) goes up with its first frame, all of it; a screen's code loads when the tap to it becomes
  possible (a table's card, home's play buttons), not on the tap. A load on first use costs a blank or a still on a slow phone, and shows
  in CI only on a slow runner. A test checks the first use itself (no frame drew the still alone), not only that it passes in time.
- **A check reads one moment** (Dec 18, [story](../docs/history/lessons.md#three-checks-that-read-the-wrong-moment-dec-18-2026)): a
  screenshot and the picture it's compared with come from one held frame (`townHeld`), never two reads seconds apart: an animated
  figure's frames differ (the chirp's idle frames hide different parts of the pawn). A check of what a tap shows after a server write
  waits for that request's answer first (`page.waitForResponse`), then gives the screen the usual 5 s, so a slow CI server isn't read
  as the screen being wrong. A wait for something the page shows only in a drawn frame (your square, a pawn's move) counts drawn time, each
  gap between frames for at most a second (town-controls.spec `ranOn`), so a CI page that draws nothing for seconds isn't read as the game
  being wrong. And it counts from the page having the finger's press, not from the test sending it: a busy page gets to it seconds later (Dec 29).
- **A test that sets quests, rewards or a streak stays in one XP day** (Dec 14; `docs/decisions/2026-12-14-xp-day-turn-tests.md`): the day
  turns at 08:00 UTC (and the week on Monday), and a test begun a moment before had its game dealt or paid the next day's. Call `oneXpDay`
  (`e2e/helpers.ts`) first; a whole spec of them does it in a `beforeEach`. **Dec 17, the third time (`e2e/xp.spec.ts:467`, +470 for +170;
  `docs/decisions/2026-12-17-test-quests-hold.md`):** a guard each spec must remember is a checker, so the `?quests=` switch itself now
  holds its list whatever the day (the server's `setTestQuests`, `hold`). `oneXpDay` is for what that switch doesn't set: the daily
  reward and a streak. A test switch that sets state for "this test" sets it so no clock can change it under the test.
- **A unit test with a fixed date (`T0`) ages** (Dec 14): code that reads today's date (`Date.now()`, as the admin pages do) sees a fixed
  `T0` grow older every day, and a block that appears after N days showed up above the table the test read. A test that reads a page
  rendered at today's date finds its rows inside the one table it means, never the first match on the page.
- **A clip on a box clips its fixed children too** (Dec 18; `docs/decisions/2026-12-18-crowd-leaderboard-clip.md`): `clip-path`, like
  `transform`, `filter` and `contain`, reaches every child, a `position: fixed` sheet or pop-up as well. Before clipping or transforming a
  box, look at what opens inside it (the crowd's mini tower holds the full Leaderboard sheet).
- **A boss test that steers a move off the engine's best turns the Last Stand off** (Dec 18, [story](../docs/history/lessons.md#the-freeze-that-waited-for-a-re-pick-dec-18-2026)):
  a move picked for what it leaves the next turn (`freezeCanCome`, `lasts`, a pawn's step for room) can be a blunder, and the God King's
  Last Stand takes it back: the crowd must pick again, and the test waits for a turn that never begins. Solo, load it with
  `?laststand=0`, unless the Last Stand is what's tested; online, where there's no switch, pick the best of the moves you keep by the
  engine's scores (pig.spec `bestDuel`). A test waiting on the next turn after a move checks the move landed, not only that the phase moved.
  A test that counts moves past your fifth plays another when one is taken back (Dec 29, battle-tower-shared.spec `playTo`).
- **A box sized to fit holds its fullest state from the start** (Dec 18, [story](../docs/history/lessons.md#the-finals-vote-card-grew-as-the-bots-picked-dec-18-2026)):
  when what arrives live (a pick, a name, a button) can make a box taller, keep the room for its fullest state from the first frame, so nothing
  below it moves and a fit check reads the same at any moment. A fit check made while live data is still arriving is a check of luck: size it
  and check it at the fullest state (every Copy showing), and check that the box holds still as the data comes in.
- **A screen hands over only once the next one is set** (Dec 19, [story](../docs/history/lessons.md#the-main-menu-flashed-between-the-token-maze-and-a-minions-fight-dec-19-2026)):
  never close one screen and then start async work for the next, or the app draws whatever lies under both (home) for a moment. Keep the
  first until the second is set, under a cover, and lift the cover once the second has drawn. Check it by sampling every frame through
  the change (the token maze's `watchFrames`/`noFlash`), both ways; a test that only waits for the next screen can't see a flash.
- **A camera that stopped following after a fight** (Dec 19, [story](../docs/history/lessons.md#the-token-mazes-camera-stopped-following-you-after-a-minions-fight-dec-19-2026)):
  what the frame loop draws is written in one place, the drawn scene, each frame. Never keep a ref beside it to the same object and then
  give the ref a new object (`ref.current = {...}`): the loop and the drawing part ways for good. A test of a camera or anything drawn
  reads where the thing is drawn on the screen, not the state that's meant to drive it.
- **One dropped request never leaves a screen on "Loading…"** (Dec 21, [story](../docs/history/lessons.md#the-friends-page-stayed-on-loading-dec-21-2026)):
  whatever a screen waits on goes through `api()` (its time limit), is asked again once by itself when it fails on the way, and then the screen says why
  with Try again (`AccountTrouble`), and comes right by itself when the server's back (`useAskAgain`, Dec 24). A tap that wasn't saved says
  so (`sayWhy`), never `.catch(() => undefined)`. A test drops the first request (`route.abort`) and fails the next ones.
- **What starts a moment on the server's clock waits until the screen can draw it** (Dec 21, [story](../docs/history/lessons.md#the-versus-moment-ran-out-behind-the-loading-screen-dec-21-2026)):
  a request whose answer can start a timed moment (a queue's ask that meets a waiting opponent, a join) goes out once the screen that shows
  the moment has loaded (its lazy chunk: `game.preload()`), or the moment runs out behind the loading screen on a slow phone. A test of
  such a moment on a page it opens records that page from its first frame (`watchSpans(page, …, { fromNextLoad: true })`), never a read after `goto`.
- **An answer to a question nobody is asking anymore reaches no one** (Dec 22, [story](../docs/history/lessons.md#turning-chat-on-in-the-town-missed-the-lines-already-said-dec-22-2026)):
  when a feed reopens or starts over while its request is out, the old answer is dropped, never taken as the new one's (its count skips
  what the new one still needs). A test holds the old request out across the change (`page.route`), then answers it.
- **What the player is waiting for never waits for an engine's answer that can't change it** (Dec 22, [story](../docs/history/lessons.md#the-snowmans-clock-ran-out-then-20-seconds-of-nothing-dec-22-2026)):
  a turn with no move in it is ended, not scored. A test of a timed ending runs with the engine silent too (`hold.on`), not only with one that answers at once.
  The same loss on every path (Dec 24, [story](../docs/decisions/2026-12-24-dead-time.md)): solo, party and refereed match each get that test.
- **A copy kept for speed never outlives a moment a countdown points at** (Dec 24, the same story): near the moment it's kept as briefly as while it runs.
- **Taking something off the page: search the specs for it first** (Dec 22, [story](../docs/history/lessons.md#birdies-test-read-a-figure-that-wasnt-on-the-page-dec-22-2026)):
  a spec may read a hidden copy (`.place-bar` on a computer). Search `e2e/` for its class, and list those specs for its file in `e2e/areas.json`.
- **A limit in a boss's rules is held by the shared code, and its test plays past it** (Dec 22, [story](../docs/history/lessons.md#the-snowmans-two-avalanches-were-six-dec-22-2026)):
  a test that only reads the number proves nothing. Play the battle long enough to go over the limit, for every boss that has one.
- **A rule about how a small picture is enlarged never makes it sharp** (Dec 22, [story](../docs/history/lessons.md#erics-pawn-ragged-a-fourth-time-dec-22-2026)):
  smooth shapes are made as big as they ever show (`town/you-figure.ts` `yourPx`) and only shrunk, by averaging (`world/averaged.ts`), never
  nearest. When a fix keeps coming undone, ask what every version of it kept (here, one small picture). A guard compares the screen with the
  right answer made on its own (the shapes drawn at that size), never with the picture that was drawn. A comparison with `NaN` is always
  false: a check that reads nothing must fail.
- **What's kept once a game is decided is the decided game** (Dec 23, [story](../docs/history/lessons.md#a-won-board-that-was-scored-again-on-every-reload-dec-23-2026)):
  never the last step before it, played again on every load. And a board put back on the screen is compared with how it stood, its side at the foot too: the
  position alone can be right with the board upside down.
- **A picture made at a whole size is drawn at that size** (Dec 23, [story](../docs/history/lessons.md#name-tags-dimmed-between-two-sizes-dec-23-2026)):
  small text made at 9 px and drawn at 8.5 goes dim on a 1x screen. Round once, and use the rounded size for both.
- **A late cancel says what it cancels** (Dec 23, [story](../docs/history/lessons.md#a-canceled-search-that-ended-the-next-ones-game-dec-23-2026)):
  an ask that can be answered after a newer one has begun carries its own id, and so does its cancel. Test the two overlapping. A bug
  that won't repeat isn't disproved until you've seen the request reach the right place.
- **A drawn board isn't a position** (Dec 23, [story](../docs/history/lessons.md#the-storm-threw-your-king-and-the-screen-went-with-it-dec-23-2026)):
  a piece in the air is off it, a king too. Whatever asks the chess rules (check, the game's end, moves) gets the game's position. When one reader
  of something shared breaks, check every other reader in the same fix. A test that fails on a missing element: look at its saved page for "Something went
  wrong" before blaming the reading, and when load doesn't bring a failure back, vary the position.
- **While a move is taken for the player, nothing else plays that turn** (Dec 23, [story](../docs/history/lessons.md#the-darks-move-played-a-turn-late-dec-23-2026)):
  a locked board isn't a locked turn. The rule sits in the match, checked by every command (your move, the God King, items), not only on the button.
- **A retry has an end, and a rejoin sends the whole screen** (Dec 23, [story](../docs/history/lessons.md#the-turn-two-devices-passed-back-and-forth-dec-23-2026)):
  whatever is asked of another device counts who was asked, and a loop fixed in one place is looked for in every other. A message about
  something during a turn is sent with `remember` false and sent again after the turn, never kept in its place.
- **A new key is a new canvas, so it's drawn again** (Dec 24, [story](../docs/history/lessons.md#the-woodpecker-that-left-after-his-first-peck-dec-24-2026)):
  the effect that draws a canvas depends on whatever its `key` does. A test of a drawn figure reads its pixels, after the moment that changes it.
- **An update lands under every open page** (Dec 24, [story](../docs/decisions/2026-12-24-updates-under-open-pages.md)):
  an ask the server holds open treats a server error as a dropped connection and asks again, with an end. An id the server sends (an item, a
  champion, a crate) may be newer than the page: look it up before drawing it, and say to reload if it isn't there.
- **Finding nothing is an answer to keep, and art is drawn ahead for the next moment only** (Dec 24, [story](../docs/decisions/2026-12-24-no-place-searched-once.md)):
  what's looked for on a timer remembers that it found nothing, with all it read, until that changes. Count the frames a warm-up draws: only what the next
  moment can show. A change to a boss's figure, words or warm-up runs his `@perf` test, before and after: CI never does.
- **What shows is in its place already** (Dec 24, [story](../docs/decisions/2026-12-24-card-in-place.md#the-story)):
  a thing placed by a frame loop is placed in a layout effect as it opens too. An effect can run before the next frame (after 35 ms), so nothing may
  count on a frame having been drawn. To see such a fault, slow the browser (`Emulation.setCPUThrottlingRate`, 3); a busy machine didn't show it.
- **What's kept to save time needs a time to go** (Dec 24, [story](../docs/decisions/2026-12-24-long-evening.md)):
  a `WeakMap` keyed by something the module keeps (a boss's frame, a part) never lets go. A boss's drawings go in `drawings()` (`characters/drawn.ts`).
  A wait that may never end is given a way to stop waiting. Check a new store with many different ones on one page (`e2e/long-play.spec.ts`), not one twice.
- **Not ready yet is greyed, never another way through** (Dec 26, [story](../docs/decisions/2026-12-26-invite-waits-for-the-party.md)):
  a button that acts on something still connecting waits for it; falling back to "nothing there" did something else. A check of a short moment notes
  it inside the page from before the tap, and a phone is imitated with its own pixel ratio, set with its size.
- **Right after a deploy the page is new but the old service worker still answers its files.** A file with one name in every version whose contents the
  new page depends on (a list, a manifest) is asked for by its contents' hash, never by its plain name (Dec 28: a new boss's song missing until a reload;
  `docs/decisions/2026-12-28-song-list-by-hash.md`).
- **A box measured around a turned drawing isn't the drawing.** When something starts to turn or tip, look for the tests that read its box and
  measure its outline while it's turned (Dec 28: the knocked-over pawn; `docs/decisions/2026-12-28-last-stand-turned-pawn.md`).
- **A `ResizeObserver` says nothing when a size ends where it began.** Something also measured on `resize` can keep a width from a page half
  rearranged, and the observer won't correct it. After measuring early, unobserve and observe again, so the final size is always reported
  (Jan 2: a raid's board drawn at 256 px in a place of 440; `docs/decisions/2027-01-02-board-resize.md`).
- **A place measured in a layout effect is measured before the page round it is done.** A parent's layout effect runs after its children's, and the side
  menu takes its labels in one, which moves a computer's board 76 px. What measures where it stands as it mounts measures again in a microtask, before the first
  frame (Jan 2: your pawn and the champion drawn at 1.7, then 1.55; `docs/decisions/2027-01-02-side-figures-first-frame.md`). Check the first frame, not
  only the settled page.
