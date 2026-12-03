# The menus and screens as one app

Reviewed Dec 3, 2026, on main `0a3ca68d`: the built app on a local server (no sign-in set up, so every visitor is a player),
Playwright at 390 × 844, 360 × 740, 820 × 1180, 1280 × 800 and 1440 × 900, every tap made. The landing is left out. The sibling
reviews' findings (the walkthrough, pop-ups, the economy, streaks) are taken as read. Paths are under `packages/app/src/`. Stills
are in `stills/`. Tap counts start on home and were counted on a phone.

**The verdict.** Each screen is well made and nothing overflows at any of the five sizes. The trouble is between screens. Every
page is a switch over home (`App.tsx:468-512`), so Back means "close to home", the phone's back gesture leaves HunChess, and
the same icon or word means different things in different places.

## 1. What a player feels, worst first

1. **The phone's back gesture leaves the site from every menu page.** I tried it from Chat, Quests, the shop, Friends and
   Settings, and each time the browser left HunChess. Pages open with `replaceState` or no address at all, so there is no step
   to go back to. The same gesture works in Chess Town, where the shop is a layer with its own step (`components/PageLayer.tsx`).
   An Android player swipes back out of Settings and is out of the game. Shop, Settings, Boss Battle and Quests have no
   address either, so a reload drops you on home.
2. **Back goes home, wherever you came from.** Profile → gear → Settings → Back lands on home, with `/profile` still in the
   address (`App.tsx:2775`). Friends → "Private lobby" closes Friends and opens the sheet over home (`App.tsx:2833`). Profile →
   "Open locker" → Back is home too (read in the code). Only the Handbook from Settings and a profile from the ladder remember where they were.
3. **The top-left arrow means three things** (still 04). On Settings it goes back. On the Squads and 50 v 50 queue it steps out
   and keeps searching, and a checkbox beside "Exit" decides which (`screens/Queue.tsx:452`). On a party it leaves the party
   (`Queue.tsx:346`). The 1 v 1 queue has a "‹ Home" pill and a "Cancel" instead (`screens/Duel.tsx:86`).
4. **One icon, two destinations; one gear, four menus.** The two-people icon opens the Friends page on home and the "Play with
   friends" sheet in the town, and each one links to the other (still 05; `town/TownChatTools.tsx:112`). On a computer the
   side menu's "Play with friends" makes a Boss Battle lobby if you happen to be on Boss Battle. The gear is Settings on home,
   Town settings in the town, Options in a match and chat options on the chat (still 02). Sound is not in the town's gear, and
   a computer's Settings asks "Leave Chess Town?" while Profile, Shop and Ladder open over the town (still 09).
