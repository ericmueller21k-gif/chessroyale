# The front door: home, queue, profiles

Lane: `hub`. Accounts and sign-in are on [accounts.md](accounts.md); matchmaking on [matchmaking.md](matchmaking.md).

## How it works today

- **Loading (Nov 10, [phone load 2](../decisions/2026-11-10-phone-load-2.md)):** `index.html`'s shell (home's markup, only the logo, hero
  panel and PLAY's outline visible; the splash where this device hasn't landed on home: `shell.ts`) shows before the script runs and goes as
  the first real screen draws. The match screens (`screens/game-screens.ts`), solo, the Handbook (with the legal text), Auto chess, the trade page and every champion but the God King (Dec 24, [decision](../decisions/2026-12-24-load-on-demand.md)) are chunks (`lazy.tsx`),
  preloaded when play is near; the match's (`lazy-game.ts`, with every boss's drawings, effects and powers since Nov 16's
  [bundle split](../decisions/2026-11-16-bundle-split.md)) also 1.5 s after home shows, and at once when play is next: the Bot level box,
  the queue, Play with friends, the Boss Battle screen (Nov 17, [decision](../decisions/2026-11-17-match-chunk-on-intent.md)); making a
  lobby keeps home, loading, until it's in. It loads in pieces (`match-load.ts`, Dec 11, [decision](../decisions/2026-12-11-match-chunk-pieces.md)): the bosses' power
  effects, each file its own chunk and task (no art paints as it loads since Dec 11), then their kits and the screens, all asked for at once after the art's shared helpers and each run as it arrives; solo's code waits for the art too. A load the page reloads for (stale.ts) never settles. Once in, `<html data-match-chunk>`: the e2e helpers' `matchScreens` waits for it. Home's boss faces and the select's tiles are
  prerendered portraits (`components/BossPortrait.tsx`). Pictures are cached on first show, not precached; the demo video is MP4 only. `scripts/measure-load.mjs`.
  Past `FRONT_DOOR.loadBarAfterMs` (2 s) the shell shows a thin bar and what's loading (under the splash's logo, centered; the shell is always the splash since Eric's Nov 10 call, never home's outline),
  moved by the app's steps (`loadbar.ts`); a script that won't load, or no step for 20 s: "Try again" (a reload). Servers busy: it says so and stays until your account is in (Dec 21, `loadStep("busy")`).
  [Decision](../decisions/2026-11-10-loading-bar.md); guard: `e2e/home-layout.spec.ts`, "the loading bar".
- **The loading view (Eric, Dec 17, [decision](../decisions/2026-12-17-loading-view.md)):** a menu page whose content isn't here yet draws
  `components/PageLoading.tsx` where its content goes: the logo with "Loading…" under it, centered, on the page's own background, shown after
  `FRONT_DOOR.loadingViewAfterMs` (200 ms). The head, Back, side menu and chat stay. Used by the Weekly Cup and Past winners, the shop and inventory,
  your profile, the ladder's list, Friends, the Handbook and Auto chess chunks, and Squads' waiting room. Not the town, its shops or a match.
  Scene `loading`; guard: `e2e/events.spec.ts`, "the loading view".
  The splash's logo is about half the window's width (Eric, Dec 2): `--splash-logo` in `index.html` (8.5vw, at most 18vh, at least 34 px),
  shared by the shell's and the app's splash; the bar sits 17 px under it at every size.
  [Decision](../decisions/2026-12-02-splash-logo-half-width.md); guard: `e2e/home-layout.spec.ts`, "the splash's logo".
  Your profile (`/api/me`) is asked for beside the sign-in options, not after them (`account.ts` `loadAccount`, Nov 10). The service
  worker precaches one file at a time at low priority and, after a deploy, copies what's unchanged from the old version's cache
  (same name under `/assets/`, else the same hash in `sw.js`'s `HASHES`) instead of downloading it again.

- **The day streak** (Dec 3; in the Quests pop-up since Dec 4, [decision](../decisions/2026-12-04-streak-in-quests.md); `components/StreakTrack.tsx`; the rules: [accounts.md](accounts.md), "The day streak"):
  a panel under the pop-up's title (`StreakTrack`): the flame and "4-day streak" (the days in a row), this week as 7 bubbles on a line, each named "Day 1" to "Day 7" and every week fresh at Day 1 again, with no week tag (Eric, Dec 4, [decision](../decisions/2026-12-04-streak-fresh-week.md)) (today is its ring alone), filled for the days played (day 3's key
  as big as its bubble holds, day 7's boss crate on a bubble that is always gold: Eric, Dec 4), and one line ("Play a game today: +200 XP", "Tomorrow:", or the saved streak). The line's gold grows to the last day played as the pop-up opens (a transform). One size
  whatever it shows, greyed until the streak is read. The pop-up reads the profile again each time it opens (`refreshProfile`), so a day that turned with the page open shows as today to play.
  Today's ring is a solid ring round a gap of the panel's color (the darker gold in light mode), so it reads on day 7's gold bubble. The saved sentence is always whole: under 360 px wide its
  letters shrink with the card. A screen reader hears each bubble's state and prize ("Day 3, played, crate key"; today's is `aria-current`) and the line's prizes by name. A tap on the panel (its ⓘ is the button) opens how it works over the pop-up (`StreakNote`); Escape closes the note first. Home shows only
  the flame and the day count on the Quests entry (`StreakBadge`: a badge on the corner of a phone's top-bar button, at the end of a computer's Daily Quests row; greyed with no number until
  you have a streak; a still picture), and home's card is as it was before the streak. The profile's level line ends with the longest streak, our flame and "12" ("Longest streak: 12 days" read aloud).
  `?streak=4|3t|2s|0|none` (test switch). Guards: `e2e/quests.spec.ts`, "the day streak in the pop-up" and "the streak is read again as the pop-up opens"; `e2e/home-layout.spec.ts`, "the day streak on home".
