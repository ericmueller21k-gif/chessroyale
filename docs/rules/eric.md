# Eric's standing rules

Rules Eric has set that stay true until he says otherwise. Each says what holds, where it came from, and the test that
guards it. **A change that breaks one of these, or edits a test that guards one, needs Eric's OK first** (CLAUDE.md, "How
Eric likes to work"). When Eric sets a new standing rule, add it here in the same PR that builds it, with its guard test.

Briefs list the rules of the area they touch under "Rules you must keep". Every PR lists the test checks it changed or
removed (old → new) and says whether any of them guards a rule here.

## Every screen

- **Nothing hidden, nothing shifts (the default for every change from now on).** Containers keep their size and their place.
  A button, an option or a panel isn't hidden until another tap makes it appear: it shows greyed (muted and not tappable)
  until it applies. Tapping a mode, a tab, an ⓘ or an info bar doesn't move the things around it. It's the default, not a
  sweep: screens already built a little differently aren't changed for it, but every new change is checked against it.
  Where a case seems to call for the opposite, ask Eric; he names the exceptions.
  - Named exception (Eric, Nov 21): the Battle Tower's split bar on a floor of several bosses is an accordion. The boss to move's
    card is wide and the others fold to a slice; the slices slide on each turn, and a tap opens one ("that way we can show
    everything we need"). The bar itself and everything around it keep their size and place.
    [2026-11-21-tower-accordion-bar.md](../decisions/2026-11-21-tower-accordion-bar.md).
  - Named exception (Eric, Nov 24; widened Dec 2): the Crates tab's "Show unowned" box. Unticked, More crates hides every crate you
    don't hold ("it shouldn't be showing all these grayed out crates"). Guard: `e2e/shop.spec.ts` ("Show unowned (Dec 2)").
    [2026-12-02-crates-show-unowned-all.md](../decisions/2026-12-02-crates-show-unowned-all.md). (The line pointing to the box went on
    Dec 6, with Eric's pick of the Crates tab mockup that drops it: [2026-12-06-crates-tab-build.md](../decisions/2026-12-06-crates-tab-build.md).)
    Eric OKed that line's removal and the guard test's edit on Dec 6 ("we don't need the extra line"); in the same follow-up the box moved
    into Ready to open's row at the right, and More crates lost its heading. The guard checks the box's place there too.
    - Eric, Dec 17: the Claus Crate, Santa's prize, is never listed while you don't hold it, with the box ticked or not ("it won't show
      up in like your unowned crates. It just shows up if you beat him"). Guard: `e2e/shop.spec.ts` ("the Claus Crate (Dec 17)").
      [2026-12-17-claus-crate.md](../decisions/2026-12-17-claus-crate.md).
  - Named exception (Eric, Nov 26): the quests on an end page. The card takes exactly the rows the game moved, so Play again and Home may
    move down once as they come, before anything counts ("we don't need any gaps … if there's 3 quests that you checked off, then there's 3
    quests, and then it starts after that"). Guard: `e2e/xp.spec.ts` ("one row, no empty one").
    [2026-11-26-quests-no-empty-rows.md](../decisions/2026-11-26-quests-no-empty-rows.md).
  - Eric, Oct 18: "nothing should actually be forced moving around… those things need to be static."
  - Eric, Oct 25: "if we start making it where you have to press other things to make other options appear, it's just going
    to get sloppy over time… containers should never be getting shifted and… buttons hidden behind pressing other things."
    Then: "this is not like a hard set thing per se, but this is like the default… we're not trying to go back and make
    changes… moving forward, the default should always be to check that when we make changes, this mistake isn't happening
    again. But there may be some use cases…"
  - Decisions: [2026-10-18-home-steady-layout.md](../decisions/2026-10-18-home-steady-layout.md),
    [2026-10-25-home-panel-back.md](../decisions/2026-10-25-home-panel-back.md).
- **Pop-up notices sit on top of the screen and never push anything** (Eric, Nov 16: "Look at how it pushed everything down.
  We should make these style pop-ups always just sit on top of everything else ... They shouldn't ever push anything around on
  the screen"). A note or a closed-party message floats over the screen under the page header (`.fd-notice`, fixed), and what's
  under it keeps its box, showing or dismissed.
  - Guard: `e2e/lobby-close.spec.ts`, "a pop-up note floats over the screen and pushes nothing: home (PLAY) and Boss Battle (a
    closed party: its first tile, its first way to play)", phone and computer: the boxes are equal to 1 px with the note showing and
    after its X, and the note is on top (the element at its middle is inside it).
  - Decision: [2026-11-16-notices-on-top.md](../decisions/2026-11-16-notices-on-top.md).
- **Every screen of the game keeps its frame on a computer (Eric, Dec 22).** The side menu on the left and the right column stay in their
  places and the screen fills the middle; none takes over the whole window. The Holiday Dungeon sits in Chess Town's own frame.
  - Guard: `e2e/dungeon-tokens.spec.ts`, "the dungeon keeps the game's frame on a computer…", the computer: the columns in the same places
    as in the town in every frame of the change, and the maze's box between them.
  - Decision: [2026-12-22-dungeon-in-the-frame.md](../decisions/2026-12-22-dungeon-in-the-frame.md).
- **Every computer game screen: one top line, one bottom line, equal gaps (Eric, Nov 25).** Every column shares the board's top and
  bottom line: the left column (the 50 v 50's scoreboard, Squads' team clocks), the board (with its strips) and the right column start and
  end on the same two lines, and the right column's content (status, buttons, chat) fits inside that height: the chat shrinks to fit, never
  runs past the board. The gap between the left column and the board equals the gap between the board and the right column (with no left
  column, the side menu's edge to the board), each ±1 px.
  - Eric, Nov 25: "chat ... still too low, needs to be shrunk to match the left black box same height as I've said many times, it's below
    the board"; "the padding on the left and right of the chessboard aren't equal".
  - Guard: `e2e/desktop-board.spec.ts`, "Eric's column rule (Nov 25): every column on the board's top and bottom lines, the gaps either
    side of the board equal: …", at 1536 × 730 (125%) and 1920 × 960: the 50 v 50 (its opening vote, your pick and watching; the vote's
    board, scoreboard and chat where move 1's are), the 1 v 1, Squads (since Nov 26: its votes, a Pairs match and a Relay match; the
    standings' box on the left, the tiny boards down to the panel's foot on the right) and Boss alone and a raid (since Nov 26, your move and
    the boss's turn: the boss's bar is the board's top strip; on the left a raid's scoreboard, or Boss alone's boss column where he stands; on
    the right the Moves panel from the board's top, then the God King and your pawn standing on the squares' foot).
  - Decisions: [2026-11-26-crowd-frame.md](../decisions/2026-11-26-crowd-frame.md), [2026-11-26-squads-frame.md](../decisions/2026-11-26-squads-frame.md),
    [2026-11-26-boss-frame.md](../decisions/2026-11-26-boss-frame.md).
- **No platform named means both.** When Eric doesn't say "phone" or "computer", a change is for both. When unsure, ask.
  (Eric, Oct 25.)
- **Simple beats flashy** (Eric, Oct 14): the least code, the least lag on a phone, the fewest ways to break.
- **Every character sprite is whole on screen (Eric, Nov 4).** Every figure (a boss, the God King, your own figure or pawn), on a phone
  and a computer, is fully on screen wherever it stands, idles or ends a move. Over the board or a menu is fine ("better, even: it can
  look cool"); cut off by the page's edge never is. Only mid-motion (a jump, a dash across) may it pass off screen.
  - Guard: `e2e/boss-side.spec.ts`, "Eric's rule (Nov 4): <boss> and the God King whole on screen at rest and at the end of every beat,
    phone and computer", one per boss with a character (BOSS_KITS), at 390 × 844 and at 1280 × 800, 1440 × 900, 1920 × 1080 and
    2000 × 1250: every frame it rests in and the last frame of every animation, drawn where it stands, inside the window (and your pawn),
    and no sideways scroll (a figure's frame past the window's edge scrolls the page).
  - Decision: [2026-11-04-battle-desktop-fixes.md](../decisions/2026-11-04-battle-desktop-fixes.md).
  - **Bramble (Eric, Dec 28):** "don't want him getting cut off ever anywhere". The one exception to every boss being as tall as his bar (Nov 12): on a
    phone, in his own battles, he rises over it. Guards: `e2e/bramble-whole.spec.ts`, `packages/app/test/boss-bar-same.test.ts`. [Decision](../decisions/2026-12-28-bramble-circus.md).

- **Only the real sizes are built; every other window or screen is fitted to one of them (Eric, Nov 25, Dec 2, 13 and 29, a standing
  rule).** "We're only supposed to have ... maybe like 8 or so actual screens that we're building that ... get real checks. And other than
  that, if they're like, weird ratios, then they're automatically fitted to one of those other ratios." "It saves us every time having to
  build a bunch of different things and break things."
  - The real sizes are the key sizes below. Another size shows one of them, the whole page scaled as one piece, with blank space where the
    shape differs: a wide monitor keeps a height that works and gets blank space at its sides; an iPad gets a smaller real screen.
  - Never design, build or fix a layout for a size in between. Something wrong at an odd window size is fixed by fitting it to a real one.
  - Today: a sideways tablet is the laptop's screen with bars above and below (`tablet-across.ts`). A computer window near the
    laptop, the desktop or the small window opens as it is (`FIT_WINDOWS`, settings.ts); any other shows a real size in a scaled frame
    (`packages/app/src/fit/`, `docs/decisions/2026-12-30-fit-screens.md`). Guards: `e2e/fit.spec.ts`, `packages/app/test/fit-size.test.ts`.
- **Every screen change is looked at in every key size, and the idea holds in all of them (Eric, Dec 4, a standing rule).**
  "For any UI change, it has to go through every single thing we've discussed. The tablet, the phone sizes, the desktop sizes ...
  They all have to be observed based on what I'm saying, and then what like the approved fix looks like roughly ... you got to like
  use your brain and look and be like, yep, that makes sense ... obviously they can't look the same technically, but like the ideas
  need to hold throughout all of them."
  - The key sizes are one list, `KEY_SIZES` (`packages/app/src/sizes/key-sizes.json`, read by `scripts/key-sizes.mjs` and the sizes page): phones at 360 × 640, 390 × 844 and 430 × 932, a tablet both
    ways (768 × 1024 and 1024 × 768), and computer windows at 900 × 700, 1366 × 768 and 1920 × 1080.
  - Every PR that changes what a player sees carries the sheet of every touched screen at all of them
    (`node scripts/key-sizes.mjs <out.png> <path>`, `--scene <id>` for a screen behind a game, or `sizesSheet()` from a script that has to
    reach the screen in steps).
  - The author looks at every cell against what Eric asked for. So does the director, before merging. In each size: nothing covered,
    clipped or overlapping, figures where the idea puts them, the same order and spacing.
  - Guard: the sheet in the PR. It's a check by eye, since a test only measures what someone thought to measure.
- **A figure keeps its size against the others on every screen (Eric, Dec 4).** "Their ratios should not change just because it goes to a
  different screen." Your pawn has one size of its own, and every boss and the God King have theirs. A screen picks one scale and draws
  them all at it, so the pawn beside a boss is the same pair in the boss select, the match and the result screen. Being worked
  out in notes/briefs/boss-stage-center.md; its guard test lands with that PR. A solo boss battle's figures (the boss, your pawn, the God
  King) keep Boss alone's size with teammates (Eric, Dec 17). Guard: `e2e/boss-party.spec.ts`, "Eric's rule (Dec 17): …", 0, 1 and 2 bots,
  phone and computer.
- **On your own, nothing is drawn under your pawn in a battle, whatever the mode (Eric, Dec 22: "we can have the shadows when there's like a
  reason to, but if you're solo, even if it's in a mode, … you don't need that shadow").** The color disc under a pawn is for telling
  teammates apart, so it shows only beside teammates. Guards: `e2e/dungeon-tokens.spec.ts`, "the Abominable Snowman's clock…" (none alone);
  `e2e/boss-party.spec.ts`, "solo's party's battle (Eric, Dec 17)…" (three beside two bots).
- **Your pawn is always crystal clear (Eric, Dec 22: "our own piece needs to be crystal clear"; Dec 9: "the pawn should always be sharp").**
  Your pawn, what it wears and every frame of its ride are made from their drawings once, as big as the closest view in your window shows
  you, and only ever shrunk from there, each pixel of the screen the average of what's under it (Eric: "whenever you zoom out, it won't look
  blurry no matter what. And then you don't have to keep redrawing it"). On the street, in the rooms, in the token maze and in the old
  renderer (`town/you-figure.ts` `yourPx`, `world/averaged.ts`). Everyone else ("It's fine if the other pawns in town are done whatever way
  they are currently"), and every boss, keeper and sidekick: one picture, each of its pixels copied whole (nearest) at any size from half its
  own up, smoothed only below that (Dec 9 and 17, `town/sharp.ts` `SHARP_DOWN`).
  - Guard: `e2e/pawn-size.spec.ts` compares the pawn on the screen with the same frame drawn there and then from its shapes (at most 10% of
    its outline off by more than 40 of 255, 20% where `youPxMost` has it enlarged), at every key size, 2000 x 1000, 1536 x 730, pixel ratios 1 to 3, each zoom, on the street and
    in the tower's lobby. `e2e/battle-tower.spec.ts`, "your pawn and its ride drawn from their shapes…", does the same by the door, by a
    refresh and back from a floor, phone and computer.
  - Decision: [2026-12-22-pawn-at-its-own-size.md](../decisions/2026-12-22-pawn-at-its-own-size.md),
    [2026-12-17-figures-sharp-down-to-half.md](../decisions/2026-12-17-figures-sharp-down-to-half.md).
- **Really small phones get the easiest fix that makes sense (Eric, Dec 6).** "For these really small phones, you can just do what you
  want ... just do what's the easiest fix that makes the most sense. I don't want to fuck around with small phones." A really small phone
  is a window under 900 px wide and 650 px tall or less (360 × 640 among the key sizes; the end screen's `@media (max-width: 899px) and
  (max-height: 650px)`). There, the director and helpers pick the simplest fix that fits the screen (smaller figures, tighter gaps) without
  asking Eric, and write the call down. The rules above still hold at every other size.
  - Guard: none (a sizing call). Decision: [2026-12-06-small-phones.md](../decisions/2026-12-06-small-phones.md).
- **The end screen's boxes are all the same width (Eric, Dec 13: "It needs to be the same width as the other bar or the other containers
  here, just like that's our normal rule").** The XP bar, the coins, the QUESTS box, the God King's Last Stand card and any box added
  later share one width, `--es-col` (end-screen.css). A new box uses it too. Guard: the Last Stand test in `e2e/formats.spec.ts`, on
  the phone and the computer: the card's left and right edges are the XP card's, within 1 px.
  - Decision: [2026-12-13-end-card-width.md](../decisions/2026-12-13-end-card-width.md).

- **A translation may run longer than its English, but it never moves or grows a box (Eric, Dec 18, changing his Dec 17 rule).** A
  translated text may take more letters and more room than its English. What may never happen: the box it sits in (a button, a row, a
  menu item, a panel) gets bigger, the text wraps onto a new line that grows its box or pushes the page down, spills out of its box, or
  pushes a neighbor. Where a longer label wouldn't fit, its words get a smaller font (`components/Fit.tsx`); a longer sentence that would
  wrap onto a new line is reworded. Shorter is fine (Dec 17: "if it's shorter, that's fine"), and so is what a smaller box moves up or
  over. Eric, Dec 18: "Yeah, it can go longer as long as it doesn't throw anything off. Like, as long, you know, it can't like move the
  actual container or just like break something, I guess. So maybe what it is if we know it's going to be longer than a certain amount
  that it was before, we just have to run an extra check on it to see what the layout then looks like if it's like extra big, or we just
  have to shrink the size of the text, I guess, for the container. Either way." (His Dec 17 rule, now replaced: "it can't ever be
  longer than what it is now in different spots.")
  - Guard: `e2e/languages-guard.ts` (its screens in `e2e/languages*.spec.ts`), "a translation may run longer, but no box grows and the words stay inside their box, …": each
    translated screen (Settings, the side menu and the Handbook so far) opened in each language with a file and in English at every key
    size (`KEY_SIZES`), measured element by element. It fails on any box (a block, a flex or grid item, a button) bigger than its
    English twin, on anything reaching further out of its box than in English, and on anything holding more than fits in it (cut off,
    or spilling out). Words (inline text, and a `Fit` label) may be wider than the English. Each screen moved to `t()` joins its
    `SCREENS` list.
  - The "extra check" Eric named: a text more than a fifth longer than its English in letters (`LONGER_BY`, `packages/app/src/i18n/longer.ts`)
    is listed, never failed, by `packages/app/test/i18n.test.ts` and by the guard, which says for each whether a screen it measures
    showed it. `i18n.test.ts` still fails a file with a key English doesn't have, or a placeholder that differs.
  - Decision: [2026-12-18-language-length.md](../decisions/2026-12-18-language-length.md).
- **Back goes one screen back, everywhere** (Eric, Dec 21, on the shop with a crate open: "This back button should always go one screen
  back, right now it goes back to homepage"). A screen's top Back goes to the screen you were on just before, as the phone's back gesture
  does. A view opened inside a screen that takes its place (a crate's page from the Crates list, Friends' "Requests sent and blocked") is
  a screen too: Back closes it first. Tabs in one screen (Shop, Crates, Inventory) are not steps. Opened from a link or a reload with nothing
  before it, Back goes to the screen's parent (home for a top-level page), never off the site. Leaving Chess Town still asks first.
  - Guard: `e2e/home-layout.spec.ts`, "Back is one screen back (Eric, Dec 21)": home → Shop → Crates → a crate, Back is the Crates list,
    then home; Profile → Open inventory → Crates → a crate, Back is the list, then Profile, and the back gesture closes a crate's page the
    same way. With it, "every page is a step in the history (Dec 3)" (Profile → Settings, Back is Profile).
  - Decision: [2026-12-21-back-one-step.md](../decisions/2026-12-21-back-one-step.md).

## Home

- **The options panel is always there.** On first load nothing is selected: the mode row (50 v 50 / 1 v 1 / Squads) shows
  unselected, and the options row under it shows too, nothing picked in it, a little greyer and not tappable, until a mode is
  picked. PLAY stays dimmed until then. Picking a mode moves nothing on the page. (Eric, Oct 18 and Oct 25.)
  - Guard: `e2e/home-ranked.spec.ts`, "Eric's rule (Oct 18, Oct 25): home's options panel is always there, greyed until a
    mode is picked, and home never moves", phone and computer.

## A match

- **Tap a vote zone and your pawn goes there, in every mode** (Eric, Nov 25: "when tapping on the augment square ... I don't know why
  that's not a standing rule for every mode everywhere ... I tap on it and it should bring my pawn there"; first for the 50 v 50, Nov 2).
  Every pawn vote (the 1 v 1's and the town games' time control, the 50 v 50's, Squads', a raid's): a tap on a zone, your pawn picked
  up first or not, moves it there (gliding, as a drag lands) and is your pick. One shared piece, `components/VoteZoneHits.tsx`.
  - Guards: `e2e/ranked-1v1.spec.ts`, "two players: one tap to queue, the vote on the game's own board…" (Bo taps Bullet, his pawn not
    picked up, and it stands in Bullet); `e2e/votes.spec.ts`, "the vote board: … a tap on a zone votes too (never the board's)…" (the
    50 v 50, phone and computer: your pawn stands in the zone you tapped).
  - Decision: [2026-11-25-duel-vote-and-chat.md](../decisions/2026-11-25-duel-vote-and-chat.md).
- **The opening always plays out.** At a game's start the dealt opening's moves play one by one, on both sides, whatever the
  Animations setting and whichever team moves first. (Eric, Oct 25.) Guard: `e2e/opening-animations.spec.ts`.
- **The gear is on every screen with a chessboard**, phone and computer, with Sound, Animations (and Motion trail in a crowd
  match), Resign or Leave, and Report a bug. (Eric, Oct 25.) Guard: `e2e/match-menu.spec.ts`. One exception: a computer's boss
  result page has no gear, since Settings is in the side bar (Eric, Nov 3: "get rid of the little settings icon").

- **50 v 50: a big majority always wins (Eric, Nov 4: "10 people on white, a 7-2-1 split, the 7 should always win, but a
  6-3-1 could go to the 3").** When the most-picked move has at least `crowdSureShare` (0.7) of the team's real picks, it's
  played, always, a blunder too; below it, the draw from the top 3. A miss's pick made for it never counts in that share.
  **In Majority mode since the rework (Eric's OK, Nov 17: "For the majority mode I wonder if we should still use this, so it
  almost always does the majority but sometimes the 2nd or 3rd option"):** the 50 v 50's move is the pick vote's (Strong,
  Majority, Chaos); Majority is this draw and keeps this rule; Strong and Chaos don't follow it. Eric may bring it back for every
  game, so the draw's code and settings stay one setting away. [2026-11-17-crowd-rework-c4.md](../decisions/2026-11-17-crowd-rework-c4.md).
  - Guard: `packages/core/test/crowd-afk.test.ts` (on the 50 v 50's settings with `crowdPick: "majority"`), "a big majority always wins": "10 on a team, 7-2-1: the 7 always (every seed);
    85%: always, a blunder too", "6-3-1: the draw as before (60 / 30 / 10), so the 3 sometimes", "the share counts real picks only".
  - Decision: [2026-11-04-crowd-votes-afk.md](../decisions/2026-11-04-crowd-votes-afk.md).
- **50 v 50: the AFK rule (Eric, Nov 4: "no move at all = default to a random top 5 move, but your penalty is simply you get the
  lowest score given to a player on your team that round; but if you miss more than 3 moves in the game you are removed for being
  AFK"; the pick made for them since Eric, Dec 2: "a move that ... doesn't lose you the game, but it shouldn't be like a top engine
  move", the same in every mode; from the 3rd miss a random move since Eric, Dec 3: "we have some allowance for it, but it can't be
  abused").** A player who picks nothing gets a pick made for them, the timeout move (`TIMEOUT_MOVE`) for their first `safeAllowed` (2)
  misses and a legal move at random after that, that never counts in the team's tally; they score the lowest score any teammate who
  picked got that move; the reveal says so ("Missed: a safe move was picked (1 of 3)", "Missed: a random move was picked (3 of 3)");
  the 4th miss in the game removes them for being away, as leaving the match (a loss, a bot in the seat), and
  they don't come back. Bots never miss. (`CROWD_MISSES`; the `?afk=0` test switch turns it off for tests that idle on purpose.)
  - Guards: `packages/core/test/crowd-afk.test.ts`, "a miss in 50 v 50"; `packages/chess/test/crowd.test.ts`, "50 v 50's misses
    (CrowdMisses, Eric, Nov 4): …" (both); `packages/server/test/resign.test.ts`, "50 v 50's AFK rule (CrowdMisses, Eric, Nov 4): …";
    `e2e/crowd.spec.ts`, "50 v 50's AFK rule (Eric, Nov 4): each miss says the move picked for you (a safe one (1 of 3), from the 3rd a
    random one) …", phone; the limit: `packages/chess/test/timeout-move.test.ts`, "50 v 50's limit (Eric, Dec 3): …".
  - Decision: [2026-11-04-crowd-votes-afk.md](../decisions/2026-11-04-crowd-votes-afk.md); the pick: [2026-12-02-timeout-move.md](../decisions/2026-12-02-timeout-move.md); the limit: [2026-12-03-timeout-limit.md](../decisions/2026-12-03-timeout-limit.md).
- **Chat never shows over or above the board (Eric, Nov 4: "delete it, chat stays in the chat box below, not above the board, never
  approved that").** No new-message bubble, in any mode, and no switch for one: a line shows only in the chat box or tab.
  - Guard: `e2e/chat.spec.ts`, "quick chat picks in the profile: … exactly those lines in a match" (with the scoreboard up, nothing
    of a new line shows outside the box under the board, watched from before it's sent; its players are signed in and send from the
    field's quick chat button since Dec 3, with Eric's OK: "yes, you can change that test guard"); `packages/app/test/chat.test.ts`, "while a
    panel is on screen nothing is unread; hidden, a new line counts as unread (no bubble: Eric, Nov 4)".
  - Decision: [2026-11-04-crowd-votes-afk.md](../decisions/2026-11-04-crowd-votes-afk.md).
  - Named exception (Eric, Dec 13: "you click one of those and then it says it, not in the actual chat box, but… your pawn sort of says it,
    like when you're in the town… if they say something, it comes out of their pawn as a text box as well"): the 1 v 1's start, from the
    vote's result to the first move window, where each player's line shows in a speech bubble over their own pawn on the board (and in the
    chat box too). Nowhere else, and gone when play starts. [2026-12-13-duel-start.md](../decisions/2026-12-13-duel-start.md).

## The town square

- **The town never shows an old version (Eric, Nov 13: "It should be working 100% of the time. It should never throw back an old
  version. It should just fail or something, or we try to reload."; later the same day: the old town must never load for a player, by
  any path, as old code is an exploit risk; "If it covers 99.99% of devices, which it does, then that's fine").** The street town
  never falls back to the old Canvas 2D town, and no switch opens it (`?street=off` is gone). A context lost while the page is hidden
  doesn't count; one not back within 5 s of the page showing, or WebGL failing to start, reloads the street town once, then shows
  "The town didn't load. Please retry." with Retry. A device without WebGL 2 shows "Chess Town can't run on this device." Each is
  reported once (`TOWN_GL_FALLBACK`, counted in the health view). Since Nov 13 the street town is everyone's and
  the old Canvas 2D town's code is gone. (Where sign-in is set up, guests have no town at all: Eric, Dec 14, "I would limit guests to
  honestly just playing against the bosses"; [2026-12-14-guests-bosses-only.md](../decisions/2026-12-14-guests-bosses-only.md).)
  - Guard: `packages/app/test/town-gl-fail.test.ts` (the loss rules: hidden losses ignored, a loss not back fails once, one reload then
    the message); `e2e/town-street-render.spec.ts`, "the street town's WebGL context lost: …"; `e2e/problems.spec.ts`, "the town on a device
    without WebGL 2 never falls back to the old town …" (a player's on the phone, an admin's on the computer).
  - Decision: [2026-11-13-town-no-old-fallback.md](../decisions/2026-11-13-town-no-old-fallback.md); everyone's:
    [2026-11-13-street-town-for-everyone.md](../decisions/2026-11-13-street-town-for-everyone.md).

- **Keep the frame rate (Eric, Oct 27): "we don't want any frame drops from a clever programming solution… we can always
  cut corners on this… if it keeps our FPS intact."** Nothing new per frame on the town's hot path and nothing allocated per
  frame; anything heavy (Maia, an engine) never loads or warms while you walk round the town, only when a game opens (a
  network prefetch on a tap is fine, no compiling). When a choice costs frames, cut the corner and say so.
  - Guard: measured against main in every PR that changes what the town draws or does each frame (`render.ts`, the canvas,
    sprites and effects, anything on the frame loop; Eric, Oct 29: only then, not for layout, CSS or markup around the world)
    (method: docs/decisions/2026-10-26-town-square-slice-2.md: headless, a phone 390 × 844 and a computer 1440 × 900, 5 s
    walking, the medians of four runs taken in turn, one pass); not a CI test, CI frame rates vary too much. `e2e/town.spec.ts` checks that nothing of Maia's is fetched in the town before a game opens.
- **Typing works wherever the chat box shows (Eric, Oct 28, from his phone; replaces "the field is in Always on only").** You chat by
  tapping the box anywhere but a player's name or a Battle Tower party line's button (Eric, Nov 20: the town's party line's "Go to the
  tower" press is its own; it never opens typing); the typing line is an input with no placeholder, border or backing and shows only while
  you're typing (a strip at the box's foot, reserved so nothing moves). While the box shows and you aren't typing, that strip holds a faint
  hint, "Tap here to type" (phone) / "Click here to type" (computer), thin and gray, in line with the timestamps' "[": gone while you type
  and gone with the box (Eric, Nov 12, replacing Oct 28's "there is no 'Say something…' anywhere": "In very faint, like gray, let's put a
  message that says like tap the box to type or something… only a few words… it will disappear when the text box disappears as well").
  In Always on the box
  always shows; in New messages it shows when a message comes and fades, and **while its lines show a tap opens typing and is "high text"
  (every line, no fade) until you finish** (you send, tap the map, or press Escape), the icon staying one bubble green: "while lines are
  showing you can tap and it will open the chat still, temporarily making it 'high text' mode until you finish, but don't change the text
  icon to be double green, it's just a temp thing." **Off stays off** (no box, nothing to type in). The box keeps its place and size in every
  mode (v3's "no field in New messages", which this replaces, was the one exception Eric had named to "nothing hidden" for the chat; the
  typing line being visible only while you type is the exception now).
  - Guard: `e2e/town-chat.spec.ts`, "typing works wherever the box shows: always on, and new messages while its lines show (a tap opens it);
    off shows no box, so nothing to type in (Off stays off); the faint hint shows on the foot line while the box shows and you aren't
    typing, and is gone while you type and when the box is gone; the box keeps its place and size throughout",
    phone and computer. Its unit side: `packages/app/test/town-chat.test.ts`, "what each mode does".
  - Decision: [2026-10-28-town-chat-v2.md](../decisions/2026-10-28-town-chat-v2.md), "v4"; the hint:
    [2026-11-12-town-chat-hints.md](../decisions/2026-11-12-town-chat-hints.md).
- **Leaving Chess Town asks first (Eric, Nov 7: "you should always have a confirm if you're going back out to a different menu or
  you're trying to exit"; Nov 13: "even if you're in a building … There should always be 'are you sure you want to exit' if you're in the
  town").** Every way out of the town asks "Leave Chess Town?" with Stay (the default, Escape) and Leave, on the street and inside any
  building alike: the side menu, the town's back button, the phone's or browser's back gesture (the town keeps a step of its own in the
  history, so back never leaves the site unasked), an invite's Accept (its Join until Nov 16), a profile's Challenge, the chat's sign-in. Stay changes nothing.
  Stepping out of a building onto the street (still the town), boss challenges, the AFK drop and forced exits don't ask.
  - Guard: `e2e/town-leave.spec.ts`, "the town's back button asks…", "the phone's back gesture asks too…", "the back gesture closes
    what's on top…", "a computer's side menu asks first…", "inside a room…", "a computer's side menu inside a room…", "inside a room, an invite's Join asks first…", "a boss's
    challenge from the town…", "no input for the limit…", phone and computer; `packages/app/test/friends.test.ts`, "in Chess Town, Stay…".
  - Decisions: [2026-11-07-leave-town-confirm.md](../decisions/2026-11-07-leave-town-confirm.md),
    [2026-11-13-town-leave-everywhere.md](../decisions/2026-11-13-town-leave-everywhere.md).
- **The Hidden Boss's room (Eric, Nov 12 and 13, and Dec 4): you challenge him from his room only and wait there; leaving it with your
  game request in asks "Cancel your game request?" (Stay / Leave and cancel): the stairs, back, the side menu, closing the town; four at
  most in the room, a 5th at its door is told a team is in it ("A team is in the room right now. Try again in a few minutes.") and stays
  out; no four in 5 minutes (not shown): "Sorry, not enough players." with OK; someone in a full room who hasn't joined the game request
  for 5 minutes while others wait is put out, told why, and can come back 5 minutes later.** The one exception to "rooms don't ask"
  above. The test bots and the online 🏆 are admins' only, the server checking.
  - Dec 4, on putting someone out and the door's words (until then "The door is locked." for a 5th and for someone put out alike): "do
    whatever makes sense to just make it so people don't abuse anything… if it says it's locked, it says like there's … a team …
    currently playing in there… after a certain amount of time we can just boot those people, I guess, if their team hasn't joined up
    yet. … I don't think we're ever going to run into this issue." So the door never says "locked", and someone put out reads why and
    how many minutes are left. There is no wait list and no second town for now.
  - Tests (not guards since Eric, Nov 14: "I don't even care about the room rule testing at all… I think that was just holding us
    up"; they change like any other test): `packages/server/test/hidden-room.test.ts`; `e2e/hidden-boss-room.spec.ts`, "his room
    (Eric, Nov 12 and 13)…", "a 5th at his door…" and "put out of his room…".
  - Decisions: [2026-11-13-hidden-boss-challenge.md](../decisions/2026-11-13-hidden-boss-challenge.md),
    [2026-11-14-room-guard-off-ci-traces.md](../decisions/2026-11-14-room-guard-off-ci-traces.md),
    [2026-12-04-town-audit-review-fixes.md](../decisions/2026-12-04-town-audit-review-fixes.md).
- **Name tags show only near you by default (Eric, Oct 28); "Everyone" in Town settings shows them all.** The figures are always drawn;
  a tag shows within 5 squares of you (|dc| and |dr|, so about a 10 × 10 area), fading over the last square; your own tag, an open card's
  figure and a table partner always show. The one more named exception to "nothing hidden".
  - Guard: `e2e/town-tags.spec.ts`, "name tags show only near you by default…", phone and computer; unit: `packages/app/test/town-tags.test.ts`.
  - Decision: [2026-10-28-name-tags-near-you.md](../decisions/2026-10-28-name-tags-near-you.md).
- **A tap on a home walks you to the square before its door (or one either side, if someone stands there), and its card opens;
  running into a home (or the Colosseum) with an arrow key opens its card too (Eric, Nov 5: "as close to in front of his building as
  possible"; "if I use the arrow keys and you run up to a building, it should also ask you if you want to enter").**
  - Guards: `packages/app/test/town-world.test.ts`, "tapping a home walks you in front of its door…"; `e2e/town.spec.ts`, "a home's
    door (Eric, Nov 5)…", phone and computer.
  - Nov 12, more grace ("you can click anywhere near or on the building, and it should make your guy run and then give him the go in
    message"): its foot row, see-through gaps near its foot and your own pawn at its door count too
    ([2026-11-12-town-door-tap.md](../decisions/2026-11-12-town-door-tap.md)). Guards: `packages/app/test/town-door-tap.test.ts`;
    `e2e/town-street.spec.ts`, "Alfil's Pyramid (Eric, Nov 12…)", phone and computer.

- **Up is up the screen in every room (Eric, Nov 5: "if I hold up, it goes up in the… chess town, but then if you hold up in one of
  the rooms, it actually gave you the kind of sensation you're running down. So it's flipped").** Inside every building (each shop, the
  cave, Ginger's igloo), as in the town: holding Up (the key, W or the on-screen up arrow) moves your figure up the screen and, on a
  ride, shows its back; Down the reverse (its front); Left and Right go left and right on screen (its side, facing that way). On a phone
  and a computer, on foot and on a ride. (`Walker.rowsUp`: which way a walker's rows run on screen; its view and `keyWalk` both turn by it.)
  - Guards: `e2e/shop.spec.ts`, "Eric's rule (Nov 5): up is up the screen in every room: …" (on foot, and on a ride), phone and
    computer: in Babur's Circus, Alfil's Pyramid and Hollow Peak, each way by the keys and by the on-screen arrows, the square you
    end on drawn that way of where you were, your feet moving that way on screen, and on a ride the view drawn while moving;
    `packages/app/test/town-arrows.test.ts`, "Eric's rule (Nov 5): up is up the screen in the town and in every room (Walker.rowsUp)".

## Accounts and fair play

- **A ban means you can't sign in (Eric, Nov 13).** A banned account (a person's ban, or ban evasion) can't sign in by any way
  (an emailed code, Google, any other), and sees only "Your account has been banned. For more information, email
  support@hunchess.com." (the address a mailto link) on every URL and from every API route, a tab already open included: no
  menus, town, solo or chat, and no appeal box in the game (appeals come by email, a person answers them). Enforced on the
  server; the account's own sign-in cookie never gets it past. A lifted ban signs in as before. The engine pool is unchanged.
  A guest (no session where sign-in is set up, Dec 14) passes the ban gate to its own few routes; the guest gate answers the rest with the
  sign-up line, never the ban line (guest-gate.ts). Under the line, for 10 minutes after a sign-in that proves the account is the player's, comes a short support code to send with their username (Eric's yes, Dec 29; [decision](../decisions/2026-12-29-ban-screen-code.md)): nothing else, and it opens nothing. "No URLs work" covers the whole device (Eric, Nov 13, "so be it"): the browser the banned account was used or signed
  in to on shows only the line to everyone who uses it, sign-in included, whatever account they bring (a session of another
  account on it is ended), until the ban is lifted.
  - Eric, Nov 13: "When I think of the word banned, I think of you can't sign in anymore. Just like every other game works."
    "If you try to sign in, it would say your account has been banned. For more information, email support." "Make sure that
    when someone's banned, it's not just the landing page. No URLs work." "No, just the whole device is banned. We're not
    tolerating any fucking bullshit. If you get banned and your sister gets upset about it, so be it. We can always revert it
    later."
  - Guards: `e2e/fairplay.spec.ts`, "a ban means you can't sign in (Eric, Nov 13)…", phone and computer (a tab open drops to the
    line; a list of URLs and API routes, sign-in's included; signing in again refused with no session; the account's own session
    refused; lifted, it signs in); `packages/server/test/ban-sign-in.test.ts` (every check; "the whole device is banned": the
    sister on the marked tablet gets the line, can't sign in, and her session there is ended).
  - Decision: [2026-11-13-ban-blocks-sign-in.md](../decisions/2026-11-13-ban-blocks-sign-in.md).

## Writing

- **The Hidden Boss's lines:** never "Soviet(s)" or "Russian(s)", nothing that implies Korchnoi threw games, and real quotes
  only word for word.

## Working habits (not rules)

How Eric likes design work run (Eric, Oct 29). These are habits, not hard rules; no test guards them.

- **"Do it like I have it" vs "similar, open to ideas."** When Eric says he likes how his mockup does something, or to do
  it like he has it, match the mockup closely, spacing and padding included, and compare full-page side-by-sides (not
  crops) before merging. When he says "similar" or "open to ideas", our ideas are welcome. If it's unclear which he
  means, ask. Eric: "sometimes good ideas come from what we do… if I say hey this thing do it exactly like I have it versus
  let's keep it similar to this but I'm open to ideas…"
- **Mockup first for new screens and big mockup work.** Before building, send Eric a quick static mockup or picture so he
  can catch problems early. Eric: "just draw up a… non-program sketch or… fake mock-up… before we start and then I would
  have caught these things."

## Banners, boss lines and town cards (Eric, Nov 5)

- **Power banners show the player's own pawn; the God King appears on a banner only for his save.** Phone and computer.
  - Guard: `packages/app/test/banners.test.ts`, "Eric, Nov 5: a power's banner shows your pawn, never the God King"; `e2e/boss-powers.spec.ts`, the Freeze test (your pawn on the banner, no God King).
  - Decision: [2026-11-05-banners-emoji-cards.md](../decisions/2026-11-05-banners-emoji-cards.md).
- **No emoji stands in for a boss or character in the game's own text; use the name and/or a small portrait.** The status line says "[portrait] Wrangler plays d4".
  - Guards: `packages/app/test/banners.test.ts`, "no emoji stands in for a boss in the boss screen's lines"; `e2e/smudgy.spec.ts`, the status-line checks ("Smudgy plays d6").
- **Town cards' text is centered** (every card: the challenge card, the homes, the raid confirm, the shop's cards). A person's row keeps its layout.
  - Guard: `packages/app/test/town-card.test.ts`, "Eric, Nov 5: every town card's text centered".

## Hollow (Eric, Nov 5)

- **Solo against Hollow, ten bulbs instead of points; crowds keep the points.** In Boss alone a string of 10 of his bulbs
  shows; each wrong move into the dark puts one out (no points, no 5-a-turn cutoff); as the 3rd and the 7th go out the dark
  plays that turn's move for you, a bad one; as the 10th goes out the screen goes black, he speaks, and you lose. Crowds,
  raids and parties keep −5 a wrong try and the 5th a missed move (Eric: "bulbs only apply in solo for now to avoid a griever
  spamming bad moves"). The rules decide every bulb, forced move and loss; the screen only shows them.
  - Guards: `packages/chess/test/hollow-bulbs.test.ts`, "Hollow's bulbs in Boss alone (Eric, Nov 5)" (every check: the strand
    only alone; each wrong move one out, no points; the 3rd and 7th the dark's move; the 10th the loss; "a crowd keeps today's
    points"); `e2e/hollow.spec.ts`, "Hollow's dark, Boss alone: …" and "Hollow's bulbs (Boss alone): …", phone and computer, and
    "Hollow online: …" (no bulbs online, −5).
  - Nov 30, 2026: the test now reaches his steps through the step API, its checks the same or stronger (Eric's OK: "All good to go").
  - Decision: [2026-11-05-hollow-bulbs.md](../decisions/2026-11-05-hollow-bulbs.md).
- **His bigger darkness, everywhere he plays:** a few 2 × 2 blocks and, once a game, a 3 × 3 for 2 turns; what's in them is
  hidden ("if you don't know where say the bishop moves to in it, that's just your loss").
  - Guard: `packages/chess/test/hollow-bulbs.test.ts`, "Hollow's bigger darkness (rule set 2)" (every check).
- **His taunt on each misplay, alone and in a crowd, at random and never the same twice running** ("Nice try.", "What, can't
  play in the dark?" and his others).
  - Guards: `packages/app/test/hollow-bulbs.test.ts`, "his taunts on a misplay (Eric, Nov 5)"; `e2e/hollow.spec.ts` (a taunt in
    his bubble on a wrong move, alone and online).

## Squads: move replay (Eric, Nov 5)

- **Coming back to a board, the free time is the free seconds + 0.5 s for each move played there since you last played
  it, replay or not; as your move there starts the moves replay as the replay button says (Eric, Nov 5, round 2: the last
  2, or all since you last played there), unless you watched both of the last two moves there land.** Every mode where you
  come back to a board (Relay, Pairs). Each move lands one by one with its from and to marked; a tap on the board (or
  starting a move) skips it. The rule is the server's (`SQUADS.replaySecondsPerMove`, `Duty.freeMs`), and the clock on
  screen runs from it.
  - Guards: `packages/chess/test/squads-replay.test.ts` (every check: "Move replay: the free time grows by 0.5 s a move…");
    `packages/app/test/move-replay.test.ts` ("the moves you missed, in order…", "the replay button's setting changes
    nothing on the clock", "none if you watched both of the last two moves land…"); `e2e/squads-replay.spec.ts`, "Relay:
    the replay button steps off, the last 2, all…" and "Relay with Quick board jump…", phone and computer.
  - Decisions: [2026-11-05-move-replay.md](../decisions/2026-11-05-move-replay.md),
    [2026-11-05-squads-three-boards.md](../decisions/2026-11-05-squads-three-boards.md).
- **Who played each replayed move: a name tag over the moved piece, one box size; a long name smaller; over 12 characters cut
  with "…" ("Christopher…").** Guards: `packages/app/test/move-replay.test.ts`, "a name tag's words…"; the e2e above (every
  tag the same size, the long name smaller and cut).
- **The replay button sits next to the gear, no box, only the drawn ring (Eric, Nov 5, round 2): a tap steps off (grayed,
  still) → the last 2 moves (a moderate spin, a short trail) → all (twice as fast, a longer trail) → off; off on a first
  match; per account, on this device.** Guard: the first e2e above (the cycle, the speeds and trails).
- **At a player's Relay, three coach marks one at a time (settings, the replay button, the tiny boards); a tap or OK goes on;
  the last has "Don't show these again": ticked, never again on that device; not ticked, again next time (Eric, Nov 5,
  round 2; they replace the first-time tip).** Guards: `packages/app/test/move-replay.test.ts`, "The first-time tips…";
  `e2e/squads-three-boards.spec.ts`, "the coach marks…", phone and computer.

## Boss lines (Eric, Dec 13)

- **Every boss moment has several lines (Eric, Dec 13: "every boss needs multiple lines for ults and stuff, because otherwise it
  gets stale").** A moment that speaks has at least 4 lines for an ultimate's announce (`ultimate`) and a power's announce (`power`),
  and at least 3 for every other moment: captures, wins, losses, goodbyes, entrances, Hollow's bulb lines, Dash's tap and hang-on
  lines, and the God King's cues (his announces, Last Stand, blizzard, funhouse, full moon, fire tile and thaw, have 4). Exempt by
  design: the Battle Tower's boss-to-boss banter, the tower clerk, Zebra's opening (picked by name), the Stranger's floor greeting and
  farewell (one pair per meeting), and Recluse's chant (two sets, Eric's final lines). Each line is written in its boss's voice and
  fits the bubble.
  - Guard: `packages/app/test/boss-lines-count.test.ts` ("every boss moment has several lines (Eric, Dec 13)" and its groups).
  - Decision: [2026-12-13-boss-line-variety.md](../decisions/2026-12-13-boss-line-variety.md).