5. **The Battle Tower is the longest path in the game.** Boss Battle is 2 taps to a board. The tower took me 5 taps and a
   walk of up to 30 seconds to reach the lobby, with the clerk and the elevator still ahead: Chess Town, the map, an unlabeled chip (the
   map's 16 faces have no names, still 06), then a tap on the building because arriving by the map opened no card, then "Go
   in". A saved climb costs the same walk every session. (No home card was Eric's Nov 19 call.)
6. **Two profiles, and a home card with four targets** (stills 01, 03). "View profile" opens a page whose first row is "View
   public profile". Your own page is mostly links out (coins, locker, Friends, Settings twice). On home's card the icon edits the
   icon, the name opens the profile, the pawn opens the locker and "View profile" opens the profile again.
7. **The same thing has several names.** Main menu and Home. Locker, "inventory" and Shop & crates. Friends, Play with friends
   and Private lobby. 50 v 50, Crowd chess and Crowd. Events and Weekly Cup, whose button is "Sign up" on the pop-up and
   "Register" on its page.
8. **A phone has five unlabeled icons; a computer says everything twice** (stills 01, 08). At 1280 × 800 Chess Town, Boss
   Battle, Events and Ladder are in the side menu and in the play column, PLAY's column is 320 px wide, and the two widest
   areas are a pawn with one link and a chat that is off. A phone reaches the Handbook only by the small "Chess first" under
   the logo, which opens it mid-page with Back scrolled off the top of a 32-screen page (still 07), or from the 9th
   section of Settings.
9. **PLAY is dead on every open.** The mode is forgotten each visit, so the biggest button starts gray and a regular spends a
   tap telling home what they always play. (A guarded rule of Eric's, Oct 18.) While a search runs, the town and Boss Battle
   gray out, so "keep searching while you look around" covers the top bar's pages and your profile, but not the town or a
   boss.

## 2. Ideas worth doing

- **One history step per page (medium).** Reuse `PageLayer`'s step for every front-door page, so Back and the back gesture
  return to the page before. This fixes 1 and 2 at their cause.
- **One rule for the arrow (small).** The arrow always goes back and loses nothing. Stopping a search or leaving a party is a
  labeled button. Use "Leave" everywhere and keep "Resign" for a game. Drop the checkbox.
- **One word per thing (small).** Pick Home, Locker, Friends, 50 v 50 and Weekly Cup, and change the rest to match.
- **One Friends page (small).** Put the code box at the top of Friends and send every friends icon and menu item there.
- **One gear (medium).** The match's Options sheet becomes the gear's sheet everywhere, with a section for where you are
  (town chat and names, Resign) and a row to the full Settings, which opens over the town as Profile does.
- **One profile (medium).** Every player has the public page. On your own, Challenge and Add Friend become Edit and Locker.
  Quick chat picks move to Settings, beside the switch that is already there.
- **A party that follows you (big).** Boss Battle already shows "+" seats beside your pawn. Put those seats on home's pawn
  card and let the party enter any mode. That replaces the Party option in two panels, the Crowd party screen and the Squads
  party sheet. Fortnite and Brawl Stars work this way.
- **Labeled tabs on a phone (medium, mockup first).** A fixed bottom bar (Play, Town, Bosses, Locker, Profile) in place of
  five bare icons, the same on every menu page. Brawl Stars, Clash Royale and the Chess.com app all use one. The smaller
  version is a 10 px word under each icon.
- **A shorter road to the tower (small; Eric's call).** Names on the map's chips, the door's card opening on arrival, and
  "Continue: floor 30" on the Boss Battle screen, which walks you to the clerk.
- **Remember the last mode (small; Eric's rule to change).** Home opens with last time's mode picked and PLAY lit. Nothing
  moves. Brawl Stars, Fall Guys and Chess.com all start on your last mode.
- **The Handbook in pages (small).** A contents page, then one page per section with Back always in view.

## 3. Built, and players won't miss it

- Your own profile as a separate screen, and three of the four tap targets on home's card.
- "Keep me in the queue" and the second way out beside it.
- The town bar's map button. A tap on the small map already opens the big one.
- The side menu's Chess Town, Boss Battle and Events on a computer's home, or the cards that repeat them.
- "Chess first ⓘ" under the logo, once the Handbook has a labeled way in.
- The `/bosses` shortcut and the full Boss raid screen behind `?mode=raid`.

## 4. The one change I'd make first

Give every page a step in the history, and make the arrow mean "back to where I was" on every screen. The mechanism already
exists in `PageLayer`. It removes the worst thing a phone player can hit, which is swiping back and landing outside the game,
and it makes the merges above cheap, because a link between pages no longer has to decide where Back goes.

## Stills

`01` home on a phone · `02` the gear's three menus (Settings, Town settings, a match's Options) · `03` your profile and the
public one · `04` the top-left control on the 1 v 1 queue, the Squads queue and a party · `05` the friends icon on home and in
the town · `06` the town's bar and its map · `07` the Handbook as the logo's link opens it · `08` home at 1280 × 800 ·
`09` Settings from the town on a computer.
