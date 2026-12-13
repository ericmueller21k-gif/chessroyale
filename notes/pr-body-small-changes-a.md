## Small changes, part A: the end screen and the sideways tablet (Eric, Dec 11–13)

Branch `claude/small-changes-a`. Lane: **targeted** (screens and logic), with one small server part the director may want a review pass on:
a new read-only route, `GET /api/1v1/games/<id>.pgn` (its two players only), and two optional fields on `RankedRecentGame` (`game`, `pgn`).

Stills (every key size, light and dark where colors change): branch `stills/small-changes-a`, `sheets/` (README there lists them).

### What changed, item by item

1. **Cut-off containers on the end screen** (all three parts; `docs/decisions/2026-12-13-end-screen-cutoffs.md`)
   - The coin strip's ring and drop shadow were clipped by the 1 v 1 column's `overflow: hidden` (not by the strip's own `contain`, which
     clips only its inside). The strip now sits 2 px in on the left and 4 on the right, so the ring and shadow are whole, greyed or blue.
   - 1024 × 768: "PLAY TODAY 1/300" no longer runs over "+16 COINS": the column is never under 320 px now (measured: 107 px of count, then
     the day's line from 894 to 997, apart).
   - 768 × 1024: the move-by-move board ran under the chat (the boss review's 260 px floor was more than the room left). Now it fills the
     room down to the chat where there is room (1024 × 1366: no scroll, as Dec 2 asked), never under 320 px (so its title stays one line);
     at 768 × 1024 the page scrolls down to the chat as a phone's does, and nothing overlaps.
2. **RP and XP share one spot, mockup B** (`2026-12-13-end-screen-one-spot.md`): `EndRewards plate` on the 1 v 1's end page. RP's number
   counts and lobs into the rank bar, then the same spot shows XP EARNED (or its "No XP: …" line) and it counts into the level bar. Under it,
   no box: the rank emblem (48 px, the sheet's own size, so sharp) at the left, the rank row and the level row beside it, each "name … +gain"
   then the bar and "43 / 80 RP". Placements and top tiers: XP's number from the start (no RP number, as before).
3. **Eric's late picks:** Play again's words dark in light mode on every end screen; **the rank bar's fill in the rank's own color** (the
   tiers' colors in settings, each emblem's main color; it changes as the fill crosses into a new tier).
   - Dark mode's Play again already had dark words on the gold (`--accent-text`), not white, so it's unchanged
     (`2026-12-13-end-screen-buttons.md`).
4. **1 v 1 end screen: the chat opens from a button** (`2026-12-13-duel-chat-window.md`): on a computer and the sideways tablet, no chat in
   the column; "Open chat" with the chat icon at Home's bottom right, a red dot for a line that came while it's closed; the window has the
   same chat (typing, quick chat) and an X (Escape closes it too). Phones and the upright tablet keep the chat at the end. The column's
   stack is shorter than the board now, so it's centered.
5. **Home a little darker** (light mode, every end screen): #d6d2c9, was #e9e6df. Dark mode's Home already reads; unchanged.
6. **Download PGN** (`2026-12-13-pgn-download.md`): "Download PGN" under Home on the 1 v 1 end page (every size; built on the device), and a
   "PGN" pill on each 1 v 1 game in your own profile's Recent Matches (from the server, its players only, while its moves are kept, 30
   days; after that greyed with why). Standard PGN (seven tags, TimeControl, Termination, SAN wrapped at 80, result), read back by chess.js
   in the unit test. Not on other people's profiles.
7. **Sideways tablet = the laptop's screen exactly** (`2026-12-13-tablet-across-bars.md`): `<html class="tablet-across">`, the app 768 px
   tall, centered, black bars above and below; the body is the containing block for fixed pop-ups, so they stay in the frame. And the
   **900 × 700 column floor**: the 1 v 1 column is at least 320 px (was 280), the board giving up the width.
8. **The Ranks pop-up folds by rank** (`2026-12-13-ranks-fold.md`): Transcendent and Pearlescent rows of their own; every other tier one
   row (emblem, name, Elo range, starting RP, chevron) that unfolds its divisions I to V. The marked rank's tier and your own start
   unfolded. The pop-up keeps one height (measured equal folded, opened and folded again at every key size); only the list scrolls.

9. **Home's ranked card** (Eric, Dec 13 late; `2026-12-13-home-rank-bar.md`): "Win to climb, lose to drop" and "Your rank:" are gone. In the
   same white card, the emblem on the left and the division ("Gold II") with its bar in the rank's color beside it, "19 / 80 RP" (a top tier:
   the bar full and its RP; placements: "2 of 5 games"). It's the end page's row component (`BarRow` in `EndScreen.tsx`: the end page's rows
   and home's `RankBarRow`). The panel keeps its 54 px; the leaves line above PLAY is unchanged.

### Player-visible changes
- The 1 v 1 end page: one number spot (RP, then XP), the two bars together with a big emblem, rank-colored rank bar, Play again with dark
  words in light mode, a darker Home, "Download PGN" under Home, and on a computer "Open chat" instead of the chat in the column.
- Your own profile: a PGN pill on each 1 v 1 game.
- Home, 1 v 1 picked: the rank card as the end page's row (emblem, division, rank-colored bar); "Win to climb, lose to drop" is gone.
- The Ranks pop-up: folded tiers.
- A tablet held sideways: the laptop's 1366 × 768 screen with black bars; a page taller than that (the tablet's home) scrolls inside it.
- A 900 to ~1100 px computer window: the 1 v 1 board a little smaller, its column wider.
- The upright tablet's 1 v 1 end page: the review board is never under the chat; at 768 × 1024 the page scrolls a little to the chat.

### Changed or removed checks (old → new)
- `e2e/ranked-1v1.spec.ts`, "real screens (Nov 25)…" (not an eric.md guard):
  - removed: "no lines in the column until the quick chat button is tapped", "the chat's messages" ≥ 40 px in the column, "the column's head
    near the board's top" (6%), "the chat's foot near the board's foot" (6%);
  - new: no chat in the column; Open chat under Home, at its right (±8 px); the stack inside the column and centered (±2 px); the chat window:
    its messages ≥ 120 px, the four post-game lines one tap away, a guest's field greyed with no lines, the X closes it.
- `e2e/ranked-tiers.spec.ts`: the RP bar's readout "10 RP" → "10 / 80 RP", "75 RP" → "75 / 80 RP"; home's card: `.fd-rank1v1`
  "Your rank: Radiant I – 95" → "Radiant I" plus "95 RP" beside the bar, "Your rank: Placement 0/5" → "Placement", "Your rank: Gold III – 45"
  → "Gold III" plus "45 / 80 RP"; the one-line check now measures the division's name (`.fd-rank-lines` is gone) and that the RP isn't cut.
- `e2e/home-ranked.spec.ts`, "1 v 1: picked…" (not the guard): the panel's text "Your rank: Placement 0/5Win to climb, lose to drop" →
  "Placement0 of 5 games"; "…at its widest": "Your rank: Transcendent – 1234" → "Transcendent" plus "1,234 RP".
- `packages/server/test/ranked-store.test.ts`: the summary's recent-game keys gain `game` and `pgn`; new "a game's PGN" (players only,
  not kept after the slimming).