- **Pages and the history (Dec 3, [decision](../decisions/2026-12-03-history-steps.md)):** each front-door page is one history step. `front-steps.ts` `syncStep` runs as App.tsx draws the front door: a new page pushes a step that stores the page (`front`) and the page under it (`under`), and a step with no page yet takes the current page in place, keeping its address unless the address belongs to another screen or page, or (after the app's first draw) a game or queue left it: then the page takes its own (the Weekly Cup's "Back to the event", the side menu out of a game).
  A page's Back is `pageBack`: the step before, or else its old way out. App.tsx's popstate asks PageLayer's layers first, then the town, then `showView`. Home's Quests and Chat pop-ups use PageLayer's `BackStep`.
  One screen back (Eric, Dec 21, [decision](../decisions/2026-12-21-back-one-step.md)): a view inside a page (a crate's page, Friends' sent-and-blocked) is a step too (`useInnerStep`, `back-steps.ts`), and the top `BackButton` closes it first. Tabs are not steps. A page opened over such a step replaces it, so no dead step is left. Guard: "Back is one screen back".
  A window home is asked to open (`homeIntent`: Play with friends, Daily Quests, /bosses) opens once, then is forgotten (`onIntentUsed`; Dec 30, [decision](../decisions/2026-12-30-home-window-opens-once.md)). Guard: "a window you closed stays closed".
  Every window you open is a step too (`BackStep`; `Sheet` and `ShopPop` have it inside), so Back closes it first; a step of the page already on screen (left by the town, a battle, a reload) is passed over (App.tsx's popstate). Auto chess's first page is a step (`screenStep`), kept under a page its side menu opens (`onAutoChess`); in a game or a search there Back puts it back. Dec 30, [decision](../decisions/2026-12-30-back-sweep.md). Guard: `front-door.spec.ts`, "Back closes a window, and the page under it stays".
  A reload stays on the page, keeping its shop tab, profile and Handbook way back. Boss Battle's address is `/boss`, and `?mode=raid` opens the full screen. Home's first step still leaves the site, and no step is added in the town. A queue, a lobby or a game is one step over the page it began from (`gameStep`): in a queue Back is its screen's own (`useQueueBack`), in the others it stays, closing what's open over it first (`OnTop game`); over, its end page goes back to that page (`gameOver`). **App.tsx checks it after every drawing (`holdStep`): the step on top is the game's, with home or its page under it**, so a new way into a game needs nothing of its own. Every step says how deep it is (`countSteps`): Forward onto a screen that's gone moves nothing (`takeStep`). Known and accepted: Chrome's own Back button skips steps added with no tap on the page between them, so several Backs without a tap can still leave the site (a game reopened and never tapped: the 2nd; from home's PLAY: the 4th), and so can two within about a third of a second in a lobby on a slow machine. Dec 30, [decision](../decisions/2026-12-30-back-queues.md). Guard: `front-door.spec.ts`, "Back in a queue". Settings from the town still leaves the town (Eric's guard in `town-leave.spec.ts`). Guard: `e2e/home-layout.spec.ts`, "every page is a step in the history".

- **The daily quests overlay (Nov 9; the mockup [2026-11-09-quests-mock.md](../decisions/2026-11-09-quests-mock.md), on real quests since
  phase 3: [2026-11-09-quests-screens.md](../decisions/2026-11-09-quests-screens.md); the rules and server: [accounts.md](accounts.md), "Quests"):**
  `components/QuestsOverlay.tsx` (props: the quests, each with its `canReroll`, the two countdowns, paused, callbacks), fed by `quests.ts` (`useQuests`:
  GET /api/quests as home shows; the reroll's POST). A gold-framed card over home (a plain dark dim, no blur): the app icon in a crest, "Daily Quests",
  "New quests in 12h" ("Quests are paused for a moment." under PAUSE_REWARDS), two or three daily rows (one carried over) and the weekly under its own
  label ("Resets in 4d"), each with its picture (a live boss's portrait, Squads' pawns, the board's pieces), goal, bar and count ("Done!"), and its
  reward in the shop's art (the Winter crate, the key); a reroll on each daily (each its own, once a day: only that one greys once used, or on a done quest; Nov 10); "Got it", ×, Escape
  or a tap outside close it. On a short screen it tightens in two steps, by the height of its own box (`.qo-back` is a size container, so a tablet across's
  768 px frame counts, which a media query never sees): a window 800 px tall or less shrinks the rows, pictures and type; 680 px or less
  also the gaps, the rows' padding and the reward's crate, so four quests and the weekly fit 360 × 640 with "Got it" on screen (Dec 17,
  the review of #1444). Five rows may still scroll on a phone up to 844 px tall and a 700 px window. **By itself** on the XP day's first home visit, signed in, on this device (`hunchess.quests.seenDay`), never over the
  walkthrough (it waits for it to close, then opens in the same visit: Dec 9), the queue or another notice (chat's, the Welcome Crate's): then it stays due, and the day counts as seen only when it shows
  (review of #575, m3). **After a game that moved a quest** (Nov 10, [decision](../decisions/2026-11-10-quest-progress.md); Dec 17, [decision](../decisions/2026-12-17-quests-pop-less.md)): home compares the counts
  with the ones this device last saw (`hunchess.quests.shown`, per account) and, since Dec 17, doesn't open it: the **Quests button's green dot** (`QuestsDot`, home's `.fd-dot` on the button's top-right corner, over it: a phone's top bar and town bar, a computer's Daily Quests icon; an end screen's read sets it too) shows until it's next opened, any way, and that opening slides each moved bar to
  its new count in turn (`QUESTS.show`); one it finishes glows, pops, says "Done!" and bursts its reward; sounds by name (`questSound` in sound.ts,
  placeholders until Eric's pack: `QUEST_SOUND_FILES`; "done" is the shared steel pan level-up, `END_SCREEN.levelUp`, since Nov 20). **48 hours between auto-opens** (Eric, Nov 24, [decision](../decisions/2026-11-24-quests-gap.md); 48 since Dec 17): once closed (any way, Chess Town's layer too) or opened by itself, it doesn't open by itself for `QUESTS.autoOpenGapHours` (48), per account on this device (`hunchess.quests.closedAt`); the Quests button always opens it, sliding any moves held back. The **Quests entry** is a phone's top bar button (beside your pawn, before the shop; below 344 px the logo becomes the app's icon so
  every button keeps 40 px) and a computer's **Daily Quests** in its side menu, between Play with friends and Shop & crates (`nav.quests`: home with the
  overlay open, via `intent`; in Chess Town the same card over the town, `QuestsLayer`, from the side menu or, on a phone, the town bar's own Quests (the town bar has home's Quests, Shop & crates and Friends since Nov 22), [town-square.md](town-square.md); Eric, Nov 10, [decision](../decisions/2026-11-10-desktop-quests.md); nothing on the card); for everyone, greyed ("Sign in
  for quests") for a guest where sign-in is set up. A game that finishes a quest says so in its result's toast ("Quest done: Boss Hunter +300 XP").
  The Item Forger (Dec 17, scoresheets part 4) is the first row among the dailies, its reroll greyed; once it's done, home's "Quest
  complete!" pop-up opens after the card closes (or by itself as the visit's one pop-up): [scoresheets.md](scoresheets.md).
  Guards: `e2e/home-layout.spec.ts`, "quests (Nov 9, phase 3 …)", and `e2e/quests.spec.ts`, phone and computer.

- **Home's pop-ups wait for a first game (Dec 3, the first-hour review; [2026-12-03-first-hour-fixes.md](../decisions/2026-12-03-first-hour-fixes.md)):**
  the ones that open by themselves (the Welcome Crate's notice, Daily Quests, the Weekly Cup) never open before the player's first
  finished game (`first-games.ts`: this device's count, `hunchess.gamesFinished`, or the account's `locker.welcome.games`), and after it at
  most one opens by itself per home visit (each mount of home); the others stay due for a later visit. The reward of a 50 v 50 you were cut from and left (Dec 26, [crowd.md](crowd.md)) takes its turn too. Taps (the Quests button, the
  Events card) always open theirs. e2e starts every context past the first games (`newPlayer: false`). Guard: `e2e/quests.spec.ts`,
  "a new player's first visits".
- **The first-time walkthrough** (`components/Walkthrough.tsx`, slides in `tutorial.ts`): 12 slides; each lights every visible
  `data-tour` element (a computer's side menu and home button both; PLAY's slide only PLAY since the side menu's Play became Home, Nov 22). A tap anywhere goes on, the box too (Dec 26). Only the last slide has OK and "Don't show me this again",
  ticked from the start since Dec 3, so OK closes it for good unless you untick it; Skip closes it for good too (the first-hour review;
  Settings' "Show the walkthrough again" brings it back). `?tour=1` reopens it. The last two slides (Jan 1) are cards
  in the middle, each with a picture (`components/WalkPictures.tsx`, no words in them): the Handbook, which lights the side menu's Handbook or, on a phone,
  Settings, and Play anywhere ([2027-01-01-walkthrough-cards.md](../decisions/2027-01-01-walkthrough-cards.md)). While it's open, the Welcome Crate's
  notice waits under it (`onOpenChange`, Nov 27). Decision: [2026-11-07-walkthrough-v2.md](../decisions/2026-11-07-walkthrough-v2.md).
  The light is measured in the walkthrough's own px (a tablet's page is moved or zoomed), and "Tap anywhere to continue" goes under the box when it's at the top ([2026-12-22-layout-windows.md](../decisions/2026-12-22-layout-windows.md)).
  As it closes, a new account has the tutorials' list by itself (tutorial.md, "New accounts", Jan 1).
  **It comes first (Eric, Dec 8; [2026-12-09-walkthrough-first.md](../decisions/2026-12-09-walkthrough-first.md)):** home knows it's due from its first draw
  (`walkthroughDue`, so `tourUp` is never late), and every pop-up that opens by itself waits under it: Daily Quests decides only once it closes
  (`useQuests`'s `wait`) and then opens if still due, in the same visit; the Weekly Cup and the Welcome Crate's notice as before, and your account's one-time notices (chat moderation's, points back, a chargeback) aren't drawn while it's up. It never opens over a
  pop-up already up (Daily Quests or the Cup opened by a tap or a link: its `held`); it shows once that closes. **Nor over an invite or a window you
  opened** (Dec 26, [decision](../decisions/2026-12-26-invite-first.md)): home's `inHand` is the tutorials' own check (`tutorialsHeld`), and every pop-up here that opens by itself asks it;
  the account's cards wait for an invite too (FrontFrame's `invited`). Guards: `e2e/signup.spec.ts`, "a friend who makes an account from an invite link"; `e2e/quests.spec.ts`, "not by itself over Play with friends". Guard: `e2e/walkthrough.spec.ts`,
  "Eric's window, 2000 × 1090 …" (the walkthrough alone, then the quests; the page never scrolls sideways on any slide).

- **Kill switches and the maintenance banner** ([ops.md](ops.md) "Kill switches"): a mode, Solo and Boss alone, or
  Squads resting disables its way in on the home screen with its line ("Squads is resting for a bit. Back soon.": under
  PLAY, in the Party sheet, in Play with friends, on the Boss raid screen under its choices); the boss menu hides a resting
  boss. `MAINTENANCE_BANNER` shows as a slim band over the top of every screen (✕ hides it until the message changes).
- **The landing page** shows where online play needs signing in (`onlineNeedsSignIn` from `/api/auth/config`) and
  you aren't signed in: sign in, or play as a guest (remembered on the device until an account signs in there, so signing out always ends
  here, at Sign in; a guest's home has a Sign in button in the card's corner: Jan 1). An invite link shows it
  even to a guest. `?nolanding` skips it (tests). Guests play only the first 3 bosses, for a 15-minute trial (Dec 14): every mode on home,
  its matching options and PLAY, Auto chess, Events, the ladder, quests, friends, the chat button, the town, the shop and the other bosses
  show greyed and open the sign-up prompt, and the trial's end takes the whole screen ([accounts.md](accounts.md), "What a guest may play").
  Its questions (`FAQ` in `Landing.tsx`) say what's true (Dec 3): what a guest plays (from `GUEST`), that coins are earned and can be
  bought (following `PAYMENTS.live`), and the emails we send (Settings' two switches, as the privacy policy says). Check: `landing.spec.ts`.
  Its box (Dec 24, [note](../decisions/2026-12-24-sign-up.md)): **Create your account** (Google; username, password, optional email; Play; the age and
  terms under it), "I already have an account" and "Email me a code" in its place, all the same height, an error in a line that's always there. On a phone the
  carousel shrinks so all of it fits (`--lp-rest`). Under 900 px tall the mode's name and the dots share one row and its sentence is for screen readers alone ([2026-12-25-bigger-board.md](../decisions/2026-12-25-bigger-board.md)). [accounts.md](accounts.md), "Making an account".
  An invite's heading gets smaller, then takes two lines, to stay in the box (`useFitLines`, Dec 26). Check: `landing.spec.ts`, "a friend's invite link".
  **The page (Dec 3; [-overhaul](../decisions/2026-12-03-landing-overhaul.md), [-one-way-in](../decisions/2026-12-03-landing-one-way-in.md), [-guest-quiet](../decisions/2026-12-03-landing-guest-quiet.md)):** the wordmark, the mode carousel, one sign-up box (a quiet "Play as a guest" inside it, `after`, that opens the guest pop-up first (Dec 15: only its "I understand" takes a guest in; Escape or a tap outside closes it and sends nothing: `screens/Landing.tsx`, the words in `GUEST_LINES.popup`); taps and sign-ups counted per day on `/admin/ops`, server `funnel.ts`), then Chess first, HunChess AntiCheat and Rank Protection on the tan ground, three points each and Read more to their Handbook headings (text: `handbook/chess-first.ts`), the links and the sound credit. A computer (from 900 px wide since Dec 22, so a small window shows a way in without scrolling): the 16:9 demo left, the wordmark level with its top and the sign-in under it, the promises just under the caption and never on the links and credit (`fitComputer` measures `--lp-top`, `--lp-lift`); no page scroll down to the height it needs (`--lp-h`, about 706 px at 1280 wide, 760 at 1024), and a shorter window scrolls the page, laid out as at that height (Dec 4, [-review-fixes](../decisions/2026-12-04-landing-review-fixes.md)). The sign-in box asks the age question when a way in is tapped on a device that hasn't answered, before anything is sent ([accounts.md](accounts.md), "The age gate"); the box keeps one size through every step, a too-young answer and a returning device's email boxes included (`landing.spec.ts`, "Sign in's age question …").
  **The carousel** (`landing-slides.ts`): 50 v 50, 1 v 1, Squads, Boss Battle, Chess Town, muted loops in the page's theme (`/media/landing/<id>-<theme>[-wide].*`: square on a phone, 16:9 on a computer), one blurb box; dots, a swipe, every `FRONT_DOOR.landingSlideMs` until a tap; only the slide on show loads, in view. A clip asked to play that hasn't started when its slide's time is up is dropped and the slides after it show stills (a slow connection), until a tap on a dot or a swipe. Remake: `scripts/reel/landing.config.ts` (`LP_WIDE=1` for a computer's), then `scripts/encode-landing.sh`.
- **Home** (built from the approved mockups in `docs/mockups/front-door/`; the RANKED row and the Boss raid card, Eric,
  Oct 16, [docs/decisions/2026-10-16-home-ranked-row-and-boss-raid.md](../decisions/2026-10-16-home-ranked-row-and-boss-raid.md)):
  - **The RANKED row:** a small "RANKED" label over three buttons, a radio group: **50 v 50** ("Crowd chess"), **1 v 1**
    ("Classic chess") and **Squads** ("8 squads of 4"). Home opens with **none picked** and PLAY dimmed: you tap the mode
    you want, then PLAY (Eric, Oct 18; [docs/decisions/2026-10-18-play-at-the-bottom.md](../decisions/2026-10-18-play-at-the-bottom.md)). The pick holds until the app is opened again
    (a reload), and `?mode=` picks one from a link. Classic still plays with `?mode=classic`. Under the row, **the panel**,
    always there (Eric, Oct 25: "the menu buttons should never be like invisible"): with none picked it shows 50 v 50's
    options greyed, none selected and none tappable (`aria-disabled`, the `idle` class; no "Tap a mode above to play"
    text). One box of one fixed size for every mode (Eric, Oct 18:
    "it should never change size";
    [docs/decisions/2026-10-18-home-steady-layout.md](../decisions/2026-10-18-home-steady-layout.md)), holding the
    pick's options or words (Nov 9, [2026-11-09-home-modes-options.md](../decisions/2026-11-09-home-modes-options.md)): 50 v 50's
    **Solo queue** (the public queue), **Party** (Nov 16, [decision](../decisions/2026-11-16-crowd-party.md): PLAY opens your party's queue screen, idle: your seat,
    up to 7 friends' (`CROWD_PARTY_MAX` = 8), "+" opens your friends sheet, "…" an invite out; the leader's Find match queues all
    into the public matchmaking on one team; members see "Waiting for <leader>" greyed; all seven friends in, the leader reads "Your party is full: tap Find match"; its connection down:
    "Connecting…", Find match and Cancel greyed; Find match greyed from the tap to the party's answer, and a link lost between, or no answer in 10 s, says "Your search didn't start" (Dec 30); signing out leaves the party, and any online game this page is in, waits for or only remembers, first, and the session ends only once those leaves are said (`partingsSaid`, 4 s at most); back and Leave leave; the screen stays through the fill; a reload goes back to it and its lobby; a search stopped with everyone
    away says so on top (`.fd-notice`, its X); `screens/CrowdParty.tsx`) and **Bots** (you and 99 bots in your
    browser: PLAY opens **the Bot level box**, [2026-11-09-home-modes-bot-level.md](../decisions/2026-11-09-home-modes-bot-level.md):
    My level, Very easy … Very hard, Random, each with its average; OK greyed until a pick, remembered on the device, `BOT_LEVELS`;
    `components/BotLevelBox.tsx`), each its title only (the line above PLAY says what each does), three equal buttons in the 44 px row (Bots off has no button since
    Nov 9; a stored "botsoff", a test's, still queues people only); Squads' **Solo queue**, **Party** ([squads.md](squads.md); Party
    opens the party sheet at once, and PLAY opens it again while Party is picked; its line "Queue with up to 3 friends") and **Bots**, greyed ("Soon") until its server part;
    for 1 v 1 (always people) your rank as the end page's row since Dec 13 (Eric: mockup B, "same component as the end screen's";
    `EndScreen.tsx` `RankBarRow`, [2026-12-13-home-rank-bar.md](../decisions/2026-12-13-home-rank-bar.md)): the emblem (48 px, its box
    there before your profile loads; none in placements) on the left, the division ("Gold II") and its bar in the rank's color beside it,
    "45 / 80 RP" (a top tier, or Radiant I past 80: the bar full and its RP; placements: "2 of 5 games"); from `ranked1v1Rank`, whole at
    320 px. "Win to climb, lose to drop" is gone (what 1 v 1 is, "Ranked chess vs one player near your level", is the line above PLAY). Then **the line above PLAY** (Oct 28, Eric: "swap the line
    of text below Play and put it above play") and PLAY. The line is exactly one line whatever it says, phone and computer (Nov 9,
    [2026-11-09-home-modes-hint-line.md](../decisions/2026-11-09-home-modes-hint-line.md): ellipsized if ever too long, every line
    written to fit 320 px), and never empty: "Tap a game mode to get started" with no mode picked; during a search it is that search's line, whatever is picked (Dec 24). The room it freed on a phone (16.9 px)
    went to the Other modes cards (72.9 px tall there, their foot where it was), PLAY and Chess Town rising by it. After the
    first pick no click on home moves or resizes anything (a mode, an option). The first pick wakes the greyed options (their default selected) and moves nothing: the
    panel was there from the first view (Oct 25; it used to come in with the first pick, Oct 24, which raised the RANKED
    row and the board). PLAY, the cards and the line stay put. 1 v 1's PLAY is
    `startRanked1v1()`: its queue at once, at `/1v1` ([ranked.md](ranked.md)); resting (`PAUSE_RANKED1V1`), PLAY is
    off with its line, as the other modes. Ranked's leave rules (L1, Nov 9; [ranked.md](ranked.md), "Leaving early"): a
    lockout greys 1 v 1's PLAY with its countdown in the line ("You left early: 1 v 1 opens in 4:32", one line from 320 px;
    `LeavesLine`, the only part drawn each second), PLAY back by itself as it ends; the delayed queue's line ("3 leaves in your
    last 20: +2 min queue") leaves PLAY on. Home's note slot (the `fd-notice`, a pop-up fixed under the header that pushes nothing, Eric, Nov 16; shown once, below) says "You left
    before the game started: −5 RP" after a dodge, or "Finish ranked games to clear your leaves." from 5 marks; another notice (a match
    that ended) goes first.
  - **Notices show once** (Eric, Jan 1; [2027-01-02-seen-once.md](../decisions/2027-01-02-seen-once.md); `seen-once.ts`, `useSeenOnce`): an information
    notice is seen for good by its X, or by `FRONT_DOOR.noticeSeenMs` (3 s) really on the screen (page visible, nothing over it). Nothing closes by itself:
    a seen one is gone when its screen is next drawn. Seen belongs to the event's id, never its words, kept on the device by account (the newest 60) or by the server's own mark.
    Not these: questions, errors, lines true now, a ban, a moderator's notice, a payment dispute. Tests: `test/seen-once.test.ts`, `e2e/home-ranked.spec.ts`.
  - **Searching while you browse** (Eric, Nov 10; [2026-11-10-search-on-home.md](../decisions/2026-11-10-search-on-home.md); `search.ts`, Home's `SearchRow`):
    a search on (1 v 1's, a 50 v 50 or Squads lobby stepped out of), the modes row keeps its box: a green ring, "Searching · 50 v 50", "Solo queue · 37 of
    100 in the lobby" (no "in the lobby" under 340 px), the time; the panel Cancel, Lobby, Start with bots (`searchSlots`), Cancel and bots asking in the
    same slots (the question not a button; Yes, No; back after `FRONT_DOOR.searchAskMs`). The rest greys (`fd-off`, `inert`); the top bar and card stay lit.
  - **Chess Town's button** (Eric, Oct 31 and Nov 1; it was the full-width Boss Arena card, Oct 26, "Party up and take on the bosses";
    [docs/decisions/2026-11-01-home-chess-town.md](../decisions/2026-11-01-home-chess-town.md)): right under PLAY, **exactly PLAY's size at
    every width** (`.fd-town` is in each of PLAY's size rules in `styles.css`: 97 px on a phone, 76 px on a computer, 60 px in a short
    window; the column's gap between them), opening the town square at `/town` (the same page the address opens; its back button is
    home). A little town scene fills it, playing its idle loop, with **CHESS TOWN** over it in big white letters with a dark outline
    (a bit above the middle, so the lower half of the picture shows) and the gold ring over the picture. **Two pictures, picked at random
    as the page loads, 50/50** (`pickTownPicture` in `home-art/town.ts`; `?town=A` or `?town=B` in the address forces one, for stills
    and tests: a drawing switch, ops.md): **A**, the skyline (the tower, the houses, the trees), and **B**, the square
    (the shops, the table with its two pawns, the lamps, a bird). **Three skies by the device's clock** (Nov 1,
    [docs/decisions/2026-11-01-chess-town-skies.md](../decisions/2026-11-01-chess-town-skies.md); `skyAt` and `pickSky` in `home-art/town.ts`,
    the hours in `TOWN_SKY_HOURS`; `?sky=day|dusk|night` forces one, `?night=1` is night): **day** 06:00 to 17:00 (a light-blue sky, the town in
    fuller colors, the windows unlit glass), **dusk** 17:00 to 19:00 (the pictures as drawn, the dusk sky), **night** 19:00 to 06:00 (a deep
    night-blue sky, the town darker and cooler, the windows and lamps lit warm, a dozen fixed stars and a glow round the lamp). The look is a
    palette swap of the same drawings (`townLook` in `home-art/looks.ts`: the same parts at the same places, the same idle loop; only the night
    adds loose pixels, on pixels that are empty in every frame), picked once as the page loads, so it never swaps while you look; the sky is
    `.fd-town[data-sky]` in `styles.css`. The same in the light and the dark theme.
    **Snowy while the town's snow is on** (Eric, Dec 17, [decision](../decisions/2026-12-17-home-town-snow.md)): the same `snowOn` as the street
    (settings.ts `SNOW`, Central time; `?snow=1|0`), read as the page loads (`TOWN_SNOW`, `data-snow`). `townLook(ch, sky, true)` turns the ground
    part to snow and caps each part's top under its outline (`snowCaps`; the lights, cloth, pieces, pawns and bird stay bare), tinted by the sky;
    `.fd-town[data-snow]::before` is the snowfall (one CSS layer sliding down, still under reduced motion). After the window, the plain looks.
    The scene (`Scene` in `home-art/Pic.tsx`, its math `sceneLayout` in `home-art/layout.ts`, unit-tested) is drawn on a canvas,
    nearest-neighbor, at the biggest whole-pixel scale whose height fits the button (3 css px an art pixel on a phone, 2 on a computer; B's
    plain last 3 rows are cut when the box is a little short), down on the button's foot and centered; where the button is wider than the
    picture a narrow gap is filled by the ground's last four columns repeating, a wide one (a computer) by the picture's own ends repeating, so the ground
    runs to the edge. It's drawn only when its frame changes (the loops are 4 to 5 frames a second, not every animation frame), still on
    the first frame under reduced motion. The side menu's **Chess Town** item opens the same page (the town has no side menu, so it
    never shows as the open page) with **the crest** (`arena-town-badge`, 40 px, its idle playing) as its icon in place of the crown;
    Boss Battle keeps the crown there. The crest isn't on the button.
  - **Other modes** (Oct 24, Eric: "a tiny text that says other modes, right below play"; Oct 26: three cards; Nov 1: two): an 11 px
    muted label under Chess Town's button (14 px under it on a phone), then the **Boss Battle**, **Auto chess** and **Events** cards side by
    side, a third wide each (`rd-pair rd-trio`; Eric, Oct 26 for the pair, Dec 3 for Events at the far right: [events.md](events.md)).
    Each card has its picture above its name, both centered, at the row's old height (56 px on a computer, 72.9 on a phone) and no ›;
    the short lines under the names ("Any boss, up to 3", "Build an army") went to make room (Dec 3). Events' picture is its chip: the
    countdown to the next Weekly Cup, or LIVE; its tap opens the Weekly Cup pop-up, which also opens by itself once per event's week
    ([events.md](events.md)). **Boss Battle's picture
    is the rotating boss faces** (Nov 1; from the old Boss Arena card: a still of one boss you can meet, turning to the next every 30 s
    (`FRONT_DOOR.bossCardMs`) with a 0.6 s fade (`bossCardFadeMs`), never the Hidden Boss or a resting boss, the card's size fixed; it
    waits while the app is hidden, and under reduced motion there's no fade (`BossCardFace` in `components/BossSelect.tsx`; test switch
    `?cardMs=`); the crown it had is gone from the card). **Auto chess's picture is the army** (Nov 1: `arena-auto-card`, 32 px, its idle
    playing; it was the board's white knight). Auto chess opens `/autochess`, as Settings' Testing row does, with its back button home.
    PLAY takes the room the shorter options and cards gave back (Oct 26, Eric: "the play button is too small", 64 px;
    Oct 28: "make the play button bigger with the space we gain"): **97 px on a phone** (label 44 px), **76 px on a computer** (label
    40 px), 60 px in a computer's short window, under 760 px tall (was 48; label 32 px), and Chess Town's button is the same: it replaced a
    64 px card with a PLAY-sized one, so where the page had no room left the two give it back together (Nov 1): **a phone under 700 px tall**
    has them 97 px down to 80 px (at 666 px and below; the page keeps fitting from 360 × 640 up with no scrolling), and **a computer
    window 761 to 811 px tall** has them 76 px down to 70 px (the live window's board keeps its size, 233 px at most). 1440 × 900 and
    390 × 844 are as before, and a short laptop (1280 × 720) is 60 px as before.
    The title is Archivo, not Archivo Black: that file's lowercase i has no dot, so "raid" read as "raId" (Oct 24). "Other modes" is
    centered over the cards.
  - **The pictures' source** (Nov 1): the four drawings (`arena-town-skyline`, `arena-town-square`, `arena-town-badge`, `arena-auto-card`,
    in `packages/app/src/home-art/`) are the API's drawings from `origin/claude/boss-art` (`scripts/boss-art/out/<name>/<name>.ts`, with
    each one's `summary.md` there), copied as drawn, only their two import lines changed; `home-art/Pic.tsx` plays them with the
    bosses' own `renderFrame`. A new picture is a drawing there, copied here the same way.
  - **The Solo Boss Mode card** (Eric, Oct 26; half width; "Boss Battle", "Any boss, up to 3" since Oct 29) opens the **Boss Battle
    screen**, the Boss raid screen's solo form (below). Its picture is the crown from the side menu's old Boss raid
    item, drawn large in the card's gold (`CrownArt` in `screens/Home.tsx`): a placeholder until Opus draws one.
  - **The Boss raid screen: a character select** (Eric, Oct 16;
    [docs/decisions/2026-10-16-boss-character-select.md](../decisions/2026-10-16-boss-character-select.md);
    `BossSelect`): tall slanted tiles at the top like a fighting game's select grid, one per boss you can meet, each its
    boss's figure on a color of its own, all the same size with a small gap, six to a row on a phone (two rows on a wide computer, Nov 2:
    [docs/decisions/2026-11-02-boss-select-rows.md]), see also
    [docs/decisions/2026-10-23-boss-select-sf.md](../decisions/2026-10-23-boss-select-sf.md)), the Hidden Boss's dark
    and locked, and "?" for a random boss. **Beaten bosses** (from GET /api/tower's `beaten`, server `boss-marks.ts`;
    [decision](../decisions/2026-12-03-boss-marks.md)): each tile's title says it in words ("Beaten on Hard", "Beaten", "Not beaten yet":
    `markLabel`), and the picked boss's platform wears a small green ribbon across the left of its top face (Eric, Dec 4:
    `BossRibbon.tsx`, `.bs-ribbon`, drawn in the platform's own box so nothing moves; it replaced the tiles' round marks) at the picked
    difficulty when you've beaten him alone on it or a harder one, and on every difficulty for a win with no difficulty kept (`ribbonAt`
    in `unlocks.ts`; [decision](../decisions/2026-12-04-boss-ribbon.md); guard: `e2e/boss-select.spec.ts`, "a boss you've beaten wears a
    green ribbon"). A locked card shows neither the ribbon nor "Beaten" (Santa's held or voided dungeon win, Dec 21:
    [decision](../decisions/2026-12-21-santa-playable-review-fixes.md)). Boss alone's menu keeps a round mark on each portrait's corner (`BossMark.tsx`: the difficulty's color once beaten
    alone on it, gold beaten another way, a greyed ring until then). The difficulty's name sits centered between its two arrows in one
    width for every level (`.bs-level`, 6.2em; Dec 4). Under them a stage (the 1 v 1 stage's
    platform) with the picked boss in its idle, its name and its strength against you: skulls and Boss alone's level at
    your difficulty ("💀 Rating 1800 · Hard": the Maia rating it plays at, Oct 18; the difficulty named unless it's Normal), the same number Boss alone's menu
    shows, worked out by one function (`bossAloneElo`) and following the menu's difficulty as it changes. One number per
    boss: the raids show none
    ([docs/decisions/2026-10-17-boss-sheet-fit.md](../decisions/2026-10-17-boss-sheet-fit.md)). A tap drops the boss on,
    plays its sound once and says one of its lines (the boss section, [bosses.md](bosses.md)). Under the stage the ways
    to play. **Boss Battle** (Oct 26 as Solo Boss Mode; the home card and the side menu's item) shows **START** (Oct 29; it was the Boss alone button); the full
    screen (`?mode=raid`, the test link, titled "Boss Battle" too since Nov 10) shows every choice below, as before, until the raids move to
    Chess Town's Colosseum. Each choice goes through its flow: **Join a Boss Battle** and **People only** (the raid's queues, always a random boss:
    "Random boss · …"), **Play with bots** (a Solo raid against the boss picked), **Boss alone** (its menu: the
    difficulty and the boss picked; a phone's sheet at the foot under 600 px wide, a dialog in the middle with room all
    round from 600 px at any height, its rows scrolling inside so it always fits) and **Play with friends** (a raid made
    for the boss picked: the lobby's `bossPicked`; or join one by code). With the Hidden Boss picked every choice is
    locked (grayed out, a small lock). The pick is kept on the device (`brc.bossId`; the Hidden Boss never). A resting
    part disables its choices with its line under them; a resting boss has no tile (a pick of one reads as random).
    While a 1 v 1 search runs, a choice asks "Leave the 1 v 1 queue?" first (App's `leavingDuelFirst`).
  - **`/bosses`** (unlisted, not admin-gated; Eric's shortcut): opens the solo boss picker at once ("Choose your boss":
    every boss you can meet and a random one, and for an admin the Hidden Boss after them; the difficulty), over home.
  - Your icon (no coins at the top: the shop shows them, Eric, Oct 18; the profile's coins pill went Nov 17), and the live line ("1,234 games played today"; the online count hidden by `LIVE_LINE.showOnline`, Eric, Nov 28, which follows `PLAYER_COUNTS.show`) with the typical
  - **On a game's screen** (Nov 1, Eric: "the side menu… on the desktop still"; docs/decisions/2026-11-01-game-screens-computer.md):
    a computer with a mouse has the same side menu beside every game screen from 1024 px, where home's frame starts (`GameFrame`, `GAME_MENU`, `game-frame.css`; 900 to 1023 has none, as home: Dec 17, [decision](../decisions/2026-12-17-crowd-match-layout.md)): 232 px with labels
    wherever the board keeps its size (Eric's order, Nov 25 round 2, [decision](../decisions/2026-11-25-menu-labels-2.md): the board never
    shrinks for the menu; the labels show; the column beside the board narrows first, to its least, 280 px; icons only where the board would
    still shrink). The frame tries them and keeps them where the board is the same size inside its column (`useMenuLabels`), at every width;
    a page without a board, from 1800 px. Eric's laptop, 1536 × 730: labels on every game screen. The chat beside the board keeps its emoji
    in one row at any width (`game-frame.css`), so the narrower column costs it no row. Elsewhere icons only (labels as tooltips). An item leaves the match through the gear's own Resign or Leave confirm,
    then goes to its page. The confirm's words and what it does are worked out together at each draw (App.tsx `sideExits`), so it follows a game that begins, moves on or ends while it's open. A phone and a touch tablet have none. The frame is always the window's width (Dec 21), so the menu
    stays put through cuts and end pages, and a narrower page is centered beside it. Not the 1 v 1's: its frame is as wide as its
    screen, so the board's two gaps are equal (Eric's column rule).
- **The screen stays awake** (Eric, Dec 4; [decision](../decisions/2026-12-11-screen-wake-lock.md)) in any queue (its screen or stepped
  out of it), a lobby waiting to start (a party on its own screen too since Dec 15: Squads' party sheet, the Boss Battle screen with your
  party, 50 v 50's party screen; [decision](../decisions/2026-12-15-wake-lock-parties.md)), and any match or game played or watched, its
  result too until you leave it; it sleeps as usual everywhere else. One check in App.tsx (`useWakeLock`, `wake-lock.ts`); no Wake Lock API or a refused request: nothing happens.
    wait above PLAY. The shop, your profile and Play with friends are in a phone's top bar and a computer's side menu,
    not on home's column (Eric, Oct 18; [docs/decisions/2026-10-18-play-at-the-bottom.md](../decisions/2026-10-18-play-at-the-bottom.md)).
  - **Play with friends** (the friends page's **Private lobby**, a computer's side menu): **Get friend code** makes a
    lobby in the row's pick (50 v 50 if none, or with 1 v 1 or Squads picked) and copies its invite link as it opens
    (the lobby screen says "Invite link copied: paste it to your friends"; its players are in a box of
    one size that scrolls, so nobody joining moves the chat or Start, Dec 30); join one by its code; **Your friends ›**
    (with "N new") opens the friends list. The full Boss raid screen's Play with friends makes a raid, as before (the
    Boss Battle form has none).
  - **The rank line under your name** (Oct 28, Eric: "get rid of the novice weighty … we're going with the new ranking
    system"): your ranked 1 v 1 rank, or with 50 v 50 or Squads picked that mode's own, its name first ("50 v 50 · Gold II – 45"; R2, Dec 5,
    `homeModeRankLine`, from `/api/me`'s `crowdRank` and `squadsRank`; 1 v 1's while that mode's rank isn't recorded). With a mode picked,
    its own leaves warn as 1 v 1's do: the line above PLAY says how many more lock it, then counts the lock down with PLAY greyed
    (`modeLeavesLine`, `/api/me`'s `modeLeaves`), and home's note says "Finish 50 v 50 matches to clear your leaves." (`modeLeavesNote`).
    In a ranked lobby the match menu's Resign confirm says what leaving costs that mode's rank (`modeLeaveCost`; ranked.md, "Mode ranks").
    1 v 1's (`RankLine`, `homeRankLine()` in `ranked.ts`): the tier and division in the tier's
    color, then the RP ("Gold III – 45"), "Placement 2/5", or "Unranked" before your first ranked game (a blank line of the
    same height while your account loads). No rating rank's name: `RATING_RANKS` is retired
    ([2026-10-28-ranked-tiers.md](../decisions/2026-10-28-ranked-tiers.md)).
  - **An admin's test rank** (Oct 28: `?rank=gold-3`, only where `testSwitchesAllowed()`) shows in the rank line; a player sees their real
    rank. **Your level** (real since Nov 9; [2026-11-09-xp-box.md](../decisions/2026-11-09-xp-box.md)): a thin **green ring** round your
    icon, filled clockwise from the top to your share of the level, and a tiny **"LVL 7"** above it (`LevelRing` in `components/FrontDoor.tsx`,
    from `/api/me`'s `xp`), for everyone who can earn XP (signed in, or anyone where sign-in isn't set up). Both are drawn outside the
    icon's box and take no room, so home is the same size and shape with or without them.
  - **Your ride on home** (Eric, Nov 1: he equipped Riding Chirp and "it doesn't show on the main page on desktop"): the big pawn on
    your card, your ring (a phone's top bar) and the side menu's Profile item ride the ride you wear
    (`DressedPawn`'s `ride`, as the inventory's preview and the profiles do; [2026-10-31-rides.md](../decisions/2026-10-31-rides.md)), its
    idle playing, fitted into the same box so nothing grows or moves; its hop (every 30 s) carries the pawn and its ride together.
    The same big pawn on a computer's queue screen rides too (it's the same card). Not your pawn in the queue's and Squads' small cards or a match's screens (still the pawn alone).
  - A screen that replaces home (a phone's queue, the Boss raid screen, home again) starts at its top. A match's Home
    and a closed lobby's note land on home itself; Cancel in a raid's queue goes back to the Boss raid screen (the full one).
  - **Phone:** a top bar (the logo, a **chat** button where the pawn was (Nov 11: the global chat as a full-screen sheet over home, `components/ChatSheet.tsx`; [decision](../decisions/2026-11-11-home-chat-profile.md)), the shop, **Friends** (with a count
    of requests and invites), then a gear that opens Settings in one tap (Nov 9: the icons a size bigger; Nov 10: Quests, the shop, Friends and the gear plain outlines in the text color, no fill, [decision](../decisions/2026-11-10-quick-fixes.md); the profile is the shop's square showing only your pawn's face, still: [decision](../decisions/2026-11-09-topbar-color.md)); a computer's are its side menu's, so none is
    there; [docs/decisions/2026-10-17-phone-settings-gear.md](../decisions/2026-10-17-phone-settings-gear.md),
    [docs/decisions/2026-10-18-play-at-the-bottom.md](../decisions/2026-10-18-play-at-the-bottom.md)), then one column: your card, the RANKED row, its panel, the line
    above PLAY and PLAY (Oct 28), then Chess Town's button (PLAY's size), then Other modes with Boss Battle and Auto chess side by side, at the bottom. Your pawn's card takes the room
    left: your tag (icon, name, "Gold III – 45"; an admin's test version below) centered above your pawn's head, the pawn 75% bigger than before
    (170 × 154 → up to 298 × 270) and sized to the room the tag leaves (Oct 24). On a short card (under 190 px tall: a
    640 px phone, or a 740 px one (measured at 320, 375 and 430 px wide), since the options panel is there from the first view, Oct 25)
    the tag stands beside the pawn instead, as it did when the room was short (Oct 18), so home fits with no scrolling
    from 360×640 up in every mode. At 320×568 home fits too, with a small pawn (about 51 px).
    ([docs/decisions/2026-10-18-phone-home-fits.md](../decisions/2026-10-18-phone-home-fits.md)). Big tap targets, no
    sideways scroll at 320–430 px; on a short card (beside the pawn) your name wraps, up to three lines, over 10 letters smaller, and shows whole, the tag
    centered (Dec 2, [2026-12-02-layout-fixes.md](../decisions/2026-12-02-layout-fixes.md)); on a tall card it's one line and ellipsizes.
  - **Your profile:** "View profile" is a line of your tag, under your rank and lined up with it (Eric, Dec 24, [2026-12-24-home-card-tutorial-button.md](../decisions/2026-12-24-home-card-tutorial-button.md)); `e2e/home-layout.spec.ts`. Beside the pawn (cards under 190 px) the rank line leaves out the mode's name. Under a hat that reaches the top of its box (`hatAtCap`, Items.tsx) a phone's pawn is 7 px smaller, so the tip clears it (Dec 24).
  - **The gold Tutorial button** fills the card's bottom right corner, smaller on cards under 150 px, and isn't on a search's small card (tutorial.md). It must stay clear of the widest rides: the Howdah and the train on a 430 px phone.
  - **Portrait (Nov 11, Eric: rotation off on phones):** a phone held sideways (landscape, 500 px high or less, a touch screen: a computer window as short keeps the game since Dec 17) is covered by `#rotate-lock` in `index.html`; the installed app is locked by its manifest, and `main.tsx` asks `screen.orientation.lock` where a browser allows it.
  - **An upright tablet (Dec 2, Eric: "the same as mobile"):** a touch screen taller than wide is never a computer, whatever its width
    (`src/media.ts`, run over every stylesheet by `vite.config.ts` and by `useMedia`): no side menu, the phone's home and pages in their
    560 px column, a game's screens at the full width. A tablet on its side takes the laptop's layout (below). The phone's pages are zoomed up
    (Dec 2, Eric: "the same as mobile", just bigger, "not edge to edge"; `styles.css`, `--tz`): the front door's column (every page and
    its pop-ups), sign-in and the end screens with no board, to about 75% of the window's width (1.37 at 1024 × 1366), less where the
    height is the limit; the window's size (`--win-w`, `--win-h`, in px) is divided back by the zoom inside. For Safari (Dec 24) a length in
    `tan(atan2())` goes through `--len-a` or `--len-b`, and `zoom-rects.ts` gives a zoomed box as it's drawn. Check: `landing.spec.ts`, "demo loop", at 1024 × 1366.
    [2026-12-02-tablet-portrait.md](../decisions/2026-12-02-tablet-portrait.md).
  - **A tablet on its side (Dec 8, Eric, Dec 7: at 1024 × 768 the bosses were "just no good"; "reuse the same dimensions that we do for a
    normal laptop"):** the laptop's layout, scaled to fit. A touch screen with no hover (`pointer: coarse`, `hover: none`), wider than tall,
    whose screen's short side is at least `BOSS_CHECK.tabletSide` and long side under `TABLET_ACROSS.width` (1366, the laptop key size;
    settings.ts) lays the page out 1366 px wide: `src/tablet-across.ts`, imported first by `main.tsx`, sets the viewport meta
    (`width=1366`), and the browser scales the page to the screen, so every stylesheet and size the code reads sees a laptop-wide window
    (1366 × 1024 at 1024 × 768, 1366 × 949 at 1180 × 820). The computer's frame asks for a mouse, so `src/media.ts` lets a query that
    needs a computer's width and a mouse also hold on a touch screen on its side at least 1366 wide (a 12.9-inch iPad too); the town's
    hints still say "Tap". Turned upright it goes back to `width=device-width`; it checks again on every resize too (a foldable opened; Dec 13), so the `.tablet-across` frame never outlives the tablet. Phones (sideways too:
    `#rotate-lock`), upright tablets and computers never change. What asks for a real mouse (`REAL_MOUSE`, `(any-hover: hover)`: the
    live window and the wide home from 1280 px built around it) is left as written, so the tablet's home is the 1024 to 1279 px one, with
    no live window and nothing fetched. The key-sizes sheet's "tablet across" cell gets it from its touch emulation.
    Since Dec 13 the page is also the laptop's 768 px tall (Eric: "the laptop's screen exactly, with bars above and below"): `<html
    class="tablet-across">`, `--app-h` 768 px, the page 768 px tall, centered by a transform on `<html>` (the containing block of everything fixed; the body scrolls inside it, so a window opened down a page stays on the screen, Dec 22),
    black bars above and below ([2026-12-13-tablet-across-bars.md](../decisions/2026-12-13-tablet-across-bars.md)). The class waits until the page really is
    1366 px wide: the browser of a computer with touch and no mouse (a Windows tablet without its keyboard) ignores the viewport tag, so its window keeps its own size (Dec 23).
    Home fits that frame with no scrolling (Dec 18): in the 1024 to 1279 px home everything but your pawn takes 631 px of height, so under
    901 px the pawn gives back what's missing (down to 120 px wide), read from `--app-h` (the tablet's media queries see 1025 px). A
    1024 to 1279 px window under 901 px tall fits the same way. [2026-12-18-tablet-across-home-fits.md](../decisions/2026-12-18-tablet-across-home-fits.md).
    Test: `test/tablet-across.test.ts`. [2026-12-08-tablet-across-laptop.md](../decisions/2026-12-08-tablet-across-laptop.md).
  - **Computer** (1024 px+): a side menu (from the top: **Main menu**, Eric, Nov 22: it was Play, then briefly Home, which clashed with the results screen's Home button; Chess Town, Boss Battle, Play with friends, Ladder, Events (Dec 3: the Weekly Cup's page, [events.md](events.md)), Daily Quests, Shop & crates, **Inventory** (Dec 30: the shop's page on its Inventory tab, lit there, Shop & crates on the other three; [decision](../decisions/2026-12-30-inventory.md)), Profile, and Settings at the bottom; its rows 40 px in a window up to 750 px high; in
    Chess Town the middle six open over the town, and Events asks to leave it first: [town-square.md](town-square.md)), the play column in the center in the phone's order (Eric, Oct 18): the RANKED
    row, its panel, the line above PLAY and PLAY (Oct 28), then Chess Town's button (PLAY's size), then Other modes with Boss Battle, Auto chess and Events side by side (a little shorter) at the
    bottom; the right column (Nov 7, Eric's mockup; the same place on every framed page: a 62 px slot, TOWN and its tools in the
    town; FRIENDS ›; the live line; the global chat, [chat.md](chat.md)). The pawn hops on a computer too (Oct 24: the hop was phone-only). Nov 11: no pawn or chat button in the top area on a computer.
    From 1280 px the play column starts with the **live window**: while a Weekly Cup runs, its board 1 ("Weekly Cup · Round N of M",
    the final round said so; Dec 3, [events.md](events.md)); otherwise the featured real match (a matchmade one, most
    people, then newest) or, when none runs, bot-match replays played on a shared clock cycle so everyone sees the same
    moment (`LIVE_WINDOW`; replays in `packages/app/public/replays/crowd-bots.json`, never fetched on phones).
    A computer's only (`LIVE_WINDOW_MEDIA`: 1280 px wide, 600 px tall, a mouse; never mounted on a phone or tablet)
    and always silent, whatever the sound setting (its board is `silent`; Eric, Oct 12).
    A test switch, `/api/live?watch=CODE`, puts that lobby's match alone in the window (an e2e's own: another spec's on the shared
    server would take it, Nov 18, [the note](../decisions/2026-11-18-live-window-watch.md)).
- **The live line** is GET `/api/live`: polled every `FRONT_DOOR.livePollMs` while a front-door screen shows it, every
  `heartbeatMs` elsewhere (a match), never while the tab is hidden; a request with no answer is given up after `liveTimeoutMs` (10 s,
  Nov 11: one that never answered stopped every later one, and the chats riding on it). The same request says you're here. Online = seen
  within `onlineWindowMs`. The numbers come from the live hub (see [ops.md](ops.md)). Squads' lobbies report to the
  hub too (Oct 15) but stay off this line: they count for the overload limit and the ops health view only.
  **Games played today** (Eric, Nov 28, [decision](../decisions/2026-11-28-games-today.md)): the line is "● 34 online · 1,234 games
  played today"; below `LIVE_LINE.minGames` (50) games the count gives way to "● You can start a game any time" in the same box (Dec 3,
  the first-hour review: "0 games played today" said nobody was here; `LIVE_FEW_GAMES`; guard: `e2e/front-door.spec.ts`, the first test) (FrontDoor's `LiveLine`, the computer column's `.rc-online`; `liveLineParts` in `live.ts`), one line always (ellipsized
  if ever too long). The number is every match recorded in the last `GAMES_TODAY.windowHours` (24, rolling), counted from D1 by the
  hub at most every `GAMES_TODAY.refreshMinutes` (5) and kept in memory (server `live.ts` `gamesPlayed`/`gamesToday`), by time through
  `results_played` (Dec 4: before, a scan of every result); "matches running" and "in queue" left the line (still in `/api/live`).
- **The queue screen:** the lobby's seats fill on screen (people, then bots popping in after the fill time), the wait
  so far, "Switch to Default" in Bots off. The match starts in place. On a phone under 800 px tall the seats are 4:3, so the lobby's chat
  is on screen without scrolling (Dec 2, [2026-12-02-layout-fixes.md](../decisions/2026-12-02-layout-fixes.md)). There the chat is a fixed
  124 px, the gaps 8 px and the grid no wider than the height left; a computer's small card has "View profile ›" on its own line
  (Dec 17, [decision](../decisions/2026-12-17-crowd-queue-chat-fit.md)). A tablet on its side has no small card: the chat takes its column (Dec 22), and a lobby with no chat (Squads) the whole width. In a 1024 to 1279 px window the chat is beside the seats, in their row.
- **Player counts hidden** (Eric, Nov 29, [decision](../decisions/2026-11-29-hide-player-counts.md)): `PLAYER_COUNTS.show` (settings.ts, off) hides every count of how
  many players there are (the ladder's total, home's online count, the Colosseum's viewers); `true` brings them all back. The server still sends them.
- **The season ladder** (`/ladder`, Nov 25, [decision](../decisions/2026-11-25-ladder.md); server: [ranked.md](ranked.md)): home's **LADDER ›** (end of the RANKED label, out of the flow), the side menu's **Ladder** (over the town in Chess Town). Tabs in the RANKED row's order, each mode its own ladder since R2 (Dec 5,
  [decision](../decisions/2026-12-05-mode-ranks-screens.md)): it opens on `?mode=` (50v50, 1v1 or squads; kept on /ladder, `front-steps.ts`), else
  home's pick, else 1 v 1 (`firstLadderMode`), Back from a profile on the tab it came from; a mode's columns are 1st places of matches (and Matches, 1st % on a computer); its season line just "SEASON 1" (the "N ranked players" after it hidden by `PLAYER_COUNTS.show`, Nov 29); the top `LADDER.size` (200) in one scroll; your row always pinned (your place, placements, or Sign in); greyed rows
  while it loads; a row opens that profile (yours as others see it), whose own Back (`profile-nav.ts` `profileBack`) returns to the same place in the list (`ladder.ts`
  `cameBack`; the answer kept a minute, then asked again). Your own row in the list is the server's (fresh). Tests: `test/ladder.test.ts`, `home-ranked.spec.ts`.
  - W – L is 14 px, then 12 and 11 as its digits grow (`.long`, `.longest`), so four digits each way clear the rank's emblem (Dec 22).
- **Profiles** ([docs/decisions/2026-10-28-public-profile.md](../decisions/2026-10-28-public-profile.md), [2026-10-29-public-profile-fit.md](../decisions/2026-10-29-public-profile-fit.md)). Two screens:
  - **The public profile** (`screens/PublicProfile.tsx`, Eric's mockup of Oct 28): the one page every player has, the same for every
    viewer, opened by a tap on another player's name or face anywhere (`PlayerName`, the queue's pawns, the town card, a lobby; the
    address `/profile/<id>`). Back, "Player Profile", ••• (Block, Report); their dressed pawn in a circle over their icon (blurred and
    faded; the theme's light yellow with the default pawn) with a green dot while they're online; their name; "Online now · Joined
    Oct 2026" (or "Last seen 2h ago · …", or just "Joined …" if they hide it); "Level 7" (everyone's, from their XP, since Nov 9; the line is there while the page loads),
    and under it "Battle Tower: best solo floor 12 · best squad floor 30" (Dec 4, `towerBests`, `TowerBests` in `ProfileParts.tsx`: two lines on a phone,
    one on the wide page, a dash for none or if banned or boss-flagged; on your own profile's card too); **Challenge** (today's invite) and **Add Friend** (today's request), and under them **Trade** (Dec 16, friend trades: only where trading
    is open to you, the switch or an admin while it's off; greyed until you're friends; its count of their trades waiting for you; it opens the
    trade page over the profile: [shop.md](shop.md), "Friend trades"), all greyed on your
    own page, for a guest, while loading and for someone you blocked. **Yours alone** (Dec 30, [your two pages](../decisions/2026-12-30-rank-tap-profile-tab.md)):
    no •••; in its place a gold tab out of the top card (a phone's, off the screen's edge), "Viewing public profile", and under it **View private profile**,
    your own page: one step back if you came from it, as View public profile there is (`turnProfile`, front-steps.ts). Then three cards: **Ranked Standing** (1v1 / 50 v 50 /
    Squads menu, "Season 1": the mode's emblem, tier and division, RP, peak rank, then 1 v 1's win rate, W / L and win streak, or 50 v 50's and
    Squads' matches, 1st places and "1st %" (their share, the ladder's word; R2, Dec 5: `crowdRank`, `squadsRank`, `modeStats`); "Placement 2/5", "Unranked", "Banned" and
    "Not ranked right now" (a mode's rank resting) in the same room), **Recent Matches** (the last five games in any mode, a ranked 1 v 1's,
    50 v 50's or Squads' RP change; "View all" opens today's list; a Hidden Boss fight's row, titled "Hidden Boss", shows his three forms' faces in the RP's place,
    the beaten ones grayed: `RecluseForms` in `ProfileParts.tsx`, `recluseFormsShown`, the final form's face `FINAL_FORM` in portraits.gen.ts; View all's rows the same, "Hidden Boss" with no "unranked", 20 px faces, one line at 360) and **Equipped Cosmetics** (one row of compact tiles, three or four, each a picture, name, "<Slot> · <colors>" and a rarity pill; "View all" opens each
    item's purity and Shiny). One column on a phone; from 744 px wide two (header, Ranked beside Recent, Cosmetics). Nothing private: no
    email, sign-in method, age, the hidden 1 v 1 rating or fair-play details; the icon is public since Oct 28. Its words are in
    `public-profile.ts` (tested), its styles `public-profile.css`. **Every size and space is Eric's mockup's, measured from the image**
    (Oct 29, [the fit decision](../decisions/2026-10-29-public-profile-fit.md): its tables hold every padding and gap; a change to the page
    keeps them, and a number is never set by eye). Nothing hidden, nothing shifts: it loads as the same markup on gray bars, the Ranked
    card is one height in every mode, every list keeps its room, and a note is a toast over the page's bottom.
  - **Your own profile** (`screens/PlayerProfile.tsx`, from your own pawn; what a profile showed before the public one, Oct 28):
    your 1 v 1 rank's pill once you've played a ranked game (Oct 28: the rank shown everywhere), "Rating 1612" (the crowd
    rating's number, no rank name) and "Top N%" (once `percentileMinPlayers` have ratings; up to `percentileKeepMs` old from `percentileKeepFrom` of them), your coins, Edit name & icon, inventory,
    Friends, the rating chart, stats (Crowd, Boss raid), "Boss tiers beaten" (online raids only: a solo win is the browser's word),
    recent matches, what you wear, a "1 V 1" section (your rank, tier, division and RP, or "Placement N/5", and your record), Quick
    chat, Settings; **View public profile** at its top opens yours as others see it. Your rank on both pages and on home's card opens the Ranks
    pop-up (`RankTap`, [ranked.md](ranked.md)). A bot or someone with no account gets a card
    that says so.
- **Ranked 1 v 1's way in** ([ranked.md](ranked.md)): `/1v1` queues in one tap; the home screen's button (not built
  yet) calls `startRanked1v1()` (`packages/app/src/duel.ts`) and shows `ranked1v1Label()` (`packages/app/src/ranked.ts`:
  the rank's label from the profile, null until it loads). The first-time pawn-vote hint is `VoteHint`
  (`components/VoteHint.tsx`, once per device: `brc.voteHintSeen`), for every pawn vote to use.
- **Friends** (Oct 15; [docs/decisions/2026-10-15-friends-and-invites.md](../decisions/2026-10-15-friends-and-invites.md); the rules and data on [accounts.md](accounts.md)):
  - **Visit** (Jan 1, [decision](../decisions/2027-01-01-visit-a-friend.md)): by Invite on an online friend's row on the friends page, greyed
    until they're in Chess Town and you're free (`InviteHost.canVisit`). It asks where they are as you tap, the list loading or not ([Jan 2](../decisions/2027-01-02-visit-asks-now.md); `/api/friends/online`'s `at`, from the town's beats) and
    opens the town with you beside them (`Stand.beside`, `besideStand` in `town/world.ts`). From the town, a computer's "FRIENDS ›" asks "Leave Chess Town?" first, as every way out does. Guard: `e2e/friends.spec.ts`, "Visit".
  - **The friends page** (`/friends`, `screens/Friends.tsx`; Eric, Nov 11, [decision](../decisions/2026-11-11-friends-page.md): it replaced the Nov 9
    pop-up): Back, a search box (names starting with what's typed, any case, from 2 characters, 250 ms after typing stops: `GET /api/friends/search`,
    public fields only, banned, test accounts, closed accounts (seen as deleted ones, Dec 2) and, where sign-in is set up, guests left out; its own rate limit), the results in a fixed-size box over
    the page (icon, name, level; a tap opens their profile, where Add Friend is), **Private lobby** ("Make one or join with a code": Play with friends'
    sheet), **Online** (each with what they're doing: the app's live line says `?doing=`, core's `ACTIVITIES`,
    kept in the live hub's memory beside "in a match"; Invite) and **Offline** ("Last online 2h ago", Invite greyed), then invites and friend
    requests when any (under the lists, so nothing above them moves when they arrive: fix round, Nov 11; requests already waiting as the
    page opens are on top of the lists, Dec 24), then "Requests sent and blocked ›"
    (Cancel, Unblock) and Settings. The query and hash stay on the address in and out of `/friends` and a profile opened from it (test switches, links). The page watches the live line (`watchLive`) while open: its inbox count is how a new request or invite reaches the list. The search reads
    `users_name`, or `users_name_account` (partial: signed-in accounts only, its WHERE the search's own text) where sign-in is set up, ordered by
    the name alone so LIMIT stops after six rows (never every guest named "Player").
  - **Known staleness (accepted):** `doing` can be a moment stale across Worker instances: two instances' batches can reach the hub out of order
    (the town, then home from another instance flushed first), and the list shows the older activity until the next 30 s heartbeat. Same as
    `busy` today (`presence.ts`, `live.ts`); not worth ordering the batches.
  - **Where:** a phone's way in is **Friends** in home's top bar (the page above), or Friends on your own
    profile, each with the count of requests and invites (Eric, Oct 18: home's line above the live line is gone,
    [docs/decisions/2026-10-18-play-at-the-bottom.md](../decisions/2026-10-18-play-at-the-bottom.md)); a computer's right column has "FRIENDS ›" (Nov 7: the list and its Invite buttons went with Eric's mockup; requests' count
    beside it). Both open the friends page.
  - **Someone's profile:** Add friend (or Cancel request, Accept friend, Remove friend), Invite to play, Block and
    Report; Remove and Block ask for a second tap. Blocked: Unblock and Report only.
  - **Inviting:** to your private lobby while it waits, or your Squads party; at the front door with neither, the
    server is asked whether they'd take an invite, then a lobby (or, with Squads picked, a party) is made in the home
    screen's mode and they're invited into it. Not during a match, a 1 v 1 too (Dec 23): Challenge is greyed. Nor over a 50 v 50 party that
    hasn't answered yet or is searching (Dec 26, [decision](../decisions/2026-12-26-invite-waits-for-the-party.md)): its sheet's Invite is greyed. A lobby and a party have "Invite friends" (a sheet
    of your friends) under their link.
  - **A new invite or friend request** shows in one small box at the top right of a front-door page (never over a match or the queue;
    Eric, Nov 16; requests too since Dec 17, [decision](../decisions/2026-12-17-friend-notices.md)), on top, pushing nothing, for
    `FRIENDS.toastMs`: "<Name> invited you" over "to a Crowd lobby" (or "to play Auto chess": [autochess.md](autochess.md)), or "<Name> wants to be friends" over "Friend request"; Decline and
    Accept (into the lobby or party, off your list; or friends). A phone's is under its top bar, the town's included; a computer's is in
    the right column under FRIENDS › and the live line. One at a time, invites first; a new invite takes a request's place at once. None
    shows on the friends page: its list has them with their buttons, so they count as seen there (`noticesSeen`).
  - **Your request accepted** (Dec 18, [decision](../decisions/2026-12-18-friend-accepted-toast.md)) shows in the same box: "<Name>
    accepted" over "your friend request", with Close and Invite (to your game; greyed where there's nothing to invite to, and what it did
    takes the second line's place). The app sees it happen (a request in its `sent` list is a friend in the next load), so it shows only
    to an app that had the request open: one accepted while the app was closed is in the list alone, and nothing is stored for it. It
    comes after any invite or request, a new invite takes its place at once, and it doesn't show for someone no longer a friend. A
    phone's home asks for news every 5 s; its other pages hear it with the 30 s heartbeat, about a minute at most. Scene
    `friend-accepted`.
  - **A friends list load older than an action is dropped** (Dec 17, `friends.ts` `acted`): a load already out when a setting is saved
    or a request answered is asked for again, so it can't turn the new setting back ([2026-12-17-friends-load-race.md](../decisions/2026-12-17-friends-load-race.md)).
  - **Settings → Friends:** **Do Not Disturb (Streamer mode)** first (Dec 3), then "Invites from" (Everyone, Friends, No one) and
    "Show when I'm online". Do Not Disturb: no invites or friend requests reach you, nor show, earlier ones too; senders get the
    "No one" words. While it's on, every join code of a private lobby or party you're in (the lobby's heading and big code, the
    Squads and Boss Battle party sheets' code and link, the join sheet's heading) shows as dots until tapped, one tap showing that
    code everywhere and another hiding it; the dots and the code share one cell, so nothing moves. Copy and share still give the
    real link. `components/JoinCode.tsx`; docs/decisions/2026-12-03-streamer-mode.md.
  - **Fresh:** the list loads with your account and again when the live line's `inbox` grows (something new arrived
    for you). While a list is on screen (the phone's line, the computer's panel, the friends list, Invite friends) and
    you have a friend who shows when they're online, who's online in it refreshes every `FRIENDS.refreshMs`
    (`/api/friends/online`: the cached session, one D1 read, one hub call). Who's online and in a match come from the
    live hub (the app says "in a match" with its live line, `?busy=1`).
  - **Friend bots** (Eric, Nov 20, [decision](../decisions/2026-11-20-friend-bots.md)): `/admin/ops`'s Friend bots card (`POST`/`DELETE
    /api/admin/friend-bots`, `server/src/friend-bots.ts`; admins, or the e2e's key with a session) adds `FRIEND_BOTS.count` test accounts
    (`fbot-` ids) to the asking admin's own list, or removes them. Their online, busy, `doing` and "Last online" come from
    `friend-bot-schedule.ts` (the time and the bot's id: a seeded schedule, nothing written, no live hub) in `presenceRows`, `friendsState`
    and `publicProfile`. Tests: `packages/server/test/friend-bots.test.ts`; `e2e/friends.spec.ts`, "friend bots".
  - **The toast waits** for a front-door page: an invite or request that arrives during a match, in the queue or under a crate's opening (Dec 30) shows when you're
    back (if it's still open), and its `FRIENDS.toastMs` start only once it's on screen. It shows in the Colosseum too, where you only
    watch (Dec 30). A long name's line takes two lines.
- **Light and dark:** follows the device until you pick (Settings); same layout and accents in both.
- **Gone from Settings (Eric, Oct 15):** "Relaxed pace" (each mode plays its own pace; `?pace=quick` is a test switch)
  and Crowd's "50 v 50 / Everyone moves" choice (Crowd is always team turns). A device's old picks (`brc.pace`,
  `brc.crowdTurns`) are no longer read.
- **Settings, in order** (the overhaul, Eric, Oct 15: "smoothness, quickness, with some variety offered";
  [docs/decisions/2026-10-15-settings-overhaul.md](../decisions/2026-10-15-settings-overhaul.md); as of Dec 6): THE APP (install,
  Nov 20) · THEME · SOUND (sound on or off, Music, Vibration, Move, Capture and Reveal sound) · BOARD (Board colors, Animations, Motion
  trail, Premoves, Arrows and highlights) · 1 V 1 (Show my flag, Country; Dec 6, [accounts.md](accounts.md)) · SQUADS (Quick board
  jump) · CHAT (typed chat's opt-in and quick chat) · FRIENDS (`FriendSettings`) · HOW TO PLAY (the HunChess Handbook, with the privacy
  policy and terms in it since Dec 1) · HELP (the feedback sheet) · ACCOUNT · EMAIL (account and game updates; events, sponsors and offers) · **TESTING**, shown only
  to admins (`profile.admin`, ADMIN_EMAILS). Gone the same
  day: the pre-game votes' switch (always on; `?augments=0` is a test switch), Classic's
  opening moves stepper (Classic plays its default), the sound lab (`?soundlab`: its choice is the Reveal sound).
  Nothing moves as it loads (Dec 30, [decision](../decisions/2026-12-30-settings-still.md)): FRIENDS is greyed at its full height until the
  list comes, and ACCOUNT is the page's last section until the account is here. Anything new that waits on an answer does the same.
- **Board colors** (Oct 18): three small boards side by side, Classic, Green and Gold, each a few squares in its own colors
  with the last move, a piece, its move dots and a capture ring; the picked one is gold, as the other choices are. A tap
  changes every board on this device at once; only this device (`brc.boardColors`): other players see their own. How it
  works: [board.md](board.md).
- **Board** (Animations: picks as ghost pieces, or just names; Motion trail: each pick flies to its square): wherever
  picks show, Crowd and raids (`CrowdGhosts`) and Classic's and Squads' reveals (`ShadeMoves`: without the trail the
  see-through pieces appear on their squares, without animations only the names, which then carry the reel). Kept on
  the device (`brc.crowdAnim`, `brc.crowdTrail`, the same keys as before); `useBoardAnimations` and `useMotionTrail` in
  `hooks.ts`.
- **Testing (admins): practice mode and the eval bar** (Eric, Oct 15: "The engine moves and eval settings will be
  phased to an admin only menu for testers"). Practice mode counts only where the test switches do (`prefs.ts`:
  `practiceOn` reads `testSwitchesAllowed()`: an admin, a server with TEST_SWITCHES on, Vite's dev server). For players
  practice is off, whatever the device stored (`brc.practice`). Online the lobby checks too: a `hello`'s practice counts
  only from an admin's socket or where TEST_SWITCHES is "1" (`lobby-do.ts`).
- **The eval bar: off for everyone** (Eric, Nov 1: "it should never actually be displayed… we can keep it in the
  settings for now, but disable it… Nothing gets resized when the eval bar isn't enabled"; decision:
  docs/decisions/2026-11-01-eval-bar-off.md). `evalBarOn()` is false on every device, testers and test servers too, so
  `EvalBar` draws nothing on any board (the play, reveal, vote, final and boss screens) and every board takes the room
  a player's always has, centered, on a phone and a computer. Settings → Testing keeps its "Eval bar" row, switched off
  and not tappable ("Off for now"); a stored `brc.evalBar` is ignored. Outside a boss battle it searches nothing (EvalBar's `read`, Dec 23); in one the value is still worked out (the God King's
  word on how it's going reads it). Each result records it (`results.eval_bar`: 1 on, 0 off, NULL from older apps),
  from solo's post and the online `hello`: every device's reads 0 since Nov 1.
- **The Reveal sound** (Settings → Sound, Oct 15; was the sound lab): the roulette's voice as the crowd's move is
  chosen (`REEL_VOICES` in `sound.ts`, `brc.reelVoice`): Steel pan (the default), Kalimba, Marimba, Glockenspiel, Music
  box, 8-bit blip. Picking plays a whole roulette (`previewReel`), as ▶ does without picking. All three lists' previews are heard with the
  Sound off too; another ▶ or leaving Settings stops it (Dec 24).
- **Every sound list is collapsed by default** (Eric, Oct 24; [decision](../decisions/2026-10-24-sound-collapse.md)): the
  title row ("Move sound", the pick's name, a chevron) is one button; a tap opens the list (each option with its ▶), a
  tap on the row closes it. Each list opens on its own; the open state isn't stored, so Settings opens collapsed. All three
  use `SoundPicker` in `Settings.tsx`: a future sound list gets the same by using it.
- **Piece sounds** (Settings → Sound; Eric, Oct 11; all wood, Oct 12; the classics back as the defaults, Oct 12): a
  **Move sound** and a **Capture sound** picker, chosen separately, each option a radio (picking plays it) with its own
  ▶. Five moves and four captures, every one wood (Eric: "slightly different wooden sounds, not chips or clicks")
  and every one ours, made from scratch (Eric, Dec 1: Kenney's nine CC0 options were removed). Moves: Classic knock
  (the default), Classic light, Classic deep, Classic soft, Wooden tap. Captures: Classic double knock (the default),
  Classic light double, Classic deep double, Classic soft double. The classics are ours since Dec 1, 2026 (made from nothing
  by `scripts/make-sounds.py`, castling's too; id `wood`, as before Oct 12, so an old pick of them still works); the three after each are
  close variations of it (pitch, EQ and decay changed a little).
  Kept on the device (`piece-sounds.ts`: `brc.moveSound`, `brc.captureSound`; an unknown or removed id reads as the
  default). `sound.ts` plays the pick for every move and capture (every mode, replays, Classic's ripple); castling is
  the classic king-and-rook knock (`castle.mp3`) with the default move sound, else the picked one twice; the Crowd
  gavel is the classic capture and move sounds pitched down to about half. Only the picked files and the defaults load
  (after the first tap's frame), the others when previewed; a pick not loaded yet plays the default. Previews play
  even with the sound switched off; mute silences everything in a game. The files: the classics in `public/sounds/`,
  the rest in `public/sounds/pieces/` (made by `scripts/piece-sounds.py`, leveled to the classic of their kind),
  every source and license in `public/sounds/SOURCES.md`.
- **The first tap of a visit** doesn't wait for sound (Oct 12): the audio graph is made while the page is idle
  (`prepareAudio`), so a tap only switches it on; the samples start loading after that tap's frame.
- **Coming back from another app** (Eric, Nov 3, iPhone: the sound was gone after switching apps): the page coming back
  (visibilitychange, pageshow, focus) tries `resume()`; the first tap or key after it (`wakeAudio`, a capture listener ahead of
  the page's) makes a new audio context if the old one isn't running with its clock moving (iOS: suspended, interrupted, closed,
  or "running" but stopped), warms the boss sounds again and tells the music and the rides
  (`onAudioRebuilt`). That tap's own sound plays as the new context wakes; nothing plays while the page is hidden. The old
  context is closed at once, unless a listener still needs it: the boss music fades out on it once the new one has taken over (Nov 14,
  at most 2 s; [bosses.md](bosses.md) "Music").
  `packages/app/test/sound-return.test.ts`, `e2e/sound.spec.ts`; docs/decisions/2026-11-03-sound-after-app-switch.md.
- **The HunChess Handbook** (Eric, Dec 1, [decision](../decisions/2026-12-01-handbook.md); it replaced the FAQ of Oct 11 and the
  legal pages): one page (`/handbook`, sections `#hb-<id>`), its contents with tap-to-jump links, then **Chess first** (our commitment, the
  director's text for Eric, Dec 1: built around chess, team modes ranked and real chess, bosses balanced on purpose, tested hard, two engines unnamed), 1 v 1, 50 v 50, Squads, Bosses (powers, the God King, each live boss with the boss menu's own power words,
  `powersLine`), Fair play, Crates and items (every odds table: the terms promise them), XP, quests and coins, then the **Privacy
  policy** and **Terms of service** word for word (`screens/Legal.tsx`; the copyright page is one line in the terms, `#hb-copyright`;
  Credits and licenses close the terms: three lines, Stockfish and Maia with their source and everything else one link to `/licenses/third-party.txt`, which holds every other notice). Each legal section opens with the day it was last updated.
  Ways in: Settings → HOW TO PLAY → "📖 HunChess Handbook ›" (its Back: Settings); a phone's **Chess first ⓘ** under
  home's wordmark (the top bar's left column, so the bar keeps its height; below 344 px the bar grows by its line), a computer's under
  the side menu's logo, and the side menu's **Handbook**, second (their Back: home); and the old addresses, which keep working
  (`handbook/route.ts`): /privacy, /terms and /copyright land on their sections, /faq#faq-<old id> on the section that took it over
  (`OLD_FAQ_IDS`); Back from an address is the browser's back, else home. The wordmark is **HunChess™** everywhere (the Logo, the shell's splash).
  - **What a player needs, never how we do it** (Eric, Dec 1: "people can steal"): no engine names but the credits, no depths,
    thresholds or formulas, never which device checks what; numbers only where a player needs them (time controls, costs, odds),
    each from the settings (`HandbookSources`). Only what's live for players (no Mercenary, Auto chess, admins-first bosses); never
    the Hidden Boss's name. `handbook.test.ts` checks the words for all of it, and the Handbook stays under a third of the FAQ's words.
  - **Short, plain, human** (Eric, Dec 1): one- or two-sentence points, short headers, no long paragraphs or stacked parentheticals;
    `handbook.test.ts` keeps each point under 60 words.
  - **The full internal handbook** (Eric, Dec 1: keep it "as an internal tool... not forward exposed at all"): the FAQ as it stood,
    every section and every number from the settings, in `packages/app/internal/faq-content.ts`, outside `src/` so the app never
    imports it (`handbook.test.ts` checks; the built bundle has none of its words). `npm run handbook:internal` writes
    `docs/internal/handbook.md`; `internal-handbook.test.ts` keeps its numbers following the settings, and the boss tests check
    their blocks there.
  - **A new boss needs nothing here:** the boss list is every playable boss with its `POWER_WORDS`. A rule change edits the
    Handbook only where a player would play differently (a time control, a cost).
- **The look:** dark ground `#14161b`, panels `#1b1e25` / `#232731`, gold `#f2c14e`, green `#4ade80` for online;
  Archivo and Archivo Black (self-hosted); the "Hun**Chess**" logo with "Chess" in gold. (Archivo Black has one weight, so its text asks for 400: in a heading
  or a `strong` it would take 700, a fake bold: [2026-12-24-logo-weight.md](../decisions/2026-12-24-logo-weight.md).)

## Where the code is

| What | Where |
| --- | --- |
| Searching while you browse (every queue): the state, the bar | `packages/app/src/search.ts`, `components/SearchBar.tsx`; home's rows in `screens/Home.tsx`; the lobbies' Exit in `screens/Queue.tsx` (`useQueueExit`) |
| Screens | `packages/app/src/screens/Home.tsx` (home, the RANKED row, Chess Town's button, the Other modes cards (Boss Battle, Auto chess), the Boss raid screen and its Solo Boss Mode form), `Landing.tsx`, `Queue.tsx`, `Profile.tsx`, `PlayerProfile.tsx` (yours), `PublicProfile.tsx` (everyone's), `Settings.tsx`, `Lobby.tsx`, `Legal.tsx`, `Friends.tsx` |
| Friends' pieces (rows, the live panel's section, the toast, Invite friends, the settings, a profile's buttons) | `packages/app/src/components/Friends.tsx`; the list and actions `friends.ts` |
| The computer's frame and menus | `components/FrontDoor.tsx`, `FrontMenu.tsx`, `LiveWindow.tsx`, `LiveNumber.tsx`, `MiniBoard.tsx`, `TinyBoard.tsx`, `LeaderboardSheet.tsx` |
| The season ladder: the page, its answer and words | `screens/Ladder.tsx`, `ladder.ts`, `ladder.css` (`ld-`); home's LADDER in `screens/Home.tsx`; server `packages/server/src/ladder.ts` |
| Pages in the history (each page's step, Back, the back gesture) | `packages/app/src/front-steps.ts`; App.tsx (`frontView`, `showView`, the popstate); pop-ups', layers' and inner views' steps: `back-steps.ts` (`useBackStep`, `BackStep`, `useInnerStep`: a crate's page, Friends' sent-and-blocked; the top `BackButton` closes one first, `closeInner`, Dec 21; the feedback sheet, the sign-up prompt and "Turn on chat?", drawn outside any page, Dec 24); in a game Back puts the game's own address back (`gameAddress`; AutoChess.tsx its own), so a reload comes back to it (Dec 24); Escape for a window: `useEscape` (`hooks.ts`) |
| Names and icons everywhere | `components/PlayerName.tsx`, `PixelIcon.tsx` (`UserIcon`), `profile-nav.ts` |
| The public profile's words and numbers, shared pieces | `packages/app/src/public-profile.ts` (+ `test/public-profile.test.ts`), `components/ProfileParts.tsx` (what they wear, recent matches, the report sheet), `public-profile.css` |
| The live line, app side | `packages/app/src/live.ts` |
| Keeping the screen awake in queues and matches | `packages/app/src/wake-lock.ts` (+ `test/wake-lock.test.ts`); decided in App.tsx (`useWakeLock`) |
| The Handbook (its words and numbers; the format; the addresses; the screen; the legal text) | `packages/app/src/handbook/content.ts`, `handbook/markdown.ts`, `handbook/route.ts`, `screens/Handbook.tsx`, `screens/Legal.tsx` |
| Light and dark (Settings → Theme; the gear's Light / Dark row, Nov 1) | `packages/app/src/theme.ts`; `components/MatchMenu.tsx` (`ThemeRow`) |
| Piece sounds (the pickers' options, storage) | `packages/app/src/piece-sounds.ts`; played by `sound.ts`; files in `public/sounds/` (the classics) and `public/sounds/pieces/` (from `scripts/piece-sounds.py`); sources in `public/sounds/SOURCES.md` |
| Bot-match replays | `packages/app/src/bot-replays.ts`; made by `npm run replays:bots` (`packages/sim/scripts/bot-replays.ts`) |
| Server: profiles, results, the API | `packages/server/src/accounts.ts`, `api.ts` |
| Server: the live line | `packages/server/src/live-hub.ts`, `live.ts`, `presence.ts` |
| What a profile works out (ranks, percentiles) | `packages/core/src/profile.ts` |
| Styles | `packages/app/src/styles.css` (the front door's sections); every window's ✕ and page's Back is `.fd-icon-btn`/`.fd-back`, a page's title 17 px, and the main button's color `--main`/`--main-ink` ([one look](../decisions/2026-12-24-same-parts.md)) |

## Settings

`FRONT_DOOR`, `LIVE_WINDOW`, and the matchmaking settings on [matchmaking.md](matchmaking.md).

## Tests and tools

- Unit: `packages/server/test/accounts.test.ts`, `live.test.ts`, `packages/core/test/profile.test.ts`, `packages/app/test/public-profile.test.ts` (the public profile: the online line's forms, the merged recent list, the rarity and color text, the stats),
  `packages/app/test/theme.test.ts`, `under-board.test.ts`, `king-attack.test.ts` (the eval bar is off for everyone),
  `piece-sounds.test.ts` (the piece-sound picks: storage, fallback, files), `testers.test.ts` (practice mode, and the
  eval bar off for everyone), `handbook.test.ts` (the Handbook: its order, Chess first's length, links, what it never says, every live boss, numbers following
  the settings, the old addresses); `packages/server/test/lobby-do-practice.test.ts` (online practice: testers only).
- e2e: `e2e/front-door.spec.ts`, `home-ranked.spec.ts` (the RANKED row at 320-390 px and on a computer, home keeping still through every click
  (PLAY, the line above it, the board preview, Chess Town's button and the panel within 1 px, at 320 and 390 px and 1280-1920 px), "home, said
  once" (Oct 28: no ⓘ, titles only, the line above PLAY, the cards' pictures beside their words, PLAY's height, Chess Town's button PLAY's size, a phone fits) and "test rank
  and level" (an admin's `?rank=`; everyone's real level ring and LVL from their XP, Nov 9; a player's real 1 v 1 rank), 1 v 1's PLAY,
  the Boss raid screen (`?mode=raid`) and each of its choices, `/bosses`), `boss-select.spec.ts` (the character select: a
  tap's drop, sound and line, "?", the Hidden Boss dark and locked and never named, the pick reaching Boss alone, a Solo
  raid and a raid you make, resting bosses, the layout at 320-1280 px, the card turning; Boss alone's menu and
  `/bosses` fitting 1280×600 to 1920×1080 and phones at 320-390 px, its last row reachable; one number per boss, the
  stage's and the menu's and the battle's), `landing.spec.ts`, `home-layout.spec.ts`, `live-window.spec.ts`, `profile.spec.ts`, `public-profile.spec.ts` (the public profile on a phone and a computer at 1280 and 1440: every card, the 1v1 menu with the card the same height in every mode, the icon behind the pawn, the level line, nothing shifting while it loads, your own page greyed, Challenge, Add Friend, Block and Report),
  `profile.spec.ts` also checks that home's pawn and your ring ride your ride in the same boxes (Nov 1), at every ride's 0.75 and as drawn too (`?rideScale=1`), and ("rides lazy", Nov 1) that while a ride's drawing (its own chunk) is held back home's pawn and ring, your profile's pawn and the inventory's tile keep the same boxes, the pawn sitting where it will ride, the ride appearing under it; `crate-banner.spec.ts` also the crate pages' gambling warning (shop.md);
  unit: `packages/app/test/home-art.test.ts` (the 50/50 pick and `?town=`, the scene's whole-pixel layout at phone, computer and short-laptop sizes, the four drawings' frames, the clock's three skies and `?sky=`, and that each look keeps every pixel in its place; snow only in the SNOW window, in every look); `home-polish.spec.ts` also checks Chess Town's button under the three skies (the clock's edges, `?sky=`, nothing moving, no swap while you look; snow by date and `?snow=`);
  `install.spec.ts`, `crate-banner.spec.ts`, `friends.spec.ts` (two players: request, accept, online, the invites
  setting, an invite joined from its toast, a block; the friends page: search, profile, accept, "In Chess Town", phone and computer), `eval-bar.spec.ts` (never shown, testers
  too: the Testing row shown, off and disabled, the board's room, phone and computer; players: no bar, no switch), `piece-sounds.spec.ts`
  (pick, preview, reload, what loads, every file's start and loudness; the Reveal sound), `handbook.spec.ts` (Settings' one row, the
  wordmark's ™ and Chess first ⓘ, the side menu's Handbook, /privacy, /terms, /copyright and an old FAQ link, back).
- Frames: `npm run frames:home`, `frames:queue`.
- Real-phone check by Eric: `TESTING.md`.

## Rules for this area

- Phone first, the computer as good: check both in Playwright screenshots, at 320–430 px and 1024 px+, and a laptop's
  maximized window (1280×600, 1366×768): a sheet on a computer sits in the middle with room all round (Oct 17).
- A new piece sound: wood, and ours, made from scratch (Eric, Dec 1: every chess sound is original). Before that: CC0 or ours (then CC BY, credited in Settings; never non-commercial). GPL only as a
  separate data file, credited, with the license served, as the PyChess classics and their variations were until Dec 1, 2026
  (Eric's call, Oct 12). Record its source (and, if changed, how) in `public/sounds/SOURCES.md` and level it with
  `scripts/piece-sounds.py`.
- Real numbers only: every count, stat and rating comes from the server; never fake one.
- A number that grows (coins, ratings, counts) is tested at its widest realistic value (fake the server's answer with
  `page.route` if needed); measure a row of fixed-size items at 320 px with that content.
- Wherever an item is named, show the item (`ItemArt`, `Avatar`), never a stand-in.
- Give state classes a prefix (`ub-board`, not `board`); test every control from every state.
- Server pieces stay on the Durable Objects and D1 Eric already pays for; ask before anything that costs more.
- The Handbook (`handbook/content.ts`) is updated in the same PR as any rule it explains a player needs; its numbers come from settings.
- Home's boxes get their heights from fixed sizes, never from the font showing (Oct 28): the play column is anchored to the
  bottom, so a card that is 3 px taller for the moment Archivo loads moves everything above it. Short names get
  `white-space: nowrap`, and a text whose `normal` line height differs between Archivo and the fallback font gets a px one. Run
  the guard (`home-ranked.spec.ts`, "Eric's rule") with `--repeat-each=16 --workers=4`: one run in five failing means something
  moves late. A `PerformanceObserver` of type `layout-shift` in the page names what moved and when.
  The fonts (Archivo, Archivo Black, Press Start 2P and, since Dec 29, the game screens' Archivo) are preloaded in `index.html`, fetched beside the app's script,
  so they're in by its first paint and nothing reflows when one arrives (crate-banner:44: the pixel font's swap moved the crates' rows 5 px).
