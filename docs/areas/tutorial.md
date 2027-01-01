# The tutorials

Five parts, each a scripted game on the game's own screens, with one narrator (Eric, Dec 23): 50 v 50, 1 v 1, Boss Battle, Squads, Battle Tower.
While `TUTORIAL.live` is false, only admins and test servers have them.

## How it works

- **A part** is a folder in `packages/app/src/tutorial/`: its `index.tsx` exports `part` (`types.ts` says what a part may set), and its lines are in
  `words/<language>.json`. The kit has everything else: the box, his mumble, the light, the glow, the three buttons, the opening beam, the end card.
- **Steps** run in order (`runner.ts`). A line waits for a tap; a step with `only` waits for that one thing. Nothing times out.
- **The light** (`light.ts`) reads the thing's box as drawn, so a part names it (`data-tut`, `square:e4`) and never gives a position. His box never
  covers what's lit. Round it goes a soft gold line (`Edge.tsx`), and the rest of the screen is `DARK` dark, a board less (`BOARD_SPARED`; `Stage.tsx`).
- **Where he stands on a computer** (`standBy`, windows 900 px and wider) is the cheapest place on the screen, as near what the step is about as
  it can be. The page itself is read for what he should keep off (`thingsIn`, its prices in `COST`): buttons and clocks first, then counts, figures and
  words, then pieces and squares. So a step lists nothing: a new small thing worth keeping clear is a button, `role="timer"`, or has a `data-tut`. A
  step's `clear` is for what none of those fit; its `under` names what he stands right under, left edges in one line, where there's room. With nothing near free he goes to the board's top right, the screen's, or the board's top.
- **He stands still.** He talks at once. When a sheet, a menu or a card is just opening, his place and the light go by where it comes to rest (`atRest`),
  so a scene that opens one doesn't wait for it: a wait longer than `LINGER_MS` lets the dimming go and the page flashes bright. The light goes
  straight to a thing that's opening (`opensWith`) and glides to any other; what he's told to tap is shown fully open at once, so the light never
  frames a menu that can't be seen yet. His place is held until he talks again: on his way out he fades where
  he stood, with his words. If what he goes by still changes and he's in its way, he
  moves once, and the walks below fail on it. A scene that moves the camera waits for it to rest before he talks (`town/steps.ts` `walk`).
  A screen that places a card itself, with no animation, has it in its place as it shows (`ShopRoom.tsx` `place`).
- **Away from the game:** a part may show a page of its own in the game's place (1 v 1's picture of how a move is checked, `duel/Check.tsx`, and its example case, `duel/Case.tsx`), in the front door's frame, with `skipAhead` on the
  way in and out. A made-up player on it is marked "Example" and has a name longer than an account can have.
- **His box's size:** 340 x 122 on a computer, three rows at the letters' full size. A narrower or wider shape is used only where that one doesn't
  fit. Every English line fits; a longer one gets smaller letters, so split it in two boxes instead.
- **The clock** (`clock.ts`): screens in a tutorial read the tutorial's time as `Date.now()`. Anything that talks to the server or keeps real time
  reads `deviceNow()` (`device-time.ts`). The two are equal when no tutorial is open.
- **Room round a lit thing** is 6 x 4 px, and none for a button, a board or a card with its own padding. `data-tut-room="4 6"` on the thing says
  otherwise, in the order of a CSS padding. Nothing lit, nor the glow's line, goes off the screen. What a part scrolled to comes back on the
  screen when the screen changes size; a thing the game itself draws off the screen fails the box rule instead.
- **The opening's pawn** is yours, dressed as the screen under it draws it: White and on foot as in a match, or with `asInTown` as the town has it.
- **The buttons at the top** (`TopButtons.tsx`): Save & exit, Skip tutorial, and the narrator's voice (his mumble alone). The place is kept on the device
  (`place.ts`). A return goes ahead in the dark, each step only leaving things as its end does (another piece's are passed over, `piece`): ask `ctx.ahead()`,
  never a timer. Finishing or skipping forgets the place.
  A step's own scene is set in the dark too: while `ctx.unseen()`, skip its waits (`boss/fight.ts`; Lights Out took up to 30 s, Dec 31).
  While the part's free crate is still to be earned (`crateToEarn`), "Skip this tutorial?" says so, and the narrator does once near the start of the first part (the kit's `short` step).