- New: `packages/chess/test/duel-pgn.test.ts`; `packages/app/test/public-profile.test.ts` (the PGN pill's data);
  `packages/app/test/tablet-across.test.ts` (768 px tall).
- `e2e/areas.json`: `packages/app/src/pgn-download.ts` in Ranked 1 v 1.

### docs/rules/eric.md guards
None edited. `e2e/desktop-board.spec.ts` (the column rule) is untouched; its sizes (1280 px and up) keep a 340 px column, so the 320 floor
doesn't reach them. The ranked-1v1 guard ("two players: one tap to queue…") is untouched. "Nothing hidden": the chat behind "Open chat"
is Eric's own named exception.

### Tests run
- Typecheck (all packages). Unit: app, core, server, chess PGN: all pass (the e2e-table test fails locally only on an uncommitted stills spec).
- e2e locally for item 9: home-ranked "1 v 1: picked", "…at its widest", Eric's guard "home's options panel is always there" (phone and
  desktop, unchanged and passing); ranked-tiers "home's ranked row…" (phone and desktop), "?rank= shows…", and the two end-page tests again.
- e2e locally (Chromium, the local server): ranked-1v1 "real screens" (desktop), "resigning, then a flag" (its tablet checks), "ranks in
  the game" (phone and desktop); ranked-tiers "the versus screen… division up" and "a ranked game lost". All pass.
