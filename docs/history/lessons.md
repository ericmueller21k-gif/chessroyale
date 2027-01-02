# History: lessons learned the hard way

Every lesson in full, moved here word for word from `.claude/LESSONS.md` on Oct 10, 2026 (the housekeeping pass): what
Eric saw, the cause, how it was found, the fix and the rule. `.claude/LESSONS.md` keeps the rules, each linking here;
the area pages in `docs/areas/` carry the ones for their area.

## A move that snaps back (Oct 6, 2026)

**Eric saw:** in a solo boss raid, you move a piece, it animates there, then jumps back to where it was. About 1.5 s
later it moves again. It feels like the app froze.

**The cause:**
- In Crowd mode your pick is only a vote, so the play screen puts the piece back and shows your pick as a ghost.
  The reveal then counts the votes and moves the winning piece.
- A solo boss raid is Crowd mode with a crowd of one. Your pick *is* the move, so the snap-back, the ghost and the
  second move were all noise.
- It was old behavior (since the crowd ghosts), not the Last Stand work, which only made it more noticeable.
- Every test passed throughout: tests check *what* ends up on the board, not *how it gets there*.

**How it was found:**
- `npm run frames:boss -- <dir>` (`scripts/frames-boss-move.mjs`) plays one move the way a player does (two taps), and
  saves a frame every time the pieces or the phase change.
- The timeline showed the piece on its new square, then back on the old one with a ghost, then on the new one again.
- Running the same script on the commit before the suspected change (`git checkout <sha>`, run, check out the branch
  again) showed the same frames. So the bug was older, and the fix belonged wherever the behavior came from.

**The fix:**
- A crowd of one keeps your move on the board (`Play.tsx`: crowd mode only when more than one is picking).
- Its reveal starts with the move already played (`Crowd.tsx`: `alone`).
- Crowds of more than one are unchanged.

**The rule:**
- Before calling any change to a board, a move or an animation done, watch it frame by frame, with real taps on a
  phone-sized screen. Use `npm run frames:boss`, or a script like it for other modes.
- Look for any piece that moves twice, jumps back or flickers.
- Do this for the most common path (one plain move), not only for the new feature: a feature can be perfect and
  the plain move next to it still broken.

## Purity that didn't match the item (Oct 6, 2026)

**Eric saw:** a Legendary (then called Exalted) Gift-Wrap Tube at 41.4% purity was almost fully blotched. It should have been about 59%.

**The cause:**
- The blotch pattern was cut so the right share of the *whole 100 × 100 square* was blotched. An item got whatever
  share of the pattern it happened to sit on.
- Wide items averaged out. Thin or small ones swung wildly: the tube from 11% to 100%, a beard from 0% to 100%.
- Every test passed, and the fitting sheet looked fine: it shows one pattern per purity, and one pattern can be lucky.

**How it was found:** a script drew each item's blotches for 120 patterns, filled them on a canvas, and counted the
pixels inside the item. That turned "looks off" into numbers, before and after the fix.

**The rule:** when a number on screen describes a drawing (a purity, a meter, a share), measure the drawing against
the number over many cases, not one preview. Then add a test that does the same.

## Colored squares instead of the item (Oct 6, 2026)

**Eric saw:** the profile's Wearing list showed a plain colored square beside each item, "not the item itself".

**The cause:** the mockup drew a color swatch there, and it was built exactly as drawn. On a real profile, a swatch
next to an item's name reads as a missing picture. Every test passed: none looked at what stood in for the item.

**The fix:** each row draws the item with the crates' `ItemArt` (the same drawing as the locker and the reveal), and
`e2e/profile.spec.ts` checks the row holds an item drawing.

**The rule:** wherever an item is named on screen, show the item, drawn by `ItemArt` or `Avatar`, never a stand-in
(a swatch, an emoji, an icon). When a mockup uses a placeholder for real art, build it with the real art.

## A white flash between moves (Oct 6, 2026)

**Eric saw:** in a solo boss raid on his phone, going frame by frame after a move, the screen flashed white here and
there, "in between" things happening.

**The cause:**
- Every phase of a match (play, scoring, reveal, boss, watching) is its own screen component, so each phase change
  mounts a new screen, and with it a new board.
- Every `.screen` faded in from 40% opacity over 160 ms: two or three times a move, the whole screen washed out
  toward the page background, which is near-white in light mode (a dark blink in dark mode).
- The board (chessground) was built in a `useEffect`, which Preact runs after the browser paints. So each new
  screen's first frame had no board at all, only the background where it should be.
- It hit every mode (boss, Crowd, Classic). Every test passed: tests check what's on screen, not every frame of how it
  gets there.

**How it was found:** `npm run frames:flash -- <dir> [moves] [light|dark] [boss|crowd|classic]`
(`scripts/frames-flash.mjs`) records every frame the browser paints (Chrome's screencast) while playing moves on an
iPhone-sized screen, measures each frame's brightness, and flags jumps. Before the fix: at every phase change, about
50 ms with 70% of the screen near-white in light mode. After: none.

**The fix:** no fade on a match's screens (`.screen.game` and the cut, break, spectate, grid and results screens), and
the board is built and kept in step in layout effects, before the paint.

**The rule:**
- Anything imperative that draws what a player sees on a screen's first frame (chessground, a canvas, measured
  sizes) goes in `useLayoutEffect`, not `useEffect`.
- No opacity entrance on screens that replace each other during play.
- Check a change to screens or transitions with `npm run frames:flash` in light **and** dark mode: a blink that's
  invisible in one scheme is glaring in the other.

## Two flaky solo tests: leftover pages, the test's own thinking, the engine's first line (Oct 6, 2026)

**Seen:** "strong play survives…" and "missing every move…" (`e2e/solo.spec.ts`) sometimes failed in a full
`npm run e2e` and passed when run alone, on `main` too.

**The cause:**
- Tests that open their own browser context (a second player: `browser.newContext()`) never closed it, and Playwright
  doesn't until the worker exits. A page left in a live match keeps playing it, and a host's page runs its engines every
  round. By the time the solo tests ran, the desktop worker had five such pages (from "Play now", "home → queue → match"
  and the queue test). The stages before the final took 224 s instead of 75 s.
- So strong play ran out of its 240 s. The match's own pacing is already about 200 s of that (the final's 15 bot turns
  are 7 s each).
- Strong play asked the engine for its move after the clock had started, so the lookup counted as the player's
  thinking time: up to 10 s on the busy worker. Late cuts are often exact ties (several players find the best move),
  broken by less thinking time, and bots think 3–20 s. In one run, strong play kept its place at the stage 6 cut only
  because it thought less than 7.3 s.
- "Missing every move" looked for the results 200 times (about 50 s). Once you're out, the rest of the match is played
  out at the engines' speed, which took 33 s of that: 3 s spare.
- Both tests tapped through the reveal 3.6 s in, only about 100 ms after it starts taking taps. A late frame would cost
  a 3.7 s retry.
- Found after the first fix, in one run of five: strong play played the engine's first line, but the judge rates a pick
  by its line's score, and the first line isn't always the highest. When the node budget runs out partway through a
  depth, the lines not yet searched again keep the last depth's score: in 2% of balanced positions a later line scores
  higher (by up to 5 points). Four bots played that line (Qg4, rated best), strong play the first (Qf6, −1.0, while
  the reveal said "Best was Qf6"), and it fell at the last cut.

**How it was found:**
- The failing test's trace listed five other live pages, with the earlier tests' URLs (`pool=formats`,
  `pool=profile`), still drawing a match throughout.
- Logging in the tests over full runs: time per phase, the engine lookup, the player's thinking time, and everyone tied
  with you at each cut.
- The first line: the failing run's trace showed the reveal's picks and losses. Then 720 top-8 searches of match-like
  positions (library openings plus a few good moves) counted how often the first line isn't the highest.
- Tried and dropped: Playwright's fake clock (`page.clock`), to stop the player's clock during the lookup. On a busy
  page it runs up to 40% slower than real time (8 s behind after a minute), which stretched the whole match.

**The fix (tests only; no game code changed):**
- `e2e/helpers.ts` exports a `test` that closes every context a test opened, pass or fail. The files that open contexts
  use it.
- Strong play has the next stage's boards searched during the reveal and the stage break (no clock runs; the break waits
  for your tap). The round reuses those searches to score with, so the move is known when the clock starts.
- Strong play plays the highest-scoring line of that search, and taps the piece again if the board wasn't taking moves
  yet. Both tests tap through the reveal when it says "Tap to continue".
- "Missing every move" waits for the results to a deadline, not a count of looks.

**The rule:**
- A test that opens a context uses `test` from `e2e/helpers.ts`. A page left open keeps playing.
- The player's clock is part of what's tested: do the test's own work (engine lookups) before the clock starts, not on
  it.
- Wait for what the screen says (a prompt, a phase), with a deadline for slow machines. Not a fixed pause, not a count of
  looks.
- When a test passes alone and fails in the full suite, look at what else is running in that worker (the trace lists
  every live context).
- "The engine's best move" is the line with the highest score, not the first line.

## Cut names that lost their chips, and a top bar too wide for phones (Oct 7, 2026)

**Seen** (by the quick-chat build): on the Crowd cut screen, the last row of knocked-out names was cut in half. On
narrow phones, the sound button sat over the top bar's "CUT".

**The cause:**
- When names became tappable (`PlayerName`), its `.player-name` style replaced the cut screen's `.cut-name` chips:
  it comes later in `styles.css` with the same specificity. The names became 16 px plain text in a 120 px box with
  `overflow: hidden`, which hid the last row's bottom half and the "+N".
- The top bar's items never shrink. On most phones they're wider than the bar once scores have a few digits, so the
  line ran under the sound button and off the screen.
- Every test passed: the names were all in the page, just not all visible, and the tests' phone (390 px) had small
  scores.

**How it was found:** a script played a solo Crowd match on 360 and 375 px phones, light and dark, with the longest
real bot names and the widest scores. It measured each name's box against the list's, the bar's `scrollWidth`
against its width, and the cut pill against the sound button. Then `e2e/crowd.spec.ts` did the same.

**The rule:**
- When a screen adopts a shared component, check its own styles still apply: computed styles, not only the markup.
- Check anything kept to one line on a phone at 360 px with its widest real content (long names, six-character
  scores). Measure it; don't only look at a screenshot at the test phone's size.
- A fixed-height box with `overflow: hidden` hides what doesn't fit, and no test fails. Show whole items and count
  the rest instead.

## An empty box under the board (Oct 7, 2026)

**Eric saw:** on his iPhone, the scoreboard under the board was a tall black box with nothing in it, about two thirds
of the screen wide.

**The cause:**
- Two buttons each kept half of the view: the layout (side by side, or one panel full width) and the fold. Folding,
  then making the scoreboard full width, left "full width, folded".
- That layout's class was the bare word `board`, so the chessboard's `.board { width: 100%; height: 100% }` applied
  to the panel. Open, its flex sizing hid that. Folded, the panel took the screen's full height, with only the
  folded header inside.
- Every test passed: none folded the panel and then changed its layout, and none looked for an empty box.

**How it was found:** a script loaded an online match on an emulated iPhone with each saved combination and measured
the panel (height, rows, chat). Then it listed every CSS rule matching the empty panel, and `.board` was among them.

**The rule:**
- Give state classes a prefix (`ub-board`, not `board`). A plain word can already be another component's rule.
- One state per view, changed only by named actions, not one setting per button. When a control makes something
  bigger, it shows its content.
- For a panel with several controls, test every button from every state, with a reload after each, and assert the
  panel is never an empty box (`e2e/panel.spec.ts`).

## A vote board that jumped, and zones that pulsed green (Oct 7, 2026)

**Seen** (by the vote overhaul, before it shipped):
- The board moved when the game began. On a phone the vote's board was 20 px wider and 8 px lower than the game's: the
  vote had its own big heading and no eval bar beside the board. On a computer the game has the leaderboard down the
  side and the vote didn't. It had been so since the votes were built, and every test passed.
- With your pawn picked up, the three zones were meant to pulse blue. They showed vivid green.

**The cause:**
- Each screen built its own frame around the board, so the board's box depended on what was above and beside it.
- Chrome animates between a `color-mix(in srgb, X 80%, transparent)` color and a plain one through values far out
  of range (its computed border read `oklab(1 129 245 / 1)`), drawn as bright green.

**How it was found:** a script measured the board's box (and the rows above it) on the vote and on the game's first
screen, at 360 and 390 px and on a computer; then `npm run frames:vote` recorded every frame with a real finger, and
the frame of the tap showed the green.