- **The music** under a tutorial plays at half its level (`TUTORIAL.musicDip`), so the narrator's hum is clearly heard over it. A part's battle has its
  boss's own (`demoMusic`), one song through the script's jumps.
- **Never over a real match:** `openTutorial` does nothing while a match's connection is open (`realMatches`, `link.ts`), and the checklist says why.
- **New accounts** (made since `TUTORIAL.newFrom`) are taken in once: into the first part as they reach home, and into the tower's as they first walk in (`useTakeIn`, `take-in.ts`).
  Home is dark (`fd-dark`) from its first drawing until the part's own black, and the walkthrough counts as seen on that device (`useStraightIn`, Dec 30;
  [2026-12-30-tutorial-start.md](../decisions/2026-12-30-tutorial-start.md)). "Confirm your email" shows over the dark first. With anything else in the way on that page load (the next paragraph's list), or the part's code not
  loading within `TUTORIAL.firstWaitMs` (a card's time aside), it's home as ever: the walkthrough, then the first part as that closes, with home's pop-ups waiting. The tower's opens for any other account that has never climbed too,
  once the tutorials are live: `tower/door.ts` asks the server each visit until it's settled (never once it was started on any device: `towerTutorialBegun`), and the rest here holds for it as well. A part started once, played or skipped, never opens by itself again.
  It waits while you're busy (`tutorialsHeld`, `open.ts`): a match, a search or lobby (stepped out of too), a party or its sheet, an invite, or
  joining one. App.tsx says so with `setBusy`. A pop-up or a card that one mustn't cover holds them with `useHoldTutorials` (home's own). A room's
  card (`ShopRoom.tsx`), a question or window over the town (`OnTop`, `back-steps.ts`) and a page over it (`townLayer`) hold them already. Nothing is marked taken, home's pop-ups don't wait for it, and it opens as that ends. A new way to search or play goes in `setBusy`.
  In the tower it opens only in the lobby, never on the walk up to a floor (`lobbyUp`, Town.tsx) or over a floor's question there. Known to be due as you walk in, it opens under the door's black (`tookIn`, `take-in.ts`), and the lobby shows as it ends. Every time the lobby shows, the door asks afresh, before anything goes by its last answer: you may have climbed since. Back or Go out, tapped even while it's still black, wins: the lobby shows, you go out, and the tutorial waits for your next visit (`goOut`). A part begun from the list counts as taken.
  It first hears whether a friend's invite is waiting, for `TUTORIAL.inviteWaitMs` at most.
  On a test server every account is new; e2e contexts start past it (`tutorialsTaken`).
- **A part's own champion:** `lendChampion` (`champion-on.ts`) has one fight in a part whatever the player wears (Boss Battle's Turtle); the part gives him back as it closes.
- **Your account's own boxes stay out of a part.** The real result screen leaves out a boss token's box while a tutorial is open (`Results.tsx`),
  and home's wait for it to close (the Welcome Crate's notice is home's alone). A new box that opens by itself on a screen a part shows does the same.
- **The checklist** (`Checklist.tsx`) opens from home's card and the bottom of Settings. Guests have none. Home's button goes once all five are finished, whatever is still to open (Dec 30), or
  with the list's box "Don't show this on my home page", on that device (`hideHomeLink`, `open.ts`). Settings keeps the list, and the Welcome Chest waits on the Crates tab too.
- **Progress** is one row a part in the `tutorials` table (server `tutorial.ts`), by the server's clock, never finished sooner after its start than
  `minPlaySec`. A finish the server hasn't answered for stays on the device, under its account, and is sent again. A skipped part isn't ticked.
- **All five finished** is one condition (`tutorialsDone`). The Welcome Chest opens on it, and the server says whether it waits or has been opened (`chestState`).
- **The end card** (`EndCard.tsx`): the fifth finished part, whichever it is, has "Open your Welcome Chest" as its one dark button; any other has the next part that isn't finished.
  The button starts the opening itself (`showChest("opening")`), and the card stays until that can be drawn. The chest then shows on the free crate's beam (`BonusStage`'s `wait`:
  its items' drawings and the champion's code). It counts as opened on this device once its first card shows (Dec 30; [2026-12-30-welcome-chest-opens.md](../decisions/2026-12-30-welcome-chest-opens.md)).