- The PR runs every spec (settings.ts' `TABLET_ACROSS` is a shared foundation).

### For the director / Eric
- Mockup B is on the 1 v 1 end page only. The boss, tower, crowd and Squads end screens keep their single white XP box; whether they take
  the boxless row too is Eric's call.
- The sideways tablet's home is the 1024 to 1279 px home (no live window, Dec 8), a little taller than 768, so it scrolls inside the frame.
  Giving the tablet the laptop's wide home without the live window would remove that; not done here.
- On the sideways tablet a few full-screen effects that read `innerHeight` (boss cinematics, the town's shop intros) still see 1024.

### Changed check (director, 9965309f)
- `e2e/kill-switches.spec.ts`, the maintenance banner: at 1280 the phone project is a touch screen on its side (a sideways tablet), so
  its page is now the laptop's 768 px frame with black bars above and below. Old: the banner's top at 0 on every width. New: at 0, or on
  a sideways tablet at the top of the frame (the body's top, more than 30 px down).

### Fix round (the five red e2e checks of run 49094172229; ef303f30, 653e032a)
Each fixed in the app's code at its cause (`docs/decisions/2026-12-13-small-changes-a-fixes.md`); one check changed in round 2, below.
- **end-screen.css lost its place in the cascade** (boss-result 1024 × 1366's board 434 px, quests' 360 × 640 last button at 663, the crowd
  end page scrolling 3 px on the 1536 × 730 laptop). Home's rank row (`RankBarRow`) made `EndScreen.tsx` part of the first load, so its
  sheet loaded ahead of styles.css and lost every equal-specificity tie (e.g. the boss result's title took styles.css' 12 and 14 px
  margins: 26 px). It is now imported in `main.tsx` after game-frame.css (where it sat when it came with the match's screens); `EndScreen.tsx`
  no longer imports it.
- **The sideways-tablet frame outlived the tablet** (crowd's 2000 px "nothing beside the panel"). `tablet-across.ts` re-checked only on a turn
  or a pointer change, so after 1280 × 800 (a sideways tablet in the phone project) a 2000 px window kept `.tablet-across`, and its
  transformed body held the full-window panel to the frame. It re-checks on resize too (a foldable opening is the real-world case).
- **The 320 px column floor against the side menu's labels** (desktop-board's "the menu 80 px wide" at 1280 × 800: the 1 v 1 lost its
  labels). Nov 25's order: the board keeps its size, the labels show, the column gives them their room first, down to 280. The 320 px floor
  now holds where the menu is icons (900 × 700, Eric's Dec 13 case); with labels the least is 280 again, in play and on the end page alike.
  (The note above, "its sizes keep a 340 px column", was wrong for 1280 × 800 with labels.)
- Run locally, all passing: the five tests, kill-switches' banner test, `tablet-across.test.ts`, typecheck.

### Fix round 2 (a8f114a1, 8ec6846a)
- **Home's rank row in its own module** (`components/RankBar.tsx`: BarRow, RankBarRow, rankColor): home no longer imports EndScreen.tsx,
  so the end screen's code (EndRewards, CoinStrip, RewardBox…) is back in the match's chunk (Nov 10's split; checked in the build).
  `e2e/areas.json`: RankBar.tsx beside EndScreen.tsx.
- **Changed check** `e2e/desktop-board.spec.ts`, "phones and tablets: {alone, crowd, duel}'s board box is a player's at …" (not a guard):
  its iPhone window resized to 1024 × 768 and 1180 × 820 now re-checks and becomes a sideways tablet, as a real tablet has been since
  Dec 8 (a fresh load in the emulation never qualifies: it keeps the iPhone's 390 × 844 `screen`). Old → new [left, top, side]:
  alone 1024×768 [96, 133, 464] → [358, 203.3, 642.7], 1180×820 [384, 133, 402.7] → [358, 165.8, 642.7];
  crowd [52, 95, 552] → [458, 172, 589.3], [384, 95, 402.7] → [458, 134.5, 589.3];
  duel [69, 114, 517] → [292, 180, 658.7], [121, 114, 568] → [292, 142.5, 658.7]. The desktop project (no touch) never gets the frame.
- Run locally: that test (desktop; phone skips), home-ranked "1 v 1: picked" and "at its widest", the five red tests again (#1, #3, #4,
  #5), app unit tests, typecheck. All pass.
- Stills: branch `stills/small-changes-a`, `small-changes-a/fix-round/boss-end.png` and `duel-end.png`.