**The rule:**
- When one screen hands a board to the next, give both the same frame (top line, the line above the board, the eval
  bar's slot, the sidebar) and measure the board's box on both, on a phone and a computer. Don't trust a screenshot.
- Don't transition or animate between colors made with `color-mix(…, transparent)`. Switch them, or fade a layer's
  opacity, or animate a shadow.
- Also caught (by `e2e/crowd.spec.ts`, "the board never moves", on the computer only): the move's clock added to the
  line above the board ("⏱ 10 s") made that line 1 px taller on your move, so the board moved. The emoji's font is
  taller than the text's, and the line's height was `normal` (a phone's is fixed). An emoji or symbol in a line
  above the board gets `line-height: 1`.

## A lobby that never closed (Oct 7, 2026)

**Eric saw:** he opened the app hours after a match and got its results screen again, at the lobby's old address.

**The cause:**
- Every lobby's Durable Object kept its record for ever: nothing ended its life after the results, so its address
  reconnected and replayed them.
- A lobby that's gone refuses the WebSocket, and the app treated a refusal like a dropped connection: retry, for ever.
  A typed unknown code sat on "Connecting…".
- Every test passed: they all followed a match to its results and stopped there. None asked what happens after, to
  the lobby, its code or an old link.

**How it was found:** reading what the Durable Object does after `phase === "results"` (nothing), and opening an
unknown code: the socket's 404 never reaches the page.

**The rule:**
- Anything the server starts (a lobby, a queue, a session) has an end, written down with its numbers, and a test for
  each way it ends, including "nobody is there any more".
- Test the stale case: the old link, the tab reopened later, the app back from the background.
- A refused WebSocket says nothing about why: ask the server (an ordinary request) before retrying.

## Tests that leaned on a lucky seed, and names that looked short (Oct 7, 2026)

**Seen** (by the vote tweaks, before they shipped):
- Eight quick-chat lobby tests failed when the bot name list grew from 68 to 140. Nothing about chat had changed.
- Six of the new bot names, all 16 characters or fewer, were cut short with "…" on a 360 px phone's scoreboard.

**The cause:**
- The tests' lobby is seeded (`mulberry32(7)`), and the chat helper needed two people on one team and one on the
  other. Teams are a random draw. Shuffling a longer name list takes more draws from the same random source, so
  seed 7 then put all three on one team. The tests had depended on what one seed happened to give, not on the rules.
- Characters aren't widths: in the column's bold 12 px, "Woodpusher Woody" (16 characters) is 120 px and "Pawn Island
  Isla" (also 16) is 94 px.

**How it was found:** the failing helper read `team(undefined)`: no one was alone on a team. For the names, a script
read the scoreboard's name column (103 px at 360 px) and measured every name in its own font with a canvas.

**The rule:**
- A test that needs a particular random outcome looks for a seed that gives it (and says what it needs), rather than
  trusting that a fixed seed always will. Anything new that draws from the match's random source moves everything
  drawn after it.
- Check text that must fit by measuring it in the real font and box, with some room for other fonts (an iPhone's runs
  wider than headless Chrome's), not by counting characters.

## One lucky pass taken for a cause (Oct 8, 2026)

**Seen** (by the capacity work, before it shipped): `e2e/panel.spec.ts` failed on the phone three times out of four
on the capacity branch and passed on main: after about 15 reloads of a match screen, the chat panel under the board
read too short (16-24 px, the test wants more than 30).

**The wrong turn:** the branch had just added a per-account rate limit (300 a minute), the failure came late in the
test, after many reloads, and with the limit raised the test passed once. That looked like proof, and the limit
went up. The next run failed again with the higher limit.

**The cause:** the test's steps don't wait for the round. Its reload step accepts the reveal and scoring phases, and
in a reveal the move tallies sit above the panel (about 90 px on a phone), so the chat feed shrinks. Whether a check
lands in a reveal depends on where the first round's deadline falls during the walk: luck. Main came close too
(scoring at tap 15, a smaller row, so it passed).

**How it was found:** a copy of the test logged, at every step on both branches, the phase, the seconds left in the
round, and the top and height of the board, the panel and the chat's parts. The panel moved down 93 px exactly when
the phase was the reveal.

**The fix:** the panel test measures only while a move is being chosen (play or watching), waiting for it.

**The rule:**
- One passing run doesn't confirm a cause. Before changing anything for a suspected cause, log what the test sees at
  each step on both branches (the phase, times, boxes) and find the step where they differ.
- A test that measures a layout waits for the phase it means to measure; a phase change in the middle is a different
  screen.

## A top bar that only fit a new player (Oct 8, 2026)

**Seen** (by the light/dark switch, before it shipped): adding the sun to the phone's home top bar, a measurement at
320-430 px with bigger balances showed the bar already ran off a 320 px phone at 1,250 coins (and off a 390 px one
at 12,345 once the sun was in). Every test passed: every test account has 0 coins.

**The cause:** the bar's items never shrink, and the coin pill grows with the balance. Tests and screenshots only ever
saw "0 coins", the narrowest the pill gets.

**How it was found:** a script set the pill to 0, 1,250, 9,999, 12,345, 123,456 and 999,999 coins at 320, 360, 375,
390 and 430 px and measured each item's box against the bar and the page's `scrollWidth`.

**The rule:**
- A number on screen that grows (coins, ratings, counts, scores) is tested at its widest realistic value, not the
  value a fresh test account has. Fake the server's answer in the test (`page.route`) if that's the only way to get it.
- When something new joins a row of fixed-size items, measure the row at 320 px with that widest content first.

## A board that vanished after it flipped (Oct 8, 2026)

**Seen** (by the boss powers, before they shipped): Boingo's funhouse flips the board. Built as a 3D card flip (the
board turned edge-on, its orientation swapped, then back), every square and piece vanished after the flip and stayed
gone. Every test passed: the orientation, the fen and the moves were all right.

**The cause:** chessground measures its board (`getBoundingClientRect`) when it redraws, and an orientation change
redraws it. Edge-on, the board measured nearly 0 px wide, so it drew everything at nearly no size, and nothing
measured it again (it only does on a resize).

**How it was found:** `npm run frames:powers` saved every painted frame of the moment: the board was fine up to the
swap and empty from then on.

**The fix:** the board spins a half turn in its own plane (the pieces upside down for a moment), and the orientation
swaps once the spin has ended, with nothing transformed.

**The rule:** never change what chessground draws (its orientation, its size) while a transform is on it or an
ancestor. Animate it, then change it once the transform is gone, and watch the frames after the change too.

## Lag that grows with the match (Oct 9, 2026)

**Eric saw:** in a solo boss battle against Ginger, on his phone and his computer, the game started smooth and got
steadily worse: dragging a piece dropped frames after about 5 moves, worse at 10, unplayable by move 13-15. Ginger's
blizzard was glitchy too.

**What grew:** the work done on every redraw, not the page. DOM nodes, running animations, rAF callbacks per frame,
timers and the heap all stayed flat; only frame times climbed.
- The screens read the boss battle (`match.boss`) many times per redraw. The play screen redraws five times a second
  and reads it about 20 times; the top bar, the boss bar, the dock and the boss read it too, and the boss screen
  redraws every frame.
- In a solo battle `match.boss` looked like a field but was a getter that rebuilt the whole view on every read
  (`runner.bossView()`). Each build replayed the whole game with chess.js twice (the board's "last few moves" view
  worked out the position before them from move 0) and generated the legal moves for the powers. So every redraw cost
  a little more with each move.
- The boss's turn had the same thing: the boss screen replayed the whole game on every frame (`lastMoveTookQueen`), and
  the match flow did it again in `gameEnd` several times a round.
- The blizzard added its own cost: its pixel frames are drawn the first time they show (each part's outline redone
  for every frame, each pixel's color parsed from text), and the ice over every piece built a chess.js game per
  square on every redraw (`pieceAt`).
- Checking the other modes found the same kind of cost in Crowd. From move 4 (once ratings show), the standings
  re-sorted the rating curve 51 times per player, for 100 players, on every redraw: drag p95 went from 17 ms to 150-180
  ms on the slowed phone.
- No test saw it: tests play a few moves and check what's on the screen, never how long a frame takes at move 20.

**How it was found:** `npm run perf:boss` (`scripts/perf-boss.mjs`) plays a whole battle with real drags, on a computer
and on a phone with its CPU slowed 4x (CDP), and after every move records frame times (sitting, dragging, the boss's
turn) with DOM nodes, animations, rAF callbacks, timers, listeners, heap and audio nodes. Everything was flat except
frame times, so the cost per frame was growing. A CPU profile at move 8 (`PERF_PROFILE=8`: an unminified build)
put most of the time in chess.js under `get boss` → `bossView` → `netBoard`. A profile of the boss's turn
(`PERF_PROFILE_BOSS=1`) found `lastMoveTookQueen` → `fenAfter`, and the blizzard's showed the sprite drawing and
`pieceAt`.

**The numbers** (frames while dragging a piece, p95 and share dropped; a dropped frame is one over 20 ms):

| Move | Computer, before | Computer, after | Phone (4x slower), before | Phone (4x slower), after |
| ---: | --- | --- | --- | --- |
| 5 | 67 ms, 13% | 17 ms, 0% | 367 ms, 70% | 17 ms, 0% |
| 15 | 150 ms, 24% | 17 ms, 0% | 717 ms, 61% | 17 ms, 1% |
| 25 | 217 ms, 73% | 17 ms, 0% | 1,100 ms, 67% | 17 ms, 0% |

The boss's turn at move 25 went from every frame dropped (p95 200 ms on the computer, 400-1,100 ms on the phone) to
17 ms with 0-1% dropped. With the view and replays fixed, Ginger's blizzard on the slowed phone still had p95 50 ms
(9% dropped); the sprite and `pieceAt` changes brought it to 17 ms (4%).

**The fix:**
- `bossView` keeps its last view, keyed by everything it is built from, so a kept view is always the one a fresh
  build would give.
- `fenAfter` and `gameEnd` remember their answers; a line a move or two on from a known one carries on from it.
  `pieceAt` reads a position once.
- Sprite frames work out each part's outline once per way it's drawn and each color once per frame. Every frame of
  every character and effect is byte for byte the same.
- The rating curve's sorted points and the prior's loss are worked out once per curve.

**The guard:**
- `packages/chess/test/long-match.test.ts` plays a 40-plus move battle. Reading the boss view again must do no
  chess.js work, and a new move only a handful of steps.
- `e2e/perf.spec.ts` (phone, CPU slowed 4x) plays four moves, checking that DOM nodes, animations, rAF callbacks and
  timers don't grow. It then makes the game 120 plies long and checks frames while sitting, dragging and through the
  boss's turn: p95 under 50 ms and under 15% dropped.

**The rule:**
- Anything a screen reads while rendering must be cheap and must not depend on how long the match is. A getter that
  looks like a field gets read dozens of times a frame, so it must never rebuild anything.
- Never replay a game from move 0 per redraw, per read or per round. Use the board's FEN or the remembered `fenAfter`.
- Before calling a change to a board, the boss or an animation done, run `npm run perf:boss -- <dir> gingerbread phone
  25`. Frame times late in the match must match the early ones. The same script runs `clown`, `crowd` and `online` (an
  online raid on a local server).

## A ring a few pixels off its square (Oct 9, 2026)

**Eric saw:** on his computer, the green ring on the crowd's move sat a little low and to the side of its square.

**The cause:** chessground draws the squares in a box it rounds down to a whole multiple of 8 device pixels, up to
8 px smaller than the board's wrap. The ring was placed in % of the wrap, so the error grew toward the board's far
side: 1-4 px on most squares, more at a fractional display scale (Eric's is 125%). At the tests' sizes the gap was
small or zero, and no test compared an overlay with the square under it.

**How it was found:** a script measured the ring's box against chessground's `square.last-move` box and the wrap
against `cg-container`, at several widths and display scales (1, 1.1, 1.25, 1.5, 3).

**The rule:**
- Anything drawn over the squares sizes and places itself in eighths of chessground's board (`--cg-size`, from the
  `---cg-width` chessground writes on the wrap), never in % of the wrap.
- Check an overlay against the square it marks, within 1 px, at a size where the rounding gap is widest (wrap width
  times the display scale just under a multiple of 8), not only at the test phone's size.

## A dozen sprites, a dozen loops (Oct 9, 2026)

**Found before it shipped:** G-REX's fire can put a dozen burning tiles on the board at once, with fireballs and
rockets on top. Mounted as one `<BossEffect>` each, a storm of 22 sprites on a phone slowed 4x dropped 25-33% of frames,
against 7-11% on the plain board. Each sprite ran its own animation-frame loop and redrew its own canvas: 30
callbacks a frame instead of 5.

**The fix:** every effect sprite shares one animation-frame loop (`onEachFrame` in `BossEffect.tsx`), and
`<BoardEffects>` draws many square effects on one canvas over the board, redrawing only the squares whose frame
changed. The same storm then measured like the plain board.

**The rule:** an effect that can appear many times at once goes on a shared canvas, not a canvas each; never start a
loop per sprite. Measure the worst case at once on a slowed phone (`npm run frames:character -- <dir> Boingo phone
kit="G-REX" fxperf`), not one effect at a time.

## A move only legal after a burn (Oct 9, 2026)

**Seen** (by G-REX's fire, before it shipped): watching a G-REX battle frame by frame, the page threw "Invalid move
d8d1" on every redraw a few moves after a pawn burnt on d4. Every unit test passed.

**The cause:** the fire destroys a piece between moves, so the board's history is no longer a game you can replay from
the starting position: the boss's queen went d8-d1 down a file the burnt pawn had blocked. The boss's reactions
(`boss-beats.ts`) replayed the history from move 0 to find the position a move or two back, and chess.js refused the
queen's move. The tests replayed short histories that never had a move made possible by a burn.

**How it was found:** `npm run frames:powers -- <dir> grex` logs page errors; the error repeated on every frame from
the queen's move on.

**The fix:** a board keeps a base where its position changed (`BoardState.bases`), and every replay plays from the
latest base at or before the ply it wants (`fenAtPly`, `gameEndWith`, `recentMoves`, the history arrows, a newcomer's
replay, the boss's reactions). `packages/app/test/fire-replays.test.ts` replays a game whose last move is only legal
after a burn.

**The rule:** anything that changes the position outside a move must leave a base, and nothing may replay a board's
history from move 0 directly: use `fenAtPly(history, ply, bases)`. When adding such a power, grep for `fenAfter(` and
`.history` and check each.

## A navigation that never happened (Oct 9, 2026)

**Seen:** `e2e/grex.spec.ts:53` (G-REX's barrage) failed now and then, on the phone and the computer, and passed on a
rerun. Most often: "page.evaluate: Execution context was destroyed, most likely because of a navigation", in the
test's `play()`, in the middle of the barrage. The same message had hit `boss-powers.spec.ts` (Ginger) and
`crowd.spec.ts` once each. Twice more, the check for a piece burning failed (not found; once, two found).

**The cause:** two races in the test, none in the game.
- Nothing navigated. Each of those tests awaited the engine's search inside `page.evaluate`
  (`await m.runner.topMovesFor(fen)`), holding a `Runtime.callFunctionOn` open for seconds while the page was busy.
  Playwright reports any protocol failure of that call (anything but a JavaScript exception or a closed page) as
  "Execution context was destroyed, most likely because of a navigation" (`rewriteError` in its
  `crExecutionContext.js`), and the call can fail that way without a navigation: an evaluate whose awaited promise is
  dropped and collected gives the very same message (checked with a two-line script).
- A piece burning shows for 1.5 s as the boss's turn begins. The test looked for it after its own wait for the turn to
  change (`expect.poll` steps up to a second apart), so under load it could look too late; and when two tiles burnt
  at once, its locator matched both (Playwright's strict mode).

**How it was found:** a copy of the test that set an id on `window` before the app loaded (`addInitScript`) and, on the
failure, read it back with the URL, then started the same search again and polled for it; it also logged every engine
call and every `until` listener with times. On a failure the id and URL were unchanged (no navigation), the fresh
search answered at once, and every search the page had started had finished (the failure came as the awaited one
resolved). The burn was caught by running the test six times with four workers (one strict-mode failure).

**The fix:** `engineTop(page)` in `e2e/helpers.ts` starts the search in the page, keeps its answer on `window` and
polls for it, so no evaluate is held open while the engine thinks. `watchFor(page, …)` puts a MutationObserver in the
page before the move, so a burn that shows for a moment is never missed, and the test reads what burnt from the shared
state (`powers.burnt`) before expecting it on screen.

**The rule:**
- Never await long app work (an engine search, a server round trip) inside `page.evaluate`. Start it in the page, keep
  the answer on `window`, and poll for it from the test. ("Execution context was destroyed" without a navigation is
  this; it hit Ginger's test again in the full run while this was being fixed, so `boss-powers.spec.ts` uses
  `engineTop` too.) `crowd.spec.ts`, `formats.spec.ts` and `boss-character.spec.ts` still await `topMovesFor` inside
  an evaluate (two of them inside a 12 s race, which only narrows it): move them to `engineTop` when they're next
  touched.
- Something on screen for a moment is checked by watching for it from before it can appear, not by looking for it
  after a wait for something else.

## A stall the first time an effect shows (Oct 9, 2026)

**Seen** (by Hollow's art, before it shipped): his Lights out on a phone slowed 4x froze for 480-530 ms as the first
bulb smashed, and dropped 7-11% of frames for the next few seconds. Every frame after that was smooth, and every test
passed: tests and previews see an effect's frames, not the first time they're made.

**The cause:** everything is made the first time it's needed, in the frame that needs it.
- The smash's synthesized sound took 150 ms to make on a computer (16 little glass bells, each running its oscillators
  for the whole sound), so about 500 ms on the slowed phone, at the cue.
- At the last smash the night's 32 tile variants all showed for the first time in one frame, and each new frame of the
  night's loop made 32 more.
- Earlier, his art painted every part of every frame when the app loaded: about 350 ms more on every start.

**How it was found:** `npm run frames:wip -- <dir> Hollow lightsout phone 21 perf` measures frames a second at a time
through the moment (e2e/perf-probe.js); the stall sat in the second the first smash landed. Timing each piece in Node
(the sound, a frame's first render, the night's tiles) named them.

**The fix:** parts are painted when first shown (`lazyParts`); the night is drawn ahead, a slice a frame (`prewarm`,
from when he drops in); the glass sounds are closed-form (30 ms) and a boss's sounds are made in idle moments once his
character shows (`warmSounds`). Lights out then measured like the plain board.

**The rule:**
- Measure a new effect's first showing on a slowed phone, not only its steady state: a second at a time, from the
  moment it starts.
- Anything that shows many new frames at once (a board of tiles) is drawn ahead, a slice a frame. A sound made in code
  is made before its cue, and costs no more than about 30 ms on a computer.
- Nothing a boss needs only in its battle is made when the app loads.

## A move that went silent, a card that said "undefined", a prompt gone too soon (Oct 10, 2026)

**Eric saw** (playing Hollow on his phone): "undefined" twice on Hollow's card in the boss menu; a new sound instead of
the knock when he moved a piece; and Lights out's "Find my …" typed out and gone before he could read it, off the top
of the screen.

**The cause:**
- The menu's power words were a plain `Record<string, string>`: a new power without words compiled, and read
  "undefined". Every other table of power words was typed by the power, and caught it.
- The board knocked for a move in a plain effect, which runs after the next paint. Alone against a boss, a move the
  judge scores at once (its search done while you thought) swaps the play screen for the boss screen before that paint:
  the effect never ran, the new board started after your move, and the first sound was the boss's reply. Every test
  passed: none listened, and the tests move fast, before the engine's search is done, so their moves took the slow path.
- The prompt was only in his speech box: 2.8 s, a third of the board wide, growing upward from above the board.

**How it was found:** a script logged every `play()` (`window.__soundLog`) and every phase change, to the millisecond,
over moves with a 4 s think on a phone slowed 4x: "scoring" lasted 30-50 ms and no knock came. For the prompt, a script
sampled its box every 100 ms through whole tests at 320-430 px wide (short and tall) and on computers, against the
screen and the boss bar.

**The rule:**
- A table keyed by a closed set (powers, events, beats) is typed by that set (`Record<PowerId, …>`), so a new member
  without an entry doesn't compile.
- Anything a player hears or sees *as* something changes (a sound, a first frame) goes in a layout effect, and must not
  depend on a screen surviving to its next paint: screens can be replaced within a frame.
- Test the realistic pace too: a test that moves at once takes a different path from a player who thinks.
- Text a player must read to play (a prompt, a target) stays on screen for as long as it applies, in a place that's in
  view on every screen. A speech bubble is extra, never the only copy. Measure it through the whole moment, not in one
  screenshot.

## A paint bucket that ran out of memory (Oct 10, 2026)

**Eric saw** (on his computer): in the profile's icon builder, a few clicks of the fill froze the page, then Chrome's
"Aw, Snap! Out of Memory".

**The cause:** a color built with bitwise operators (`0xff << 24 | …`) is a *signed* number; the same value read
back from a `Uint32Array` is unsigned. So the fill's "already that color, stop" check never matched, and filling an
area with the color it already had (any second click on it) re-queued every pixel forever. Every test passed: the one
test of the fill clicked once, on a blank canvas.

**How it was found:** `e2e/icon-editor.spec.ts` (50 fills in a row on a computer) hung on the second fill on `main`;
then two lines of Node showed `new Uint32Array([v])[0] !== v` for an opaque color.

**The rule:**
- A pixel or packed value compared with what a typed array holds is made unsigned (`>>> 0`) first.
- A loop that ends only when a check says "done" (a flood fill, a search) also has a bound it can't pass: a visited
  set, each item queued once.
- Test a tool the way it gets used: many times in a row, on its own result, not once on a fresh state.

## Lines that went with their screen (Oct 10, 2026)

**Eric saw** (Ginger, Boss alone): when she froze his queen, her text box appeared and disappeared almost at once.

**The cause:** every speech box lived inside something shorter-lived than the line. Her text box beside her showed a
line for 3.4 s only while the battle stayed at the same beat, and alone the boss's move shows for 0.45 s; a power's
moment also hid her figure, with the box inside it (`visibility: hidden` on `.boss-char`). Her power lines lived in
the dock for the moment's own length (2.3 s, mostly under its banner); lines drawn over the board lived as long as
their moment; the God King's line was a flat 3.8 s and any critical cue replaced it at once; Lights out's verdict was
cut when its screen ended. PR #124 had fixed one of these boxes (Hollow's prompt) on its own. No test looked at how
long a line stayed up: the tests checked that a box appeared.

**How it was found:** a probe logged every speech box's time on screen, every frame, through a Boss alone game: the
freeze line 2.3 s in the dock, nothing in her text box, the God King's opening line 3.6 s however long it was. Then
each box's owner was traced back to the screen or moment that removed it.

**The rule:**
- A line a character says goes into that speaker's voice (`speech.tsx`), never into a box a screen or a moment owns.
  How long it stays comes from the one rule (its length), not from how long the screen lasts. A new line waits its
  turn; only a critical one cuts in.
- Test a line's whole time on screen, every frame, from before it can appear (`e2e/boss-speech.spec.ts`), at the pace
  the mode really has (Boss alone's 0.45 s boss move is a different path from a raid's 1.8 s).
- Nothing hides a text box to make it fit, and hiding a figure mustn't hide the words beside it: check what else sits
  inside an element you hide.

## Coordinates a column off (Oct 11, 2026)

**Eric saw** (a Squads screenshot, a Relay board flipped for Black on a 390 px phone): the file letters ran "H … B"
from the second column, with nothing under the first and "A" outside the board on the right, and the rank numbers
sat on the top edge of each row rather than inside their squares.

**The cause:** the app never styled chessground's coordinates. Chessground's own CSS places them for a page that sets
them outside the board: files 24 px to the right across the board's full width (on a 300 px board, each letter landed
in the next column, the last one off the board), ranks 20 px up with each nudged down a little (on the lines between
rows). Every big board in every mode had it, either way up, from the first build. No test looked at the labels: they
are text over the board, and every test measured the squares and the pieces.

**How it was found:** each label's text box (a range over its text) measured against the square it names, on a boss
board (White's way up) and the Squads board (Black's): every file one column along, every rank across two rows.

**The rule:**
- Anything a library draws on our screens (coordinates, a ghost, a highlight) gets a look against what it marks, with
  our own CSS, either way up: a library's defaults are made for its own page.
- Board coordinates sit inside their edge squares; a test measures each label against the square it names, both ways
  up, on a phone and a computer (`expectCoordsInSquares` in `e2e/helpers.ts`).

## A rage meter drawn at a fifth of its color (Oct 11, 2026)

**Found while** watching the rage meter frame by frame for repeat ultimates (PR "rage meters"): its bar was a dull
brown at every fill, and as it emptied the change was hard to see. True-color screenshots of the meter alone showed
the same, so it wasn't the screencast's compression.

**The cause:** the boss bar's threat skulls are `<i>` elements, dimmed by `.boss-threat i { opacity: 0.22 }` (the
skulls not lit). The rage meter sits inside the same `.boss-threat` box, and its bar is an `<i>` too: the rule caught
it, so the meter has been drawn at 22% opacity since it was built. No test looked at its color, only at its width and
classes.

**The rule:**
- A rule on a bare element under a box (`.box i`) also styles every component nested in that box. Style children by a
  child selector or a class of their own (`.boss-threat > i`), and check the computed style of what sits inside.
- When a number on screen is drawn (a meter, a bar), look at it in true color, alone and enlarged, not only in a
  frame of the whole screen.

## A melt the test blinked through (Oct 12, 2026)

**Seen:** after Ginger's three-turn Blizzard (PR #160), `e2e/boss-powers.spec.ts` "the gingerbread man (Freeze)…"
failed now and then, on main (2 of 6 runs) and more often on another branch that touched no boss code (5 of 6): the
first thaw's banner showed, then `.pw-ice.melting` "never appeared". It looked like it might depend on the seed, so
the question was whether the thaw rule misbehaved in some games.

**The cause:** the test, not the game. A thaw's melt is on screen for about 0.67 s, 1.3 s into its 2.2 s moment
(`THAW.meltAt`, `MELT_MS`). The test waited for the banner, then for the melting ice with `toBeVisible({ timeout:
5_000 })`. That looks at once, then 0.1, 0.25, 0.5 and 1 s apart, so its looks fall about 0, 0.1, 0.35, 0.85 and
1.85 s after it starts. When the banner was caught between about 0.1 and 0.45 s after it appeared, the look at 0.85 s
came before the melt and the one at 1.85 s after it. When the banner is caught depends on how the earlier waits line
up with the boss's thinking, which moves a little with anything else on the branch, not on the seed. PR #160 broke a
rule that was already written ("A navigation that never happened": watch for something brief from before it can
appear).

**How it was found:** a copy of the test logged, every frame from before the boss's move, the melting and cracked
blocks, the banner and the phase, next to the times of the test's own check. In 8 runs the melt showed every time, as
many blocks as the thaw named, from 1.32 s into it (666 ms long where the log ran to its end); the one failure had
started its check 247 ms after the banner, and its looks at 0.85 and 1.85 s fell either side of the melt. A sweep of
3,200 blizzards in the rules (random play, and a boss that takes a crowd piece whenever it can) found every later turn
thawing what it should: never nothing on the second, everything on the last.

**The fix:** the test watches for melting ice from before the boss's move (`watchSquares`, a MutationObserver, as
`watchFor` does) and checks that exactly the squares the thaw names melted, for both thaws (THAWING! and THAWED!). A
control run that looked only 2.5 s after each banner, with nothing melting on screen any more, still passed. Nothing
in the game changed.

**The rule:**
- A longer timeout doesn't make `toBeVisible` a watch: anything on screen for less than about a second can fall
  between two of its looks. Watch for it from before it can appear.
- Before blaming the game for a test that fails now and then, log every frame of the moment in the page and the test's
  own times next to it: where the two don't overlap is the answer.

## A queen won for free (Oct 13, 2026)

**What Eric saw:** Wrangler's SHOWDOWN! lined up three pairs, Eric took Wrangler's queen in the forced duel, and
Wrangler didn't take back: he took a different piece, so Eric won a queen for free. The admins' debug line said "Maia
600 · no guard".

**The cause:** two parts that were each right on their own. The showdown's search picks a line-up by reading each
position after a duel with the engine's best reply (usually taking back), so a line-up "leaves him a little ahead" only
if he plays that reply. But his next move came from his brain, like any other: on Maia at 600 with no guard (or a slip, on
Stockfish), which can miss it. The tests checked the line-up, the forced duel and the brain separately, and the e2e
stopped at the duel; nothing played the move after it.

**The fix:** a power's follow-up that its engine search scored is played by the engine at full strength
(`BossRules.bestReply`: the runner's "best" kind, the server's `bossRequest.best`), never the brain, a slip or a
stumble. Unit tests on Maia at 600 with every move a slip (solo and online) fail without it; the e2e plays the duel and
checks his reply is exactly the engine's best. That e2e also showed the engine's best reply isn't always the take-back
(another capture can come first), so a power's scored line can need more than one move of his.

**The rule:**
- When a power's engine search scores an outcome that depends on the boss's next move, that move is the engine's
  (`bestReply`), and a test plays the move after the power, on the weakest brain the boss can have.

## A showdown that never came (Oct 13, 2026)

**What Eric saw:** he played Wrangler for 30 turns and his SHOWDOWN! never fired. Every try (mostly the admins'
"Trigger ultimate" button) ended in "Not yet...".

**The cause:** three things. The search at his turn ran in rounds (scan until three promising line-ups, confirm them,
go again), and each round started its seeded generator from the beginning, so after the first three promising line-ups
it only ever re-scanned the same ones: the rest of its budget was spent on repeats. The line-ups were the rarer kind
(queens in the middle: 14% fit the goal, as low as 6% in some positions). And the tests checked the search on a fake
engine where the first line-ups qualified, and the e2e used the test switch in a position where one was found at once;
nothing measured how often it fired in real games.

**The fix:** one run of the generator a size, carried on round after round (the Wrangler rage test went from 15 s to
1 s); rook, bishop and knight line-ups anywhere; his own meter and no warning or "Not yet..." (Eric's calls); and a sim
that plays real battles with his scout and his turn's search (`packages/sim/scripts/showdown-sim.ts`): a showdown in
every one of 21 battles on a phone's budget.

**The rule:**
- A search in rounds carries its source on from round to round; one that starts it again re-scans the same candidates.
  Test that a later round sees new candidates.
- A power that fires only when a search finds something is measured in real battles (a sim through the match runner,
  on a phone's budget) before it ships: how often it fires, and how long after it may. A fixed position doesn't show it.

## A move scored twice, another not at all (Oct 14, 2026)

**What was seen:** while building the Chess960 rules, a helper asked the engine server (run locally at 20k nodes) to
score two moves, one of them castling, and got the same move back twice, the castling move missing.

**The cause:** our reader of Stockfish's output kept the last exact line for each MultiPV slot and skipped bound lines.
Stockfish re-sorts its lines as it deepens, and a search cut off partway through a line prints that slot as a bound, so
the slot's last exact line came from the depth before and could name the move that now sat in the other slot. It
happened in about one in five of the judge's top-8 searches. It had been seen twice before and patched where it
showed: `scoreMoves` re-scored a missing move another way (milestone 1), and Squads' `cleanTop` kept a duplicated
move's first line. Neither covered re-checks, the engine server or the top-8 search, and nobody asked why.

**The fix:** `searchLines` reads each slot's last exact line as before, unless that lists a move twice; then each move
once, with its own latest exact line, the moves from the last line printed for each slot (bound lines included). A
search with no move twice reads exactly as before.

**The rule:**
- When an engine's answer looks impossible (a move twice, a move missing), find out why before patching around it, and
  measure how often it happens across many positions: a fallback where it showed hides it everywhere else.
- Read Stockfish's MultiPV output by move, not by slot: a slot's last exact line may name another move.

## A countdown that seemed to fire early (Oct 15, 2026)

**What Eric saw:** against the Hidden Boss, under his bullet clock (1+2), "just the big one popped up for a second",
the 3-2-1's big number alone, "and I definitely had more time because I would have seen the 3-2-1 whole countdown".
He was spamming Engine move and played on: at move 20 the dock said "Bullet 1+2 · 0:20 left".

**The cause:** no misfire. The bullet clock's first three moves add nothing (60 s, 1+0). Think through them and the
first 1+2 turn starts with about 0 s plus the 2 s, inside the countdown, so its first frame shows one big number with
no build-up. Then the instant Engine move takes it away. Each instant move after that banks about 1.9 s, which is
where his 0:20 at move 20 came from. Nothing on screen had said his time was that low. It was small, muted, after the
words, gone between moves, and rounded down ("0:02 left") while the big number is rounded up ("3"). A unit test
spamming Engine move at every moment of the bullet clock, and five browser runs (instant and slow answers, a slowed CPU,
every `.cc-num` watched), never showed the count with time in the bank.

**The fix:** your clock always in the dock, bold at the status box's right, holding between your moves, red in its last
10 s, in the same rounding as the big 3-2-1, with a "+2" as the increment lands (`DockClock`). The countdown's logic
didn't change. `packages/app/test/boss-clock.test.ts` plays Eric's path.

**The rule:**
- A clock the player plays against is on screen all the time, in one place, readable at a glance, in the same rounding
  as any countdown drawn over the board. Never only inside a line of text that changes with the moment.
- Before hunting a "fired early" bug, work out the player's own time on the path they really played (the bank, the
  increment, how fast they moved) and check it against what they saw last; then test that path.

## A queen banner that came back after the ult (Oct 16, 2026)

**What Eric saw:** against Big Boy, "he used his ult and idk what happened but the queen slayed banner appeared for
like 1 second very fast".

**The cause:** QUEEN SLAIN! was drawn whenever the boss screen showed the boss thinking and the board's last move had
taken a queen (`lastMoveTookQueen`). Big Boy's Big Bounce comes at the start of his turn, between your move and his, so
his turn thinks twice on the same last move: once while his bounce is picked, once for his move. Take his queen with
the move before his bounce and the banner played in the first thinking, then again in the second, after the bounce,
cut off by his move (in Boss alone his move comes as soon as his engine answers: about a second). Online, the lobby
held his move after the bounce for the banner again, while the bounce itself didn't wait for it. The same check, which
never asked whose move it was, would also have shown "QUEEN SLAIN! You take Hollow's queen" when Hollow took yours and
thought again for his extra move. Reproduced in the browser by placing his queen where a pawn takes it before the
bounce turn: the banner showed for 3 s, the bounce played, then the banner again.

**The fix:** one check for the screen, the solo game's wait and the lobby's (`queenSlain` in `boss-timing.ts`): the
crowd's capture of the boss's queen, only in the thinking straight after it (not once the bounce has played this
turn). The bounce now waits for the banner online as it did solo.

**The rule:**
- A banner for something that happened (a capture, a power) is keyed to that event happening, never to a state that
  stays true afterwards: a power that pauses the turn shows the same state again.
- When a turn has more than one screen of the same kind (a thinking before a power and one after it), check everything
  drawn from that state on each of them.

## A menu glued to a laptop's taskbar, and two numbers for one boss (Oct 17, 2026)

**What Eric saw:** Chrome maximized on a Windows laptop, the Boss raid screen, Sawyer, then Boss alone: its menu "sitting
at the bottom… there's no way I can drag it… literally attached to the bottom of the screen", its row cut off at the
taskbar. In the same photo the stage said "💀 Rating 1350" and the menu's row for Sawyer "1600 ≈ your level".

**The cause:** the menu sat in the middle only on windows at least 700 px tall; a maximized laptop browser has about
550 to 650 px, so it got the phone's sheet, flush with the window's foot, where the taskbar is. The tests measured
the computer at 1280×800, over that line. The stage worked out the boss's strength with no difficulty; the menu added
the difficulty: two formulas for one number, each tested alone.

**The fix:** from 600 px wide the menu is a dialog in the middle with room all round, at any height, scrolling inside
(the in-game leaderboard sheet too); one function for Boss alone's strength, used by the stage and the menu, the stage
following the menu's difficulty. docs/decisions/2026-10-17-boss-sheet-fit.md.

**The rule:**
- Test a computer's screens at a laptop's maximized window too (1280×600 and 1366×768), not only a tall test window:
  a sheet on a computer sits in the middle with room all round, never on the window's edge.
- A number shown in two places comes from one function, and a test reads both on the same screen (and the battle's own).

## A saw the boss crossed (Oct 17, 2026)

**What Eric saw:** Boss alone against Sawyer, the board saw up: "I tried to take, it's like it glitched, and he just
played his queen through the cut in the board and captured my piece." One move back in the history, the cut wasn't
drawn: "the engine clearly didn't see it was there."

**The cause:** no rule was broken. His knight's check from f6 left the boss one legal move, Qd8xf6, across the saw,
and a power never blocks the only way out of check: the limit lifted for that move, as the ground rules say. The move
before, Eric's Qg7xb7 (a queen for free) crossed the saw and was refused: the piece went straight back, with nothing
said. And the history view draws no power's marks on past moves, so the saw seemed never to have been there. Every
brain path was audited and tested (Stockfish, the slips, the strike, Maia with and without its guards, every
fallback): each already picked from the moves the powers allow.

**The fix:** the dock says why a move of yours is refused ("The board saw blocks that move."), and on your turn when
the boss's only move went through a power ("His only move: across the saw."). The boss's pick and the
move played are checked once more and a wrong one is logged.

**The rule:**
- A limit that refuses a move, or lifts for one, says so on screen in the words of the power: a piece that only goes
  back, or a boss crossing his own saw, reads as a glitch.
- Before fixing "the boss broke the rule", rebuild the position from the screenshot and list its legal moves: the
  rule's own exceptions (the only move, the only way out of check) come first.

## A board that shrank as the boss fell (Oct 18, 2026)

**What Eric saw:** on his phone, beating the Hidden Boss with `?win=1`: "the board shrinks right after … putting him in
checkmate", and stays smaller through his rant until the boards split. He thought the slower phase change (#269) did it.

**The cause:** a phone's board is sized by the window's height less a budget for the rest of the screen: 330 px, or
255 px when the scoreboard is minimized (`:has(.mini-tower.closed)`). Phase 1's screens have the scoreboard; the phase
change's screen has none, so the minimized rule stopped matching as it began and the board fell back to the smaller
budget (390 × 600: 314 to 270 px). It was there before #269, which only made it last twice as long. No test saw it:
the phone tests run at 390 × 664, where the board is sized by the width, with the scoreboard open.

**The fix:** the phase change says whether phase 1's scoreboard was minimized (`rc-folded`) and the same rule applies.
A test measures the board every frame from the mate to the split, on a short phone window with the scoreboard
minimized. docs/decisions/2026-10-18-phase-change-board-size.md.

**The rule:**
- A rule that sizes the board from something on the screen (`:has(...)`) must hold on every screen that hands the board
  on: when the next screen lacks that thing, it carries the state itself.
- Measure a board handed between screens with each setting that changes its size (the scoreboard minimized), in a
  window short enough that the height sizes it.

## A drag that outlived its step (Oct 21, 2026)

**What Eric saw:** in Auto chess, "I dropped my queen in and then it froze. So it looked like I had two queens". A white queen
stood on g1 through the whole fight and the result, never moving; the real one played on from d6. He also dragged a glowing
offer on the board toward the sell spot and "it just sold a piece that didn't exist".

**The cause:** a piece being dragged is drawn twice: the real piece stays on the board and a ghost follows the pointer. The
adjust step (5 s) can end under a finger still moving its piece, and the step's end cleared the press but not the drag, so the
ghost stayed where the finger was through the fight, the result and into the next round (where "Drop to sell for N" lit over the
shop with nothing dragged). The buy step's ends had been covered one by one; the next step's weren't. Separately, a sale paid
`sellValue(board[square]!)` without checking a piece was there (a second sale of a piece already sold paid `NaN`), and a finger's
drag from a shop card was cancelled by the browser (no `touch-action`), which no test saw because every drag test used a mouse
or the board's own layer. No test held a drag through anything.

**The fix:** one `cancelGesture()` for a press, its capture, the ghost and the selection, run at every step's end, the lock, the
round turning, a window blur, a cancelled pointer and a lost capture; a sale checks the piece is there and is the kind the hold
says; silhouettes on the board are tap only. Tests hold a drag through each moment. docs/decisions/2026-10-21-autochess-drag-fixes.md.

**The rule:**
- State that follows a pointer (a press, a drag, a ghost, a selection) ends in one function that every step change, lock and
  pointer event calls, not in each handler that thought of it.
- An action on a "hold" re-checks what it points at now (the piece is there, of that kind) before it pays or changes anything.
- A drag test holds the drag through every moment that can cut it off, and checks the ghost is gone within a moment of each, with
  nothing bought, held or sold; and a gesture tested with a mouse is tested with a finger too (`touch-action`).

## An options panel that disappeared (Oct 25, 2026)

**What Eric saw:** home on a computer and on a phone showed the RANKED row and PLAY with nothing between them; the Default /
Bots off / Solo row only appeared after he tapped a mode, and the page moved when it did. "I feel like I've said this 100
times, the menu buttons should never be like invisible… we had it working before… something should have caught this."

**The cause:** on Oct 24 Eric asked to drop the "Tap a mode above to play" message and its white space. The director's brief
for that tidy-up went further than he asked: "when no mode is picked, the panel isn't there at all… it may move." That
reversed his Oct 18 rule (home keeps still; one panel, one height, options greyed or explained). The same brief told the
helper to update the home specs to "no panel when no mode is picked", so the tests that guarded the Oct 18 rule were rewritten
to guard the opposite, and the director merged it (#339) without checking the brief against the earlier decision.

**The fix:** the panel is back in its place with nothing selected and its options greyed until a mode is picked; picking a
mode moves nothing (docs/decisions/2026-10-25-home-panel-back.md). Eric's standing rules now live in `docs/rules/eric.md`,
each with the test that guards it.

**The rule:**
- A brief lists the standing rules of the area it touches (`docs/rules/eric.md`, the area's decisions) and keeps them. When
  Eric's new words seem to clash with one, ask him; never read a clash into them.
- A test that guards one of Eric's rules changes only with his OK. A brief never says "update the specs to the new
  behavior" for one, and every PR lists the test checks it changed or removed.

## A scoreboard that rebuilt itself every phase (Nov 1, 2026)

**What Eric saw:** in a 50 v 50 on his iPhone, the scoreboard's box under the board "flashing… being rebuilt in a weird
way", a problem seen before.

**The cause:** each phase of a turn (your pick, the counting, the reveal, the other team's turn) is a screen of its own,
and each built the box under the board anew. The new scoreboard measured its room in a `useEffect`, after its first
paint, so its first frame showed 3 rows, then all of them, and the rows' area grew over half a second (its height
transition): the rows wiped in from the top, two or three times a turn. The checks measured the box's place and size,
which never changed, so none failed.

**How it was found:** a per-frame sampler (the box element, its rows) and the painted frames across turns and a cut at
390 × 750: 5 box elements in 2 turns and a cut, rows 3 → 9 after each.

**The fix:** one box element for the match (`KeptBox`), and `MiniTower` measuring in a layout effect from its last room.
docs/decisions/2026-11-01-crowd-steady-box.md.

## A defeat that never came (Nov 9, 2026)

**What happened:** main's full run on 729e639 went red on `e2e/boss-result.spec.ts:44` (phone, both tries): after
`?mate=1` and START, `.results h1` never came. It had passed before, and it passed locally. Only CSS had changed.

**Why:** START with no boss picked plays a random one. `?mate=1` (`bossMateTest`) has the boss play a mate in one from
1.f3 e5 2.g4, but only among the moves his rules allow, and only on his ordinary move: Wrangler's first move is always
his long pull (`pigTurn` plays the pull before the mate is looked at) and Sawyer's first move must be a pawn's (his
split). Both played 2…d5 and the battle went on. 2 bosses of 14: about one run in seven per try, so it came and went.

**How it was found:** the defeat path run once per playable boss (`?boss=<id>`): 12 passed, Wrangler and Sawyer
failed. `?win=1` passed for all 14.

**The fix:** the spec names Hollow (as `king-attack` and `shop` already do), and the switch's comment in settings.ts
says which bosses it can't mate at once. docs/decisions/2026-11-09-boss-result-red.md.

## Uploads that waited for the GPU, and an atlas that never gave room back (Nov 11, 2026)

**What Eric saw:** `/town?report` on his iPhone 14 Plus. Warm: 4,353 uploads and 12 atlas resets in 28 s, most of the frame "Outside
our code". Cold: frames up to 259 ms while turning, painting and uploading.

**The cause:** two things. (1) The town's 2D pictures (tags, signs, the bubble, text) were canvases the browser drew on the GPU.
Uploading one to WebGL first waits for the GPU to finish what it's drawing: 30 to 120 ms an upload, headless. (2) The atlas only got
room back by starting a whole page again. A picture the sweep let go, or one that changed size, kept its old room, so the 6 pages
filled and reset over and over, and everything on them was uploaded again.

**How it was found:** each upload timed by where it came from, headless, once the loading screen had taken painting out of the
picture.

**The fix:** the town's pictures are painted and uploaded once, on a loading screen, onto an atlas sized for them. Only 2 spare pages
start again. The town's 2D pictures are made in memory (`art2d`). docs/decisions/2026-11-11-town-loading.md.


## A report that looked paused in every room (Nov 11, 2026)

**What Eric saw:** `/town?report` on his iPhone "is pausing when I run into the building, so I don't know how to capture it", the day
#638 made the report record rooms.

**The cause:** the rooms' frames were recorded, but the pill's "● Recording N s" was set in the town's frame loop, which stops while
you're in a room. Inside, the pill stood still. #638's tests checked the recorded frames and the `?fps` pill, not the report's pill.

**The fix:** the recorder tells the pill each new second (`FrameRec.onSec`), whichever loop records. The e2e check walks in a room and
reads the pill's texts. docs/decisions/2026-11-11-room-smooth.md.


## Floor tiles that stood up (Nov 11, 2026)

**What Eric saw:** in Rolling Dough's back room, on his iPhone, the table and its board ghosted, and dark squares on the floor as he
walked round it; "the same in the main bakery".

**The cause:** the back room's tiles were named `bfloor-` and `rug-`, and the room bakes only names starting `floor-` into its floor.
Every tile stood up as a piece each frame, and went see-through over you, as a cave's rock does. The see-through rule reached the
whole room (and the table) because the room has a floor's shape. The room's unit tests checked walls and paths, not that its floor
was a floor; the stills at rest looked right.

**The fix:** the tiles renamed; a room lists what may go see-through (`seeThru`). A unit test: every square has a floor tile baked
in; an e2e check walks round the table: no tile stands, nothing but the door and near wall see-through.
docs/decisions/2026-11-11-room-smooth.md.

## Escapes lost as a pop-up opened (Nov 11, 2026)

**What happened:** main's full run went red on retry-only passes in `town-chat.spec.ts:1410` (a player's own line menu stayed open
after Escape) and `shop.spec.ts:1480` (the "Buying opens soon" pop-up stayed open after Escape, many runs), and on
`squads-play.spec.ts:304`, the very test written for this in October.

**Why:** the town chat's line menu and the shop's pop-up added their Escape listener in a `useEffect`, which Preact runs after a paint
(up to about 100 ms later, more on a busy phone or CI): an Escape pressed as they opened was lost. The party sheet had been fixed for
this on Oct 16, but its test's watcher fired on any `[role="dialog"]`, and `index.html` always holds one (the hidden "Turn your phone
upright"), so it could send its Escape before the sheet existed.

**How it was found:** the CI snapshots (the pop-up still open, the sheet still open with nothing else on screen), then an Escape sent
from a MutationObserver the moment each pop-up is in the page: the menu and the pop-up stayed open on the old build, every time.

**The fix:** layout effects for both listeners; each spec presses Escape at the pop-up's first frame; the party sheet's watcher waits
for `.sq-party`. docs/decisions/2026-11-11-flaky-batch.md (it lists eight more pop-ups with the same `useEffect`).

## Hollow's dark at Babur's mate (Nov 11, 2026)

**What Eric saw:** "when Babur mated me it showed the dark matter Hollow uses on the tile."

**Why:** the mate on your king was built for Hollow first (Oct 10): the king toppled into his dark (`darkItem`) and flashed his
violet at each lash, both drawn in the shared `KingAttack.tsx`. When every boss got an attack, those stayed there, so every boss's
mate ended on Hollow's dark square. The tests checked Hollow's mate only. The same sweep found Dash's swipes showing Jefferson's
fireball pops (`popItem`).

**The fix:** the dark and the violet are Hollow's kit's (`mateMark`, `glow`); Dash got his own claw marks (`clawHit`); a test walks
every boss's kit. docs/decisions/2026-11-11-mate-effects-iphone-vibration.md.

## A level that popped twice a move, and a Back tap that was lost (Nov 12, 2026)

**What happened:** main's full run went red on retry-only passes in `boss-bar.spec.ts:204` (the level badge's animation read as `""`
mid-Full-Moon) and `town-leave.spec.ts:148` (still inside Babur's Circus 20 s after the room's Back was tapped).

**Why:** the match's screens are separate components, one per phase, so the boss bar and its level badge are put in the page anew at
every phase: twice a move. The lifted badge's gold pop (560 ms) replayed at each one, about nine times in one Full Moon, and the test's
read could land on a badge just replaced. In the town, `goOut` returned at once while the door was busy, and the door stays busy until
the room's warm-up frames and its 260 ms fade are done (up to about 1.3 s after it's drawn): a Back tapped then did nothing.

**How it was found:** a MutationObserver logging each `.boss-level` put in the page (with the phase), and one tapping Back the moment the
room's canvas is drawn: the pop replayed at every phase, and the room stayed, on the old build every time.

**The fix:** the badge carries on its animation from when the lift or slash began (`levelSince`, a negative `animation-delay`); the town
keeps a Back tapped as the room fades in and goes out once it has (`outNext`). Each spec has the check that failed on the old build.
docs/decisions/2026-11-11-flaky-batch.md, "Batch 4".

## A plip that never played on a busy page (Nov 12, 2026)

**What happened:** main's run went red on a retry-only pass in `gardener.spec.ts:229`: four plips for the opening's five seeds.

**Why:** a sprite plays a frame's sound as it draws that frame, and a frame a slow tick jumps past still plays (Oct, Wrangler's tug), but
only from the second drawing on. A seed's plop is put in the page by a timer at its landing; on a busy page the timer came over 55 ms
late, the plop's first drawing was already past its first frame (the one with the plip), and the sound never played.

**How it was found:** the page's CPU slowed 4x through CDP (`Emulation.setCPUThrottlingRate`): four plips in 5 of 6 runs.

**The fix:** the first drawing plays the cues the one-shot passed over since it began, up to `LATE_CUE_MS` (1 s) late. A unit test.
docs/decisions/2026-11-12-flaky-batch-5.md.

## His words over his face as he grew (Nov 14, 2026)

**What happened:** Eric, playing the Hidden Boss's child form on a computer: grown to 20, his line sat over his face, the tail at his
chin. The cutscene's man and the phase change (his line by his empty place, far from him on the board) the same day.

**Why:** a bubble's place was a number set once per drawing (CSS per character id; the cutscene's hand-typed head spots; the side
box's place), never checked against the drawing shown. His child form is one drawing whose height changes by age; the cutscene's spot
missed the scene's 38 rows of headroom; the phase change draws him somewhere his box isn't. Every test said a line showed, none where.

**The fix:** the heights come from the art (a kit's `heads`, the cutscene's spots), each equal to the measured frames in a unit test; on
the board his words go over his figure. An e2e check measures the bubble's bottom against his head at each age.
docs/decisions/2026-11-14-recluse-bubble-grows.md.


## A deploy that took an open tab's files (Nov 15, 2026)

**What happened:** Eric, on a computer, came back to a tab open from before a deploy and challenged Wrangler: the page loaded again,
the town at its center, his challenge gone.

**Why:** the new version's service worker deleted every older version's cache as it took over, and the deploy had taken those files off
the server. The tab had its code nowhere. The "a deploy landed" e2e ran with the service worker blocked (it got in the way of the
route that refused the file), so it only ever tested the reload, never what the worker does to an open tab.

**The fix:** each version's files stay while a tab runs that version; the fallback reload comes back where you were, with the
challenge or room opening. docs/decisions/2026-11-15-stale-tab.md.

## A cleared browser marked again by its own open tab (Nov 15, 2026)

**What happened:** the ban e2e ("a ban means you can't sign in") passed only on its retry on main and PRs from Nov 14: after "a fresh
browser (cookies and storage cleared)", `/` showed the ban screen, or a guest home, instead of the sign-in.

**Why:** the test cleared the cookies and storage of the tab still open on the ban screen, about 50 ms after it drew. That tab still
had requests on their way, and the answer to one sent before the clear (the ban answer, which marks the browser and writes
`brc.banned`) landed after it. The server was right: the request came from the banned browser. A fresh browser has no old tab. CI's
retry records a trace, which slowed the page enough that the answers were always in before the clear: 0 failures in 40 traced runs
locally, 1 in 20 untraced on each project.

**How it was found:** a request log in the test (every request and answer with its cookies, the test's steps, the storage at the
failure), run 20 times per project without a trace.

**The fix:** the fresh browser is its own context, the open tab closed first. docs/decisions/2026-11-15-fairplay-fresh-browser.md.

## Windows lit over Chandy's Swamp (Nov 16, 2026)

**What happened:** the night after Chandy's Swamp went live, Eric saw six lit windows in a grid glowing over the swamp's water and its
trees, as if a building stood there.

**Why:** two things together. South Street's row backs onto Meadow Street's, and the swamp's lot and box run back over it, so that
row's fronts stood inside the swamp, their rear walls' windows behind its trees. Those windows should still have been hidden: the
light layer cuts each light where something is drawn in front of it. But it kept the boxes of only 128 lights a frame and silently
dropped the rest, and a night street draws about 260. The rows' rear walls are drawn late, near the camera, so theirs were dropped,
and nothing could cut them. Every solid building hid the bug: there's rarely anything in front of a lit window but a passer-by.

**The fix:** the list grows; an open home leaves the row behind it open. docs/decisions/2026-11-16-chandy-pond.md.

## Off the first load, onto the first tap (Nov 17, 2026)

**What happened:** the morning after the bundle split (#759) went live, main turned red four times on tests that open a screen: solo's
"Today's openings" and chat-mod's lobby heading missed their 5 s, boss-select's stage figure wasn't drawn yet.

**Why:** the split took every boss's code off the first load into the match's chunk, which home fetches 1.5 s after it shows. Its
evaluation (the bosses' kits are built as it loads) costs 0.4 s on a fast machine and a few seconds on a busy CI runner, where it had been
part of the page load before. Tests tap on within a second of home, so it ran after their tap: inside the very wait they time (a blank
lobby screen meanwhile, or the opening of a solo match pushed past its 5 s). On a phone, a player tapping fast saw the same blank lobby.

**The fix:** home loads it as soon as play is next (the Bot level box, the queue, Play with friends), making a lobby keeps home until it's
in, and the e2e helpers wait for it once before the tap into a match. docs/decisions/2026-11-17-match-chunk-on-intent.md.

## Lines on the star's seat (Nov 17, 2026)

**What happened:** Moon's Ride's pawn was sunk into a seat on the star. Eric, with his own look (suit, crown, parrot), saw a horizontal
line, then (after a fix) lines again: the lip's arc across his coat, a light band and a dark curve under it, a dark stroke over an item.

**Why:** the seat was made by drawing a second copy of the star in front of the pawn, masked to what lies before the lip. Every edge of
that copy (its outline, its rim light, its shading, the mask's own edge) fell on the pawn and its items. Four passes moved the mask; each
left a different seam. The checks looked at a few frames at phone size, not his look zoomed in.

**The fix:** the star is drawn once, behind; the ride's front draws nothing; the pawn is clipped by a shape the ride gives (`pose.hide`)
whose edge is the lip's own line. docs/decisions/2026-11-17-star-seat-one-layer.md.

## Babur's pump in the taller bar after a toss (Nov 17, 2026)

**What happened:** main's full run failed tiger.spec's pump on a computer once: at 1440 × 900 the pump was in the taller bar, not
beside Babur; it passed on the retry. #774's own runs passed.

**Why:** #774 made Babur turn to his pump for his toss (`.bc-flip`). His side place (`fitSides`) and the pump's (`pumpPlace`) measured his
sprite's box as drawn that moment: a screen drawn mid-toss read a box 4 art px over, stood him 13 px further left, and the pump, 3 px
inside its limit there, went in the taller bar for good. Only a turn change landing inside the toss showed it.

**The fix:** both measure his box at rest in his place (`figureRestBox`); the spec now turns him and re-measures, every side size.
docs/decisions/2026-11-17-tiger-pump-mid-toss.md.


## Chandy played other bosses' sounds (Nov 18, 2026)

**What happened:** Eric, playing Chandy: "I think I noticed a big boy sound reused in chandy, can't do that". Every one of Chandy's
23 cues was a placeholder from another boss's pack (Big Boy's clack, Moo's zap, Hollow's tick…), and so were his intro's three and
Dodge's four, which had his own names (`chandyBeam`…) but were made from Moo's, Sawyer's, Ginger's and Hollow's sounds.

**Why:** his art and rules shipped before his sound pack, with "the nearest in feel" borrowed to fill in, each marked "until his own".
Nothing checked whose a sound was, so the placeholders went live and stayed.

**The fix:** his own synthesized pack (`characters/chandy-sounds.ts`), and the cause: one test over every boss's sounds
(`boss-sounds-own.test.ts`) that fails on any sound named after, or made from, another boss's pack. No more borrowed placeholders.
docs/decisions/2026-11-18-chandy-sounds.md.


## A card hung off to the left (Nov 20, 2026)

**What happened:** Eric opened the Battle Tower's clerk's card on his phone: a centered "Clerk" over a left "OPEN PARTIES" label and a
left hearts row, the card hung off the left of the screen (placed over the clerk's head, clamped to the edge), and a tall box holding
one line at its top ("Reading the open parties…"). "Those are the small things that add up."

**Why:** each piece was added in its own PR with its own alignment (a list's label left, a flex row with no `justify-content`), and the
card used the small speech-bubble placement made for one-button cards. No rule said what a card's alignment is, so each author chose.

**The fix:** one rule (the card centered; its titles, labels and short lines centered; true lists may stay left), the clerk's card in
the middle of the room above a phone's walking keys, its empty line and plan line centered in their boxes; the rule is in
`.claude/LESSONS.md`, and `e2e/battle-tower.spec.ts` measures the card's place and its lines. docs/decisions/2026-11-20-ui-centered.md.


## A mate the test walked into, and a figure measured before it came (Nov 20, 2026)

**What happened:** main's full run on f25c38a went red on two tests that passed only on their retry. `recluse.spec.ts`'s child-form
test waited 120 s for its move and found the result screen: Defeat, "The Hidden Boss wins", after 5 of your moves, before the test
ever pressed Win this form. `boss-select.spec.ts`'s new speech-tail test threw `Cannot read properties of null` on its first tap.

**Why:** the Recluse test's move picker pushed the a-pawn (a3, a4, a5, a6…), never defending, against a real engine: the child's
`…Qxf2#` lines are open by move 4, and a mate ended the match. Each spec had its own picker, and each had missed a case before (a frozen
piece, Oct 15; no quiet move left, boss-bar, the same day). The tail test measured the stage's boss figure, which comes with the match's
chunk (lazy-game.ts), loaded as the screen opens: on a busy runner the first tap beat it. The other stage checks already waited for it.
The new end screen (#855) played no part.

**The fix:** one picker for every spec that just needs a move (`pickMove` in `e2e/helpers.ts`: allowed, quiet, preferred, and never a
move that lets the other side mate at once), used by recluse, boss-bar and boss-dock; the tail test waits for the figure's paint, as the
stage's other checks do (reproduced with the chunk delayed 2.5 s: the same TypeError before, a pass after).
docs/decisions/2026-11-20-flaky-pick-move.md.


## A trigger pulled into a Slam already on its way (Nov 21, 2026)

**What happened:** main's full run on f75947d went red on `alfil.spec.ts`'s "Slam right after a queen is taken" test, which passed
only on its retry: "the triggered Slam landed within the time cap: its own banner, once · Expected: 2 · Received: 1". Its banners:
TUSKS! | TUSKS! | RAGE! | MAMMOTH SLAM! | QUEEN DOWN!, then the battle ran on to a draw.

**Why:** the test offered its queen on the turn his meter warned (RAGE!). His meter's own Slam came at the start of his turn and his
move took the queen, so the test's trigger came while that Slam was under way, and the trigger is refused then (it never overlaps
another: `triggerUltimate`). The test never looked whether it took. Forced locally (the queen held back until RAGE!), the trigger was
refused every time, and those runs passed only because the meter later brought another Slam that the test counted as the trigger's.
The game was right; Sawyer's timing (#856) and the end screen (#855) played no part.

**The fix:** the test offers its queen only when no Slam is warned or under way (`powers.warned`, `powers.ultAt`) and keeps it out of
reach while one is, and it states that the trigger took (`powers.ultNext`). Forced again: 8 of 8 passed the way the test means
(RAGE! | MAMMOTH SLAM! | QUEEN DOWN! | MAMMOTH SLAM!, the trigger taken); unforced, 12 of 12.


## The same mate, in a spec the fix left out (Nov 22, 2026)

**What happened:** main's full run on 8012d122 went red on `smudgy.spec.ts:189`, which passed only on its retry: `yourMove` waited
90 s for your turn and got the results ("Smudgy wins" after 5 moves). His swap had hidden his rook on f7, so the f-file stood open
behind f2, and the spec's own picker (a knight's quiet move first, threats never looked at) played 1.Na3 a5 2.Nb5 Ra6 3.Na7 e5 4.Nc6
Qh4 5.Na7 Qxf2#. Nov 20's fix had made one picker (`pickMove`) for exactly this, but moved only three specs onto it; six kept their own.

**The fix:** every one of them plays through `pickMove` now (smudgy, moo, gardener, tiger, folio, king-save-altered). An exhaustive
search of the test's five moves (both sides, every swap, any reply of his) found 9 mating lines with the old picker and none with
`pickMove`. Smudgy's `yourMove` fails at once on a finished battle, naming the end, the position and the moves.
docs/decisions/2026-11-22-flaky-smudgy-swap.md.


## Three review rounds, one cause (Nov 22, 2026)

**What happened:** PR #885 (solo Resume or Forfeit: a solo boss battle kept on the device and played on after a reload) went through
three reviews, and each found holes the last round's fixes had left. Round 1: a reload while your move was scored took it back (I2);
Chandy's Dodge replayed from round 1, its answers known (I3). Round 2: a Solo raid's crowd re-drawn by a reload (D1); a Dodge round
replayed after its teleports (D2); a power-up's hints free again (D4); the God King's call replayed as no move (D5). Round 3: two
windows, the second one's Resume opening a Dodge round before the teleports the first had shown (E1); Dash's Scramble Rush and Hollow's
Lights out replayed after their sweep or their answers, seen in passing.

**Why:** every one was the same bug. The battle showed the player something (a move scored, the bots' picks, a power-up's hints, a
teleport, a sweep, a verdict) before the kept game held it, so a reload, a crash or another tab resumed from before it was seen. Each
round added a keep at the power its review named, and each new keep was right; the next review found the next power. The cause was
where the keeps lived: scattered at the steps someone had thought of, with no rule that said where one must be.

**The fix:** the rule, in one place. A kept battle keeps in `show()`, which every update passes on its way to the screen (`set` and
`emit`), before it reaches it, whenever the kept game would change (the times alone don't write: a Solo raid's turn has about 56
updates, mostly its bots' progress, and 4 writes); and at each beat a timed moment's screen shows by the clock alone (a Dodge's
teleports, the Rush's sweep, each Lights out round), 100 ms ahead of it. One `KeptGame.moment` (the time into it, your inputs) serves
every timed power; a rejoin carries the Rush and Lights out on from it as the Dodge already did, and keeps what it was kept with until
its first round (EN1). The scattered keeps went, and so did the `stopped` check after each: a stopped match's searches are never sent
and its timers are cleared, so the step that found the stop ends there wherever it is. Keeping the steps the old keeps skipped showed
two rejoins that had never been reached (the dark's move due, a strike due after the crowd's move), now played as they would have
been. One test walks every timed power and moment in Boss alone and a Solo raid and checks the kept game at every update and every
beat. docs/decisions/2026-11-22-solo-resume.md.


## A typed "hello" that never left (Nov 25, 2026)

Eric typed "hello" twice in a ranked 1 v 1 and it never showed, not even to him. Typed chat came to every match on Nov 7 through the
shared `MatchChat`, whose messages carry the text in a new field (`text`) and the opt-in in another (`typed`). The 1 v 1 passes its
chat's messages to its own socket through a small bridge in `duel.ts`, written before typed chat, that rebuilt each message from the
fields it knew: `{ t: "chat", say }`. The text was dropped, the server got an empty quick line, refused it with a reason the app shows
no words for, and the field had already cleared. The unit tests checked `MatchChat` and the room separately, each with the fields; the
lobby's e2e typed in a lobby and a team match; nothing typed in a 1 v 1.

**The fix:** the bridge forwards each message as it is (only the lobby's `to` left off), so a field added later goes through. The 1 v 1
has an e2e that types. docs/decisions/2026-11-25-duel-vote-and-chat.md.


## Folio's Draft that never came in the smoke (Nov 25, 2026)

Main's full run after #953 went red on boss-smoke's Folio: `{ passive: false, ultimate: true }`, passing on its retry; both runs
used nearly all of the 70 s deadline. The Draft marks only a defended piece of yours that Folio attacks with nothing cheaper, and the
smoke's crowd shuffles a knight between a3 and b1 with every other piece at home. So the Draft came only when Folio happened to open
its f8 bishop onto a3 while the knight stood there: turn 4 or later locally, sometimes not at all on a busy runner. The same kind of
miss came on Nov 16 for Chandy (his lock-on waits for a capture), patched then with a line of the crowd's that bets on the engine
taking a free bishop. A search over every reply showed no crowd line can force the Draft's condition from the usual start: Folio
can keep its pieces home too.

**The fix:** Folio's `?power=draft` starts from BALLOON_TEST_MOVES (its queen on d5), as Don Dough's and Smudgy's switches already
do; after the smoke's Na3 every reply leaves a mark, and a unit test checks all of them. docs/decisions/2026-11-25-folio-draft-test-start.md.


## The town that never went away (Nov 27, 2026)

Eric's phone reloaded the game twice after Battle Tower floors (Big Boy, then the Stranger), each time onto the plaza. No test
measured memory, and every e2e passed. A probe of live canvases, ImageBitmaps and WebGL textures (`e2e/mem-probe.js`) across a floor
showed the last town's renderer and its pictures (about 230 MB) alive through the battle, held by a window hook a room never took off
(`__shopElves`), and, once that was fixed, by module-level vnodes (TowerHearts' pixels) and Preact's first vnode, whose handlers keep
the screen's refs. Back from the floor, a second whole street loaded beside it just to show the tower. A heap snapshot's retaining
path (CDP `HeapProfiler`) found each holder in minutes; guessing had found none. docs/decisions/2026-11-27-town-return.md.

## A storm that showed before its scene, and sheets let go every turn (Nov 27, 2026)

Eric, playing the Stranger on a phone: "right when he triggered his ult, it showed the tornado before he even initiated anything ...
for a split second around the board", and the whole scene "looks clunky, like a second thought". A frame-by-frame record (every frame's
ring strength, dim and figure box, read in the page) showed why. The storm's turn begins in the rules as his move shows, about 450 ms
before the scene's banner, and the board's layer drew the ring, the rift and the dim from that state alone. The banner then covered the
middle of the board for 1.5 s of the scene: his landing and his swords coming out were never seen. His figure passed from his bar's own
(101 px) to the scene's (137 px, 36 px off) in one frame, and back. And at every phase of the storm's turns the ring, the rift and the
dim were gone for a frame: his figure's component let the storm's sheets go in its cleanup, and the match's screens are drawn again every
phase, so both sheets were fetched and decoded again each turn. The tests had checked that each thing showed, never that nothing showed
before, nor every frame between.

One false trail: the recording had a quarter-second hole at his leap. A trace showed the page drew every frame; headless Chrome's
screencast delivers none while a text box's line ends.

**The fix:** the layers wait for their scene (`sceneOf`'s `ahead`); the banner whole before his leap; his hop from his own figure's
measured box; the sheets kept through a redraw (`keepStranger`); the shade one element on the page; the spec records every frame from the
battle's first. docs/decisions/2026-11-27-stranger-polish.md.

## The Stranger beside floor 11's bosses (Nov 30, 2026)

Eric's phone, floor 11: the Stranger stood on the boss's mark between the gingerbread man and the giraffe, though he wasn't in the battle.
His farewell (Nov 29) had played there, pending from an unlock made before it shipped. At its end the code stopped its page watch, and
that stop also set his clock back to its start (right for a hidden page, wrong for an ending), so the scene drew him on his mark again,
on through the walk-in. The spec's recorder kept only frames where his clock ran, so the frames after his end, where he stood again,
were never looked at. **The fix:** ended, he's dropped from the room; never drawn once a walk-in has begun; the floor room's ways out
wait while he talks; the spec records every frame after the notice. docs/decisions/2026-11-30-stranger-farewell-floor.md.

## A moon seen through the land as it faded in (Dec 2, 2026)

Eric, on Moo's Full Moon: "it still shows the moon first, so you can see the moon before you see the landscape, and so you can clearly
see the moon is just like drawn behind the land ... it should really be making sure that they appear at the exact same moment." The
Nov 20 fix had put the sky, the moon and the land in one picture file, so they could no longer arrive apart. But they were still drawn as
three elements, each with the field's fade-in opacity: at half faded, the bright moon showed through the half-faded hills and grass, its
whole disc where only its top should be, for every frame of the fade. The spec checked the elements' order and that the picture's fetch
was done, never the pixels, and the frames tool's stills skipped the fade. A frame-by-frame record of the fade (every painted frame,
before and after) showed it at once. **The fix:** the field is one canvas; the sky, the moon and the land are drawn on it in the same
frame, and the canvas fades as one. The spec reads the canvas's own pixels every frame. docs/decisions/2026-12-02-moo-moon-sync.md.

## A boss crate that opened over a busy room (Dec 2, 2026)

Eric opened a boss crate and found it different from the winter and beta crates: "it should function the same", it "seemed like a bit
cheaply built". All of them already used the one opening component, and recorded from the Crates tab they matched frame for frame. The
difference was where they opened. A series crate opens from the Crates tab, a page the town stops drawing under (Nov 30). A boss crate
also opens from its shop's "Open now" and the claw machine, over a room whose frame loop went on under the opening. On a phone at 4×
slower the claw's opening got half the frames (34 ms each against 17), and on a real phone that is when a strip's tiles can't be painted
in time. The claw's Open now also skipped the tap sound and the sounds made ahead that every other Open had. The tests opened boss crates
only to see their reveal. **The fix:** a shared signal (`crate-open/cover.ts`) stops the town and the shop rooms while any opening is up;
one Open tap (`openTap`) for every button; and a recorder (`watchOpening`) holds a winter crate's and a boss crate's "Open now" to the same
first frames, with the room drawing none under it. docs/decisions/2026-12-02-boss-crate-open.md.

## A drip a computer never heard (Dec 2, 2026)

**What happened:** main's run on 74b18a49 went red on a retry-only pass in `smudgy.spec.ts:283` on the computer: the strike showed his
rook, the paint dripped, but the sound log had no `smudgyDrip`.

**Why:** on a computer a boss casts where he stands (`InPlace`), so his figure's own draw loop (`BossCharacter`) plays the cast's cues,
as it draws each frame. Since Oct the corner sprites (`SpriteAnim`) play the cues of frames a slow tick jumped past (Wrangler's tug, the
plip); the figure's loop never did. Smudgy's `drip` sits on a 60 ms frame, and a tick over 60 ms on a busy runner skipped it. A player on a
busy computer missed it the same way, and every boss's short cued frame in his bar was at the same risk.

**How it was found:** the spec with the page's CPU slowed 6x through CDP: see the decision note for the counts before and after.

**The fix:** the figure looks its frames up again over the gap since its last drawing (`skippedFrames`, every 10 ms, the last second) and
plays their cues once. Unit tests. docs/decisions/2026-12-02-figure-skipped-cues.md.

## A crate opening that stumbled as it began (Dec 2, 2026)

Right after #1133, Eric opened Beta Crate Series 001 from its page: "still is like a little wonky, like right when the animation starts."
#1133's recorder held the strip's position and the room under it, and both were right. Recorded at 4× slower, the first ~650 ms had about
four frames. The crate page under the layer redrew its odds rows (an item picture each) at the tap and again when the answer came back.
The stage forced a layout after each style change and drew its light masks on the first opening. The gold line was drawn bright, then
dimmed as the strip was set up. And the box was measured after its drop animation existed, so it was read 340 px up, and the item came
down from above the strip instead of rising out of the box. No test looked at the line's brightness or where the rise began. **The fix:**
the odds memoized (`CrateOdds`), sizes read before any animation, the masks made at the first idle moment, the line's CSS its resting
glow; `expectOpeningStart` now checks the line and the rise. docs/decisions/2026-12-02-crate-open-start.md.

## A heartbeat that kept the old service worker (Dec 2, 2026)

**What happened:** main's run on e4d5f07d went red on a retry-only pass of `town.spec.ts:225` ("an old tab after a deploy"), the
third time since Nov 19. The test's own report said the next worker had installed and sat waiting for 60 s while no page request was
open. The Nov 29 change (music off in that test) had aimed at a reply still streaming, and it wasn't one.

**Why:** our worker passes every API request on, but the browser still wakes it for each one. When the next worker is ready, Chrome
stops the old one as soon as it is idle. A town heartbeat that arrived as it stopped started it again, and Chromium's fresh start forgets
that the worker is meant to go: it then waits for 30 s without an event, which the town's heartbeat (every 5 s) never allowed. The new
version waited until Chrome's 5-minute limit. A player in the town after a deploy had the same wait, unseen.

**How it was found:** the test run under load with a log in the worker of every event it handled, and Chrome's own view of each worker
(CDP's `ServiceWorker` domain). One stuck run in 24 showed the old worker stopping and starting again in the same 14 ms as a heartbeat,
then answering only heartbeats. Chromium's source (`service_worker_version.cc`, `StartWorkerInternal`) showed the mark being cleared. A
held install made it happen every time: 12 of 12 stuck before the fix.

**The fix:** the worker routes `/api/*` straight to the network as it installs (Chrome's static routes), so no API request reaches it.
16 of 16 held-install runs and 24 of 24 runs of the real spec took over. docs/decisions/2026-12-02-sw-api-routes.md.


## A server starved by the browsers beside it (Dec 2, 2026)

**What happened:** main's run on cbd12ee6 went red on a retry-only pass of `live-window.spec.ts:24`: PLAY wasn't on home 5 s after the
page opened. Home was waiting for the local server, which took 4.7 s to answer anything in that window and then dropped its
connections. Nov 11's batch had seen the same stall fail three autochess tests in a row and left it unread.

**Why:** the e2e server shares the machine's CPU with two browsers, and a page drawing the town (WebGL, drawn on the CPU) takes most
of it. In a helper's container Linux splits the CPU between sessions before threads, and Playwright gives each browser a session of its
own, so the server sat ready to run with no CPU at all for up to 16 s. On CI the container has one cgroup and the server got a thin
share: stalls of 2 to 4 s on every rerun of the shard, and longer ones now and then.

**How it was found:** a probe asked the server for `/api/status` every 100 ms beside the real specs, and `/proc` was sampled every half
second for each process's CPU, state and priority. During each stall the server's thread was runnable and barely ran. Raising its
nice alone did nothing in the container (it counts only inside the session's group); dropping Chromium's own boosts made it worse;
raising the server's session group fixed it locally, and lowering the browsers fixed it on CI too. The same files in Playwright's image on GitHub's runners gave CI's numbers.

**The fix:** Chromium starts a step below the server, at nice +10 and in a session group at +10, which needs no privilege. Raising
the server instead was tried first and dropped: on CI it needs SYS_NICE, Chromium used that too, and a page's own script went
unanswered for 55 s. docs/decisions/2026-12-02-e2e-server-autogroup.md.

## A God King move that moved the whole page (Dec 2, 2026)

Eric, on a computer: when the God King played a move, the side menu, the board and his dock all moved, and the move list shrank. The Nov 26
frame (`bf-frame`) was meant for "every screen of the battle", and each screen opts in with its own class. Boss alone's plain move never
reaches the crowd's reveal, so the screen his move (and his Last Stand) plays in was missed, and no test drove that path on a computer.
**The fix:** the reveal takes the frame; `e2e/formats.spec.ts` drives his move at 1920 × 1080 and compares every frame's boxes with the
first. docs/decisions/2026-12-02-gk-banner-no-shift.md.

## A 15-second wait raced by the test (Dec 2, 2026)

**What happened:** `town-chat.spec.ts:1075` failed on 3 of 6 of GitHub's runners after #1158. A "too soon" try showed no gray line, or
a second try didn't replace the first. The game was right: the try came after the 15 s wait and went.

**Why:** the test sent a message, checked that typing closed, tapped to open it again and tried to send, all on real time. Those ten or so
round trips to a page drawing the town took 2 to 4 s on a quiet machine, 11 to 14 s with the CPU busy, and more than 15 on a slow runner.
An earlier fix (main 65902dc3) moved the tries forward, which only narrowed the race.

**How it was found:** the failures' messages on the batch runners, then the test run with its timings printed, quiet and beside four busy
loops. The first fix paused the page's clock; the first line then went from the log under load, because a paused clock also stops the
live line and the local server forgot the room after about 10 s without a request.

**The fix:** the page's date stands still (`setFixedTime`) while its timers run, and the test moves it, so the checks are exact (15, 12,
1 second, then sent at 15 s). docs/decisions/2026-12-02-town-chat-wait-clock.md.

## Don Dough's music that never started (Dec 2, 2026)

**What happened:** main's run on 2e4c6caa went red on a retry-only pass of `zebra-home.spec.ts:285`: Don Dough's battle was on screen
and his theme had neither started with his splash nor been carried into the battle (`music:splash`, `music:carry` both missing).

**Why:** Eric's Nov 29 rule was that a boss's theme starts downloading the moment you challenge him. The street's door, the boss menu
and the splash each did that, but Don's Challenge card in his back room did not: his theme was first fetched by his splash, about
20 s later, after his beat and the walk-out. On a busy runner the 2 MB loop then decoded after the splash had gone (2 s at most), and
the splash's music code dropped any theme decoded after its end, even with his battle already on. Silence lasted until the battle's
"START!". A slow phone on a first visit got the same silent splash.

**How it was found:** the failed attempt kept no trace, but the retry's showed the theme's two requests only at the splash, 32 s after
the Challenge tap. The same spec with the loop's download held 4 s (the service worker blocked so the hold applied) failed 3 of 3 with
CI's exact `[]`.

**The fix:** the Challenge card starts the download as it's tapped (ShopRoom.tsx, `roomMusicLoad`), and a theme decoded after the splash
is gone is carried on by its battle if that battle is on (`splashMusic`). The spec now checks both pieces are fetched by the end of his
beat. The held-download copy passed 4 of 4 and the real spec 4 of 4 (plus the whole spec, both projects).
docs/decisions/2026-12-02-don-theme-on-challenge-tap.md.

## The standings that scrolled back by themselves (Dec 3, 2026)

**What happened:** Eric, Dec 2, scrolling the 50 v 50's standings on a wide computer: the list jumped back toward row 1 at every pick and
reveal, with empty space above it.

**Why:** the column beside the board was the scroller, and `board-foot.ts` padded it so the table's top sits on the board's, measuring the
table's top on screen after every render. Scrolled, that top had moved up by the scroll, so each render added the scroll to the padding.
The column-rule test measured the table unscrolled, so it never saw it.

**The fix:** the rows scroll inside the table, the column never scrolls, and the measure reads the laid-out top (`+ scrollTop`).
docs/decisions/2026-12-03-crowd-standings-scroll.md.

## A pick inside the late-pick grace (Dec 3, 2026)

**What happened:** main's run 47065436382, after #1186: crowd-play.spec's new test of the 50 v 50's time vote picked once Extra time
had started and expected one extra spent. It stayed at 2 for 20 s, then passed on the retry.

**Why:** the test waited for the amber clock, which shows at the move's deadline, and picked about 160 ms later. The game takes a pick
up to `lateGraceMs` (300 ms) past the deadline as made in time (solo and the lobby both count the extra from `now - lateGraceMs`), so
that pick was on time and spent nothing. The game was right. The test acted on the screen's moment instead of the game's.

**The fix:** the test waits in the page until `Date.now() > deadline + lateGraceMs`, then picks. It checks the same thing.
docs/decisions/2026-12-03-main-flakes-crowd-extra-grex-char.md.

## A fake engine container with no limits, twice (Dec 3, 2026)

**What happened:** PR #1194 (the judges' online audit) went through five review rounds. Round 4 found that a verdict, an audit or a lone
check often names more than the 8 moves the engine container searches, which it answers with a 400, so the lobby rested and audits failed
closed in a healthy match. Round 5 split such requests into groups of 8, and the tests passed. Its review (round 6) found that two such
requests at once, or an owed audit and the round's own, ran out of the container's 12 s, which is a timeout and a 5-minute rest. It also
found that trimming the request had let a padded move a report listed ride from a judge's board into the verdict, getting an honest partner
struck.

**Why:** every test and sim answered the lobby's requests through fakes that had none of the container's limits. Four rounds of fakes
answered any number of moves, so the 8-move rule went unseen. Round 5 put the 8 moves into one shared fake, but that fake answered every
group at once, with no clock and no queue, so nothing could take too long. The container is one queue for every lobby, and each search
takes about 2.5 s at 2M nodes. Separately, the board a judge's report makes and the request sent to check it were two lists of the job's
moves, and the trim changed one of them. The unit test checked the request and not the board.

**The fix:** the shared fake models the container's queue: each search costs time by its nodes, a request has 12 s from when it's sent,
and the judges tests and the judges' sim serve on it. A split request's groups share 1.5 searches' nodes and go together, so two at once
fit, and owed audits are asked between rounds. One function, `jobMoves`, now gives both what a board carries and what a request names.
docs/decisions/2026-12-03-judges-delta4-fixes.md.

## Two guests for one page (Dec 3, 2026)

**What happened:** fairplay.spec's silent-pool test failed three ways in a week (a pooled player paired at once; no pair at all; a
resident's pairing 4.8 s against `< 4 s`), and the boss results guard once found 0 of its 12 results on the case page.

**Why:** the spec's own `myId` asked /api/me right after `goto`. When the app's first /api/me was still in flight, neither had a
session cookie, so each made a guest, and the app's cookie landed last. The pool's row, the resident flag and the boss rating went on
the other guest, so the page played as an honest, new account. helpers.ts already had the cookie-waiting `pageAccountId` (the town-chat
story, 356dc03), but not exported, so specs kept writing their own. The 4.8 s was the test's own clock: a 2.5 s hold plus four round
trips on a loaded runner; the server paired them in one batch.

**The fix:** `pageAccountId` is exported and fairplay.spec uses it; the resident's pairing is checked by its first answer carrying the
game. docs/decisions/2026-12-03-fairplay-two-guests.md.

## Bosses off their platform's middle, one at a time (Dec 4, 2026)

Eric, Dec 4: Wrangler left of his platform's middle, Dash's feet near it but his ribbon off to one side, START over the difficulty row in
an 890 px window, Moo floating, the Stranger sunk on a black bar, Don Dough on a grey line: "Another bug, another day". Each had been fixed
for one boss (Big Boy's hand number for his feet, Oct 25) or one size (the stage's height guessed from the grid's height on a phone,
`100dvh - 547px`, and a computer's, `625px`). The causes: the stage stood a figure by a number from its art (`foot`) instead of its drawing,
slid a wide one aside, put its frame's bottom on the line whatever the empty rows under its feet, and sized the stage from constants that
only held where they were measured. Fixed by measuring each boss's body from his drawing, keeping it on the middle, measuring the room the
grid leaves, and leaving out every drawn ground shadow in one place. docs/decisions/2026-12-04-boss-stage-center.md.

## The town back after a lost context, on a busy runner (Dec 5, 2026)

**What happened:** town-street-render.spec.ts:258 (Eric's Nov 13 rule: a lost context draws nothing until it's back) passed only on its
retry on main, and failed twice on one PR's runs the same day; locally, under CPU load, 8 of 8 failed.

**Why:** phase 1c (Nov 28) made "back" a load: the town's files fetched again and everything uploaded and warmed under the loading card.
That PR updated town-street-load.spec.ts's check of a lost context (a 30 s wait, the card read) but not this older test, which still
polled `lost` with expect.poll's default 5 s, the timing of a few textures made again.

**The fix:** the test waits for what the game does: the card up as the context returns, then the card lifting with a load's budget.
docs/decisions/2026-12-05-town-webgl-back.md.

## A pinch that ran you a square (Dec 5, 2026)

**What happened:** town-controls.spec.ts:599 ("no finger of a pinch walks you") passed only on its retry in PR #1274's run: after three
two-finger pinches, the pawn stood one square north of where it began. Eric's rule (Dec 4): neither finger of a pinch walks you.

**Why:** the browser hands over a pinch's two downs as two events, one per finger, as a phone does. On a busy page a frame can run between
them. The hold-to-run check in that frame counted from the first finger's touch time, which the late page saw as long past the hold time,
so it ran you before the second finger was handled. The Nov 14 fix judged the release on the touch's own times but left the frame's
check judging on the clock. A run that frame starts also took away the first-time hint for good.

**The fix:** the frame's check counts from the first frame that saw the press, and a second finger stamped before the hold time takes back
a run a frame started; the hint waits until the run is settled. The spec now pinches on a busy page too (first finger stamped 400 ms
back): the old code walked in 3 runs out of 3. docs/decisions/2026-12-05-town-pinch-walk.md.

## A Dice Block rolled with every power off (Dec 6, 2026)

**What happened:** the independent review of #1305 (the Dice Block) rolled against bosses whose powers were live and found three bugs
the PR's tests had passed. A piece face landed while Alfil's Slam had two of your pawns in the air, and nine white pawns came down, a
position Stockfish refuses. The boss moves caught or moved pieces that Smudgy's camouflage hides and pieces under Hollow's dark. A drag
on a floor of three left Don Dough's gold on an empty square. The piece items had the same Slam gap.

**Why:** the runner tests rolled with every boss power off (`triggerFrom: 99`, `test: ""`) and against three bosses only. The guards were
written against the board as it stands, and the powers that keep pieces off it, hide them or track them never ran beside a roll.

**The fix:** one set of marks every landing reads (`ItemMarks`: marked, hidden or tracked, in the air), from the runner, for the rolls and
the piece items alike. The test that let them through now rolls against every tower boss alone with his passive on and his trigger live,
plus floors of three, each rolled where something is in the air, hidden or tracked, with the kit's checks on every position. With the new
marks switched off it fails three ways. docs/decisions/2026-12-06-dice-block-review-fixes.md.

## Words at a boss's feet, kept there (Dec 8, 2026)

Eric raised it more than once: a boss's words beside the board stood at his feet (Dec 7, Smudgy on floor 13). The placement itself was right
each time it was looked at: stills were taken after the boss had settled, and a line placed then stands over his head. The bug was in
keeping a line: a line keeps its place for its life (Nov 15), and the check that lets it stay asked how far over his head it was but never
whether it was over his head at all. A line said during his entrance, when his drawing still stood low, was placed there and kept once he
stood up. No test said a line before the figure was settled. **The fix:** a kept line above him must be above his head; the e2e check says
its line during the entrance and measures it after. docs/decisions/2026-12-08-tower-side-panel.md.

## Words placed against a frame of his entrance (Dec 8, 2026)

The day after the fix above, its new check flaked on desktop: Smudgy's line 49.7 px over his head where 42 was the limit. A frame-by-frame probe
showed the same cause one step further on. His entrance drops him in from the air, its frames up to 35 px over where he rests, and the 100 ms
placement check measured whichever frame it landed on. At rest the place still "fit": a kept line may sit up to 54 px over his head, so a
crouch doesn't shake it. Both fixes treated a frame of his entrance as a pose he keeps. **The fix:** a place taken while he enters is placed
again once he stands. docs/decisions/2026-12-08-entrance-placed-again.md.

## A fix checked against the window, not the screenshot (Dec 8, 2026)

Eric asked twice (Dec 7, Dec 8) for the God King not to be cut off on the right. #1329 found a real cause (he was sized before the dock laid
out) and its check passed: his drawing inside the window. Eric's still showed the cut 47 px inside his window, with empty page past it,
so the window's edge was never what cut him: `.gm-main`, the centered game frame, clipped him at its own edge. Nobody laid the fix's still
beside Eric's, which would have shown his cut wasn't at the window's edge. The gold ring round him (Dec 7, "this border around the king")
was in the same brief and never looked for. **The fix:** the clip moved to the window's edges, the sizes measure every clipping box, and
the check measures his drawn pixels against each. docs/decisions/2026-12-08-tower-side-r2.md.

## A figure smoothed up by a rule written in CSS pixels (Dec 9, 2026)

Eric loaded into the tower's lobby on his PC (a 2000 px window) and saw his pawn and its Grasshopper blurred, after saying the pawn should
always be sharp. The rooms chose smoothing per figure with "drawn under 1.5 times its picture, smooth", a rule meant for drawing a picture
smaller, written in CSS pixels. At his window the ride's frame was drawn 1.32 times its size, so it was enlarged with bilinear filtering;
on a phone (2 device pixels a CSS pixel) the Close view enlarged it 2.6 times and smoothed it too. The street's 3D engine filtered figures
the same way when enlarged. No test read a figure's pixels at a computer's size, and the rule lived in a dozen copies. **The fix:** one
rule (`town/sharp.ts`): smoothed only when drawn smaller than its pixels on the screen's own; a check reads the pawn's outline in the tower
at 2000 px and on a phone. docs/decisions/2026-12-09-figures-sharp.md.

## Work a card waited for, left running where the card was skipped (Dec 9, 2026)

Opening Town into a saved building skips the street's load and its card (Nov 27). But `startTown` still dressed every bot and the
preview's crowd as it started, and each of the crowd's 12 riders makes its ~80 frames one an animation frame. On the street the loading
card waits for those riders, so nobody saw the cost; straight into the tower nothing waited, and it ran behind the room for ~10 s at 5 fps
on Eric's PC, all of it outside the code the report measures. Headless runs had no crowd (it's the preview's), so they ran at 60 fps.
**The fix:** whatever the street's card waits for waits for the street (`dressLater`); a busy-town check (`?crowdRides=`) opens straight in
and counts ride frames made after the card. docs/decisions/2026-12-09-figures-sharp.md.

## The God King's menu icons drawn huge on a phone (Dec 9, 2026)

Eric opened the God King's menu on a tower floor with three items: each item's icon was as wide as the menu, each label sat on its note,
and Play move and Strike were off the top of the screen. The menu sized its icons with `.gk-item-icon` (15 px, `dice.css`, the match's
chunk); the icon's own sheet gave every `.tws-icon` 100% (the shop's slots), in a chunk the town and the match share. Same weight, so the
sheet loaded last won. Home loads the match's chunk a moment after it shows, putting `dice.css` first and the shared sheet after it; every
test went straight to the town, which loads the shared sheet first. **The fix:** the icon's own look in `:where()`, so any place's class
wins; the items test now comes in from home and measures the icons. docs/decisions/2026-12-09-tower-menu-icons.md.

## A rolled boss move that showed nothing (Dec 9, 2026)

Eric rolled the Dice Block on a floor of Babur and Chub & Chirp; it came up Moonbeam, "no animation nothing happened". The power had
run: the server used the roll and the bosses never moved the held pawn. But the Dice Block (Dec 6) cast its moves with stand-ins: after
the reel a hold drew nothing and its piece got a faint ring; an edit's board just changed. And on a floor of several even the ring's
layer-mates never drew: the screens draw `PowerBoard` once a boss from each boss's part of the view, and the parts carry no tower items,
so the hovering cube and a Roadblock's barrier had never shown there either. Every test rolled on floor 1, a lone boss. **The fix:** each
move cast with its own boss's effects (DiceCast.tsx), the items' layer drawn once from the view's top level (`ItemBoard`), and the Dice
Block test's Freeze moved to a floor of two. docs/decisions/2026-12-09-dice-cast-on-board.md.

## Three Dice Blocks on one turn (Dec 10, 2026)

On his preview Eric rolled the refilling test switch's Dice Block three times on one turn, and "it definitely bugged the shit out of the
game". Reproduced (a bishop, Moonbeam, then Tusks): "Something went wrong". The Dice Block's step kept its ask by the board, your moves
made and the roll's place in the floor's list. Moonbeam is a hold, which moves nothing, so the third roll found the same key and Tusks
landed as Moonbeam's hold; the screen then drew Tusks' two pawns back on the held knight's square on the back rank, a position chess.js
refuses. Every test rolled once a place, as the game allows, so the key never met a second roll. **The fix:** the key names the roll, and
the switch refills once a turn. docs/decisions/2026-12-10-dice-one-held.md.

## Words placed against one frame of his breath (Dec 11, 2026)

The Dec 8 fix placed a line again as the boss lands from his entrance, on whichever idle frame the 100 ms check met. Moo's idle bobs 2 px
(6.4 at his size on a computer); placed on its low frame, the line kept that place at its high one, the bubble's bottom 8.1 px over his
head and its tail (10.5 px long) in his ears, because `stillFits` kept only the box 8 px off his head, never the tail. Main's run caught it
once in about 16 (`e2e/boss-side.spec.ts`, 8.09 against 10). **The fix:** a kept line is placed again once his head comes nearer its edge
than its tail's tip (`TAIL_TIP`), so it settles at his breath's highest frame. docs/decisions/2026-12-11-main-red-flakes.md.

## A replayed ply never drawn (Dec 11, 2026)

Main's run caught the Random opening's replay with its fifth ply never on screen (`e2e/opening-animations.spec.ts`, desktop, Animations
off; it passed on the retry). `useReplay` stepped through the dealt plies on timers 90 ms or more apart, and a match starting keeps the
page busy: frames came 90 to 163 ms apart in a quiet local run. A step whose frame never came was replaced before it was drawn, on the
player's screen as well as the test's. Holding frames back in the test (150 ms in every 250) reproduced it in 5 of 6 runs. **The fix:**
each step's wait starts in the frame that draws the step before (`afterDrawn`). docs/decisions/2026-12-11-opening-ply-drawn.md.

## Art painted at import past the lazy-art test (Dec 11, 2026)

Nov 10's rule was "his art is made on first use", and its test counted only `lazyAnim` builds. About 50 files still painted parts, masks
and frame lists as they loaded (a `(() => { ...paint... })()` part, a `for` loop filling a parts record, a pose's point read by painting),
and nothing failed: the match's code took 0.85-1.1 s to evaluate on a phone at 4x CPU, most of it art no battle used. #1362 hid the cost
in separate tasks. **The fix:** the test counts the code each art module runs as it loads (`test/lazy-art-paint.test.ts`), so any eager
paint fails, whatever its form. docs/decisions/2026-12-11-eager-art.md.

## The town shop's table blurred by the shoppers before it (Dec 13, 2026)

Eric saw the six boards on the town shop's table fuzzy unless he zoomed in. Dec 12's scene drew its shoppers and items with `smoothDown`
and left smoothing on. The engine's pen keeps that state like a 2D canvas, so the table, plinths and low tables drawn after them were
smoothed too. Only views where a shopper was drawn below its own pixels did it (pixel ratio 1, the room seen whole), so the room's stills
at pixel ratio 2 or zoomed in looked fine. **The fix:** the room's loop sets nearest for each piece and after each figure.
docs/decisions/2026-12-13-room-pieces-nearest.md.

## A black shadow the tower still drew (Dec 13, 2026)

Eric, Dec 13: the Stranger walking out of the Battle Tower's elevator "still has like a black shadow ... force drawn under his sprite",
under the room's own soft one, though it "seems to be gone in other spots". Dec 4 had left every boss's ground-shadow layer out with
`standing()`, a wrapper that only the match's two drawing components called, for characters a registry in kits.ts named as that module
loaded. The tower floor drew him through `spriteCanvas`, the town and its rooms every boss through `renderFrame` and the bake: none called
the wrapper, and the town's bake never loads kits.ts at all. Tests checked `standing()`'s output, not what each place drew. **The fix:** the
rule moved into `frameKeys`, which every drawing of a frame goes through, for every character marked `boss` in its data (spread copies
carry it); the wrapper and the registry are gone, and a test walks every character under characters/ that lays a ground shadow.
docs/decisions/2026-12-13-no-boss-black-shadow.md.

## A beat skipped by a stalled page, and a bounce on empty squares (Dec 13, 2026)

Two of main's runs on Dec 13 counted a test that passed only on its retry. `e2e/bigboy.spec.ts:220` saw the Big Bounce but no piece go up.
When the engines pick no candidate (about 1 opening bounce in 6: the quick look and the proper look disagree), nothing moves and all three
spots are free spots, drawn at random from the crowd's ranks 1 to 3. After 1. Nf3 one seed in 250 put all three over empty squares (seed 54:
a3, d3, g3), so he bounced on nothing. Free spots now land over the crowd's pieces (`docs/decisions/2026-12-13-bounce-spots.md`).

`e2e/pig.spec.ts:263` saw Wrangler's wind-up but not the yank or DRAW!. The failed attempt and its passing retry played the same moves and
the same three-pair line-up, so the rules weren't it. The showdown screen should last 8.25 s; the retry's turn matched (2 s thinking and the
screen), but the failed one ran 1 to 2 s over. That fits a page that drew no frame for about 5 s from the wind-up: the moment keeps to the
clock, so the beats in between were never drawn, and the timer that ends the screen ran late. It didn't reproduce locally (10 runs green,
none under a 6x slowed CPU or four busy loops beside the browser), so the specs now time the frames and excuse a missed beat only when a
stretch with no frame covers its whole window (`docs/decisions/2026-12-13-scene-stalls.md`).

## Eric's pawn blurred on the plaza, zoomed out (Dec 17, 2026)

On Dec 17 Eric asked why his pawn was blurry again. On the plaza his pawn, its parrot and its shopping cart were soft while the plinths and
tiles were crisp. This was the third blurred figure in nine days, so the first suspect was another drawer leaving smoothing on, as the shop's
shoppers had on Dec 13. The pixels said otherwise: the shop's figures read nearest at every pixel ratio. On the street, the figure was being
filtered by the GPU itself. The town's figures are drawn smoothed when they're smaller than their own pixels, and the GPU decides that on its
own at exactly 1x. Eric's 2000 px window draws his ride's frame 1.33x at the normal zoom but 0.94x to 1.01x zoomed out, depending on the
window's height. Filtering a picture at nearly its own size blurs it by about a pixel. The Dec 9 test that guarded the rule skipped every
scale under 1.05, which was exactly where it failed. **The fix:** figures are drawn nearest down to half their pixels, through one constant
that the rooms and the street's shader both read (`town/sharp.ts` `SHARP_DOWN`), and the street has a check at 0.94x.
Eric's second still was the town shop, where his pawn on its shopping cart was soft beside the crisp shoppers. That was a second cause,
baked in where the ride's frames are made: the pawn's picture was placed on its seat at a fraction of a pixel with smoothing on, so every
frame held it blurred by half a pixel before the screen enlarged it. An upright pawn now lands on whole pixels and is copied as it is.
docs/decisions/2026-12-17-figures-sharp-down-to-half.md.

## Three flakes on Dec 17: two loads on first use, and a freeze the rules couldn't give (Dec 17, 2026)

PR runs on Dec 17 passed three tests only on their retry. **The town's item loop** (`e2e/town-looks.spec.ts`, the Gift-Wrap Tube): the
loading card's warm-up frame put on the GPU only the loop frame showing then; each other frame went up between frames the first time the
clock picked it, drawing the still alone that once. Locally every run had four to eight such frames; on a runner drawing a frame every
300 to 700 ms nearly every frame was one ("frames drawn standing (5, 0, -1)"). Now a dressed pawn's whole loop is queued with its first
frame (`warmLoop`). **The search over the town** (`e2e/town-ranked.spec.ts`): its stage lives in the match's chunk, loaded only on
Ranked's tap, so a busy runner showed an empty dialog for 5 s; the table's card now loads it, as home's play buttons do. Both failed on
main under four busy loops (3 and 2 of 10), never at normal speed. **The Freeze** (`e2e/boss-powers.spec.ts`): the engines played
5… Bxf2+ 6. Kxf2 Ng4+, turn 7 began with only king moves, and the freeze rightly waited (never the king); the test now steers the crowd's
sixth move so the freeze has a piece to take (`freezeCanCome`).

## Three checks that read the wrong moment (Dec 18, 2026)

Three tests flaked on PR #1471's and #1477's runs in code those PRs didn't touch. None was the game's fault; each check compared or timed
the wrong moment.

`e2e/town-street-render.spec.ts:906`, the sharp pawn on the street at 0.94x, compared the grey in a screenshot with the grey in the ride's
picture. The chirp's idle loop has 10 frames, and the bird's front hides a different part of the pawn in each, so the frames' own greys
differ: 1.01, 1.08 and 1.14. The picture was read about 2 s after the screenshot, from another frame. On CI the screenshot caught a 1.14
frame (drawn 1.09) and the picture a 1.01 frame. Read from one held frame (`townHeld`), the drawn grey was 0.94 to 0.955 times its own in
all 48 samples across all 10 frames, which is nearest at 0.94x. The pawn was sharp every time. This is the Nov 25 lesson again (read the
state and what was drawn together), in a new test that didn't use the helper built for it. The fix is on `claude/flake-sharp-held`, waiting
for Eric's OK because the test guards his sharp-pawn rule.

`e2e/shop.spec.ts:2011` tapped Buy and gave the bought line the usual 5 s. The tap landed (both buttons grayed), but CI's server took longer
than that to answer, where it answers in about 40 ms locally. The test now waits for the buy's answer and then gives the pop-up its 5 s
(`docs/decisions/2026-12-18-shop-buy-answer-wait.md`).

`e2e/town-controls.spec.ts:251` (phone, PR #1477's run) waited 10 s for a run's first square and failed with the pawn already 30 squares
on. The phone page drew nothing for about 10 s as the run began. Playwright's timer counted that time, and the error's read of your square
waited for the page, so it saw where a single frame afterward had put the pawn. The run checks now count drawn time
(`docs/decisions/2026-12-18-run-wait-drawn-time.md`), as the powers' beats have since Dec 13.

`e2e/profile.spec.ts:221` (main, Dec 18) couldn't tap a bot's name in a crowd match's Leaderboard sheet: the board took the tap. #1490 had
put a `clip-path` on the crowd's mini tower to round its foot, and the sheet opens inside the mini tower, so the clip cut the fixed sheet
down to the tower's own box (`docs/decisions/2026-12-18-crowd-leaderboard-clip.md`).

## The Freeze that waited for a re-pick (Dec 18, 2026)

`e2e/boss-powers.spec.ts`, the gingerbread man's Freeze, failed twice on desktop on Dec 18 (#1509, #1525), in code neither PR touched:
FREEZE! never showed in 30 s. The traces were of the passing retries; the failing attempts' page snapshots told the story. Each ended on
"Your move." with the crowd's 6th move barred ("✕ Qe2", "✕ d4"), the God King fallen and the clock running: his Last Stand had taken the
move back, and the test, which only waited for the phase to leave "play", never played the re-pick.

Dec 17's fix for the same test (`freezeCanCome`) steers the 6th move to one after which no reply leaves the crowd only its king to move.
In those two positions it kept 3 of 31 moves (Qe2 Qf3 Nh3) and 7 of 32 (d4 Be3 Qd2 …), so the move was often a real blunder, which is what
the Last Stand is for. Every other solo test in the spec already ran with `?laststand=0`; this one now does too
(`docs/decisions/2026-12-18-freeze-test-laststand-off.md`). The same trap caught boss-speech, maia and grex before: a test that picks a
move for what it sets up, rather than for its strength, plays into the Last Stand.

## The final's vote card grew as the bots picked (Dec 18, 2026)

`e2e/squads-play.spec.ts:172` passed only on its retry in main's run on d45ec7ab and flaked on #1505 the same day: `copies: false` at
768 × 1024. A teammate's row is 17 px while they think and 30 px once their pick brings a Copy button, so the vote card grew 39 px as the
three bots picked. The Dec 17 fit was sized and checked with whatever picks were in when the first Copy showed, usually one. With all
three in, Lock in was 11 px below a 360 × 640 phone's foot and the last Copy 6 px below an upright tablet's; the check failed only when
the bots happened to pick fast. Locally it passed 20 of 20 until the test waited for all three picks, then failed every time. Each
teammate's row is now a Copy's height from the start, the final's board is sized for that card (also on an upright tablet, where no
Classic rule had sized it), and the spec checks that Lock in holds its place as picks arrive (`docs/decisions/2026-12-18-squads-final-card-holds.md`).

## The main menu flashed between the token maze and a minion's fight (Dec 19, 2026)

Eric, on his iPhone: "it glitched and showed the main menu for a sec, I've said before we need to never have random shit flashing between
screens". The maze's Fight handler in App.tsx set `dungeonTokens` false and then called `startSolo`, which is async (forfeit check, the
engines, solo's code). Until the battle was set, App had no match and no maze, so it drew home. No test looked at the screen between
the two: the e2e only waited for the battle to show. The maze now stays until the battle is set, all of it under the bosses' default
wipe, and the way back opens the maze under black until it has drawn. `e2e/dungeon-tokens.spec.ts` samples every frame both ways and
fails on any frame that shows home or nothing. Run against the old order, it fails on home frames
(`docs/decisions/2026-12-19-maze-playtest-1.md`).

## The token maze's camera stopped following you after a minion's fight (Dec 19, 2026)

Eric: "It started after I played the minion. So it looks like after playing the minion, it broke the camera", and Start over didn't fix
it. The maze's scene held the camera's focus as an object, made once with the screen, and the frame loop eased a ref, `cam.current`, that
pointed at the same object. As a fight's result came back (the maze is mounted again on the way back), `settle` set `cam.current` to a new
object: the loop eased that one while the scene went on drawing the old one, frozen where the fight began. Start over set yet another
new object, so the camera stayed frozen there too. The tests read `cam.current` through the hook, which looked right. The camera now has
no ref of its own: the scene's focus is written from your pawn every frame. `e2e/dungeon-tokens.spec.ts` measures where your pawn is
*drawn* before the fight, back from it, after a step and after Start over. Against main it fails 118 px off on the way back
(`docs/decisions/2026-12-19-maze-camera.md`).

## The versus moment ran out behind the loading screen (Dec 21, 2026)

`e2e/ranked-1v1.spec.ts`'s stage test passed only on its retry in #1587's full run (phone): Bo's page never had a stage in 20 s. Opening
`/1v1` (or tapping 1 v 1 on home, or Ranked at a town table) sent the search's first ask at once, while the match's chunk, where the stage
lives, was still loading. Ann was already waiting, so the match was made in one round trip. The server starts the versus moment (2.5 s by
its clock) as both connect, and it ran behind the plain loading screen. Recorded from Bo's first frame, the stage first appeared with both
names already on it, every time, even unthrottled. With the CPU slowed 8×, only 1 to 1.7 s of the moment was left; on a busy runner none
was, and the game opened on the vote. The test had passed because it read Bo's page in whatever was left of the moment. The search now
starts once the chunk is in (App.tsx `searchOnceDrawn`). The spec records Bo's page from its first frame: his search stage comes before
Ann arrives, and her name holds on his stage for most of the moment (`docs/decisions/2026-12-21-duel-search-after-stage.md`).

## The friends page stayed on "Loading…" (Dec 21, 2026)

`e2e/friends.spec.ts`'s friend bots test failed once on main 910c4be8 (desktop) and passed on its retry. The page's snapshot had "Loading…"
where the list goes, with Daily Quests lit, so the account had loaded and only `/api/friends` hadn't. The app asked for the list once per
account: a request dropped on the way left the page on "Loading…" until something new arrived for the player. The profile had learned this
on Nov 20; the friends list, with a fetch of its own, had not. It now asks twice, then says why with Try again. The trace kept was only the
retry's, so what dropped the request isn't known. The new test drops it on purpose and fails on the old build
(`docs/decisions/2026-12-21-friends-list-asks-again.md`).

## Turning chat on in the town missed the lines already said (Dec 22, 2026)

`e2e/town-chat.spec.ts`'s "chat off" test failed once on #1612's run (phone) and passed on its retry. Turning chat on reopens the town's
feed, which asks from line 0. When a live poll sent before the tap was still out, its answer ("nothing after line 3") went into the
reopened feed and moved its count to 3, so the next poll asked only for what came after. A player would have missed up to the last
5 minutes of chat. The failed page's snapshot showed it: its log had none of the server's "has entered the town." lines either, which any
ask from 0 brings back. The live line now answers only riders still on it. The test holds a poll out across the tap, and fails on the old
build every time (`docs/decisions/2026-12-22-live-answer-to-a-rider-gone.md`).

## A count with no cap was never written on the real database (Dec 22, 2026)

The deep re-check's count for the crowd's one look was written with a cap of `Infinity`. D1 stores that as NULL without an error, and
`count <= NULL` is never true, so nothing would have been written. All 26 tests passed: their SQLite takes `Infinity` as a number. A review
that ran the statement on wrangler's local D1 found it before the merge. The tests' database (`packages/server/test/memory-db.ts`) now
throws on a value D1 wouldn't keep.

### The Snowman's clock ran out, then 20 seconds of nothing (Dec 22, 2026)

Eric's clock against the Abominable Snowman reached 0:00 and his blizzard came 20 seconds later. A turn that ran out was still sent to be
scored, with no move in it, and the end waited for an answer the engine server had lost (asked for again after 20 s). The test for "run
out on your turn: never seconds later" passed, because its stand-in engine server answers at once. The new tests keep it silent.

### Birdie's test read a figure that wasn't on the page (Dec 22, 2026)

#1639 stopped mounting the boss's hidden second figure (a phone's bar has one, a computer's board side the other) so it wouldn't animate
unseen. `birdie.spec.ts` read the bar's figure on a computer too, where it had been in the page but hidden. The PR's own run left that spec
out (`e2e/areas.json` didn't list it for the figure's file), so it turned red on main. The test now reads the figure that shows, and a
change to the figure runs every spec that reads it.

### The Snowman's two Avalanches were six (Dec 22, 2026)

The Abominable Snowman's rules said at most two Avalanches a battle (`ultimateMax`). Nothing in the shared code read that number as a turn
began: each boss was expected to stop himself, and he didn't, so he cast six in 120 turns. Dash did stop casting after his second Time
Scramble, but his meter filled again and stayed full with nothing coming. The Snowman's test only checked that the number was there. A
layout helper saw it while checking the rage bars. Now `prepareTurn` keeps every boss's meter spent after his last ultimate, and a test
plays 150 turns for every boss with such a limit.

## Eric's pawn ragged a fourth time (Dec 22, 2026)

"Does this look sharp to you? ... It keeps getting fixed and it keeps reverting." In his still every outline of his pawn in the shopping cart
was ragged. Nothing had reverted. The pawn, its items and its ride are vector drawings, but the town made one picture of them, 160 px a pawn,
and stretched it 0.5 to 2.1 times. Dec 9 chose nearest over smoothing when it's drawn bigger, Dec 17 when it's drawn a little smaller.
Smoothed up it blurs; nearest, some rows of an outline double and others vanish: his still was 1.25 times, one press of Zoom out. The Dec 17
guard measured the grey of the outline against the stretched picture itself, so a ragged pawn passed.

Eric's own idea fixed it: make the picture once as big as the closest view needs, and only ever shrink it. The shrink has to average every
pixel under each one on the screen; copied nearest, it dropped rows again. The new guard draws the same frame from its shapes and compares.
Its first version passed on the street without reading a pixel (it compared with `undefined`, and `NaN > 16` is false); the numbers of the
lobby, which failed, gave it away (`docs/decisions/2026-12-22-pawn-at-its-own-size.md`).

## A layer that woke by a clock that had stopped (Dec 22, 2026)

`e2e/tiger.spec.ts:228` missed Babur's balloon flight once on a phone. `TigerLayer` set a timer for the flight's start and drew itself again
then, but by the `now` its parent had given it, which was from before the start, so it drew nothing. The flight showed only when the
your-turn screen drew next (every 200 ms). On a healthy page it came about 180 ms late, the board empty after the pump let go. With the
screen's own timer held back and frames still drawn, it never came. The test had passed because it counted looks and not when they began.
The layer now reads its own clock, and a unit test draws it once and lets only its own timers run.

## The town held by its own canvas (Dec 22, 2026)

The tower's memory test read 41.5 MB, then 53, against a limit of 40, and nobody had seen it: CI leaves the `@perf` specs out, so it had
been over, on and off, since about Dec 9. Heap snapshots showed over 2,700 of the closed town's pictures alive in the battle. An old render's vnode kept the
town's canvas element (the first `<App />` in ErrorBoundary's children; behind it, TownPage's), and the canvas had its own `getContext`,
put on for the tests' pixel reads, whose closure held the whole town. Fixing the first vnode changed nothing, as the second still held
the canvas. Taking the function off as the town closes cut every path at once. The test measures memory, not frame
rate, so it runs in CI now. docs/decisions/2026-12-22-battle-memory.md.

## The friends list that came while nobody was listening (Dec 23, 2026)

`e2e/friends.spec.ts`'s friend bots test failed on #1687's run (desktop) with "Loading…" up for 5 s, and passed on its retry. The runner was
not slow: the whole failed try took 6.0 s, so everything before the wait took about a second, and on the retry `/api/friends` answered in
22 ms. `useFriends` began listening in a `useEffect`, which runs after the paint. A list that came between the page's draw and that
effect was in the app and never drawn, until the next refresh a minute later (with no friends, not even then). The failed try kept no
record of its requests, so this is the cause that fits, not one seen in that run. The Dec 21 failure had the same picture and may have been
this too. Nov 14 had fixed the same gap in `useServerStatus` and `useAccount` and left the other hooks. The new test gives the answer in that gap
every time and fails on the old build on both projects (`docs/decisions/2026-12-23-friends-list-heard-at-once.md`).

## A won board that was scored again on every reload (Dec 23, 2026)

`e2e/two-boards.spec.ts:431` failed on both tries on a slow runner (run 51205239600): after one board was won and the page loaded again, that
board had one move where it had two. A battle stops being kept once it has a result, so what stayed kept for the won board was your winning
move still waiting for its score. Every reload loaded the boss again and scored that move again. The test allowed 5 seconds for it, and with
four browsers at once it failed 6 times in 8. Now the board is kept as it ended. The first version of the fix passed 28 repeats with the
won board upside down, since that screen turns the board to whoever is to move; only the stills showed it. The test now compares the board too.

## Name tags dimmed between two sizes (Dec 23, 2026)

`e2e/town-tags.spec.ts:86` found almost no white in a sidekick's blue tag (0.5% where it wants 3%). On a 1x screen the tag's picture was made at
a whole size but drawn at the exact one, so a tag of 8.5 px was a 9 px picture shrunk, and its thin letters blurred into the blue. The
sidekick usually stops right beside you, at 11 px, where the two agree. Drawn at the size it was made at, the same tag has 3.8%.

## A canceled search that ended the next one's game (Dec 23, 2026)

Cancel and PLAY again within a second, and the 1 v 1 just found was called off as "You left before the first moves". The first search's ask was
still out. The queue keeps one ticket for each account, so both searches got the same one, and the first search's late cancel canceled it. Each
half had its own test (a late ticket is canceled; an account is in line once), and none played the two together. The first tries to repeat it
in the browser looked fine, because the late cancel lacked the test's queue name and went to another queue. It showed at once in the queue players use.

## A new default that moved nearly every boss spec (Dec 23, 2026)

#1694 made Very easy the first difficulty. Its own tests were updated, but no one asked which other specs start a battle without picking a
difficulty: nearly all of them do, so every boss in them began to play loosely. Alfil's Tusks and Slam tests and Wrangler's smoke test each
failed now and then, in three of four runs, and each looked like its own flake. The specs now start at Medium in one place.

## The Storm threw your king, and the screen went with it (Dec 23, 2026)

A browser test failed once with "parameter 1 is not of type 'Element'", which reads like a test looking a moment too soon. Its saved page
showed "Something went wrong": the match's whole screen had crashed. The Stranger's Storm throws the middle's pieces off the drawn board, and
with a king among them (yours, or his own on d7 or e7) the eval bar asked the chess rules about a board without a king. Eric had met the same crash on Nov 28, and that fix
taught one reader of the drawn board to cope while the others stayed as they were. Seventy replays under load showed nothing, because it depends on where
the king stands and not on speed. Walking the king into the middle showed it at once. The sweep that plays every boss's moments had drawn that very
board all along and never asked whether the eval bar could read it. docs/decisions/2026-12-23-eval-bar-real-position.md.

## The dark's move, played a turn late (Dec 23, 2026)

In a Hollow battle on your own, the 3rd bulb out makes the dark play your move behind a flash of 1.7 seconds. The board was locked for the
flash, but the God King's button wasn't. Calling him played your turn, and the dark's waiting move then landed on the next one. When that
move was illegal the battle stopped, and as it had been kept on the device, each reload stopped there too. Thousands of random matches found
it only once they pressed everything at any moment and reloaded in between; no test had asked what else still works while a move is taken for you.

## The turn two devices passed back and forth (Dec 23, 2026)

A raid stopped for good on the boss's turn when both devices took longer than 15 seconds to answer. Each was asked in turn, and each answer
arrived just after the other had been asked, so none was ever used. The same loop had been fixed twice before, for the Hidden Boss and for
scoring, each time only where it was seen. A test for the Sleigh Ride even expected it. Two thousand random matches with people lagging
and dropping found it, along with a second bug in one match of eleven: after the God King's strike, a reload brought back the strike and no board.

## The woodpecker that left after his first peck (Dec 24, 2026)

Timber's woodpecker pecks as each scrap lands. The peck gave his picture a new key, which makes a new, empty canvas, and he was drawn only on
the first one, so he was gone from the first scrap on. The spec checked that his canvas was visible before any scrap, and an empty canvas is
visible too. The browser hunt found it by comparing the screen before a reload with the one after.

## The logo that waited for an account (Dec 24, 2026)

A 1 v 1 left open is gone back into from the front page, once the account has loaded. Nothing said what happens if it never does: with no
connection, or our server silent, the app stayed on its logo, with no way home and no games against bots. It went live. Its
tests held the match's messages back, and never the account's. The way home on the waiting page hid it too: that page is kept for 2 minutes only.

## The beam that stood without its card (Dec 27, 2026)

Eric opened a tutorial's free crate on his iPhone and saw a gold beam cut off flat in the dark, with no crate. The beam's foot belongs behind
the crate's card. The beam moved by `transform`, which goes on while the page is busy, but the card was un-hidden by an animation of
`visibility`, which only the page can run, and 100 ms later. Holding the page for 0.9 s at that moment gave his picture exactly, and even at full speed
the beam was alone for about five frames. The tests waited for the card to be visible, which it always was in the end.

## The clock that took back its jump (Dec 30, 2026)

A test moved its page's clock 31 seconds on, and now and then the page behaved as if it hadn't. Playwright's fake clock runs a page's timers one
at a time, and when a run ends it sets the clock to the time that run was for, even if the test has jumped it since. The jump had already
fired its timers, so the page showed the later state while its clock said the earlier one. Three tests had met this since Dec 4, and each
was given its own way around it. The fourth got the clock fixed instead: in every spec, it never goes back.
docs/decisions/2026-12-30-four-retried-tests.md.

## The pattern two bytes too long (Dec 31, 2026)

Fair play found its own log lines with `LIKE '<the line's first words> %'`. The pattern was 52 bytes, and D1 refuses one over 50. SQLite itself takes
50,000, so more than 10,000 tests passed. On D1 the first report would have been written, and then every read of that player's log would have failed, their
match results with it. An independent reviewer ran the code on wrangler's local D1 and found it before it merged. The tests' database now refuses such
a pattern, and the line is found by its first characters instead.

## The board that kept a half-way size (Jan 2, 2027)

On Jan 2, main's full run failed twice on the small-window raid check. Both tries had met Timber, who had just been opened to everyone, and the words in his
bar lay on top of each other. It looked like Timber's bar. It was the board: from 1023 to 1024 px wide the side menu comes in, for a moment with
its labels, and the board measured its place on the `resize` event in that moment, at 256 px. Its place then ended at 440 px, the width it had before, so the
`ResizeObserver` had no change to report, and the board and everything sized by it stayed at 256. Other bosses' boards end at a different width there, so the
observer had corrected them. Recording every box through the failing test's own steps showed it; changing Timber's styles would have hidden it.

## The figures that shrank as the battle opened (Jan 2, 2027)

The same night, one more retry on main: your pawn and the champion were 204 px wide, then 186. The side menu's labels again. The boss's side measures its room in a layout effect, and
the menu round the whole screen takes its labels in its own, which runs after every child's, so the board moved 76 px after it was measured. On December 8 a tower floor had opened with
the God King too big, and the sizes were made to measure again a frame later: right in the end, and wrong for the first frame. Nobody had looked at that frame until two
pictures of the same page were compared.