- **An end page's numbers and bars wait for the step about them** (Jan 1; [2027-01-01-tutorial-bars-wait.md](../decisions/2027-01-01-tutorial-bars-wait.md)): the part's View gives the real
  end page a cue (`EndCued`, `EndScreen.tsx`): `wait` (old values, still), `play` (or `fill`: the bar at once, no count first, where the step lights the bar alone), then `end` for anyone past that step or back at it. With no cue, as in every real game, it plays at once.
- **Between a part's last line and what follows** the page stays dark (`tut-scrim`), so it never shows in full light for a moment.
- **A finished part's free crate** (Dec 27, `TUTORIAL.crates`; [2026-12-27-tutorial-crates.md](../decisions/2026-12-27-tutorial-crates.md)): it opens by itself between the
  part and its end card (`Stage.tsx`, `crate/FreeCrate.tsx`; what it draws is made ready during the last step, `warmFreeCrate`; scene `free-crate`), once the server has the finish (no answer in `TUTORIAL.cardWaitMs`: the end card comes, and the crate waits on the checklist). One op a part (`tutorial-crate:<account>:<part>`, server `tutorial-crate.ts`)
  is its state, and asked again it answers the same item. One unopened, or whose item never showed on this device (`crates.ts`), is "Open crate" on the checklist.
  A real match that starts closes the checklist and the Welcome Chest too, with any crate opening over them (`matchStarts`, `open.ts`): the crate waits. If its code doesn't
  load, the end card comes and the checklist's row says so. Once the item has shown, Back does what the card's button does.
- **The inventory walk** (`chest/`) follows the first crate whose item shows, whatever its slot, and the checklist plays it again while you still have an item from one. It starts straight on the dimmed inventory, with no beam of light (`straight`, types.ts), so the inventory's own pawn is the only one; its code loads while the crate's item is up (`walkCode`, Stage.tsx), so nothing black comes between. With the switch off it follows the Welcome Chest.
- **Renaming a part's id** renames its rows in the same change, or it drops out of everyone's five.

## Trying one

`/?tutorial=<part>&at=<step>` opens a part at a step (no place is kept, and it doesn't count), and `&quick` shortens the scenes' waits. Admins and test servers only.

## Going live

1. Eric has played all five and the chest.
2. The lines are in every language, checked at 360 px. The kit's own are in English, French and Russian: Spanish, German and Brazilian Portuguese
   still need them, `tutorials.inMatch` ("Finish your match first.") too.
3. `TUTORIAL.live` is true, `TUTORIAL.newFrom` is that moment, and `UPDATED` in `screens/Legal.tsx` is that day's date: the Privacy page's sentence on tutorials shows from then on.
   Until `newFrom` is set, no account counts as new on the live site.
4. One try on a real Android phone: a tutorial opens by itself as the page loads, and after it Chrome's own Back works before any tap.

## Settings and tests

`TUTORIAL` in `packages/core/src/settings.ts`. `packages/app/test/tutorial-kit.test.ts` and `tutorial-progress.test.ts`,
`packages/server/test/tutorial.test.ts`, `e2e/tutorial-kit.spec.ts`. `e2e/tutorial-box.spec.ts` walks each part at every key size and fails where
his box covers what it explains, or that is off the screen; a part in `TUTORIAL.parts` is in it by itself.
For 3 s after a new size he also moves off a button or clock drawn late under him (`Stage.tsx`, Dec 26; checked there with a turned tablet's arrows).
`e2e/tutorial-still.spec.ts` and `tutorial-still-boss.spec.ts` walk each part at 1366 x 768, 1886 x 959 and 900 x 700, and fail where he covers a button or a
clock in view, moves while a step is up or on his way out, or is seen with an empty box, where the page is bright before a step in `HANDOVERS`, and where the light
is on the champion's menu before it shows.
The walk plays on at the project's smallest size between steps (a town on the biggest canvas takes 2 s a call on CI); a part near 3 minutes is split (`from`, `until`).
