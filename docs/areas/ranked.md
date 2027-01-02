# Ranked 1 v 1

Lanes: `ranked` (the rating math, ranks, pairing), the director (the game's rules and screens), `hub` (the home screen's
1 v 1 pick in its RANKED row: PLAY calls `startRanked1v1()`, the line under the row shows `ranked1v1Label()`; [hub.md](hub.md)). Why it's built this way:
[docs/decisions/2026-10-16-ranked-1v1.md](../decisions/2026-10-16-ranked-1v1.md). Every number is in `RANKED_1V1`
(`packages/core/src/settings.ts`).

## How it works today
- **The end screen** (Nov 20; [2026-11-20-end-screen.md](../decisions/2026-11-20-end-screen.md); replaces the XP box of Nov 9): a played ranked game's own end page (`screens/Duel.tsx`, `DuelEndPage`; its XP on the `outcome` message, `DuelOutcome.xp`) shows `EndRewards` (`components/EndScreen.tsx`): XP EARNED
  counting from 0 (`END_SCREEN` in settings.ts), lobbing into the XP bar (`XP.perLevel` a bar), which fills from your old XP to the new
  (a level: it flashes, "Level 3!", on from 0), then the quests the game moved sliding to their counts; what made it under the number
  ("Win +50": never the minutes) or why there was none in its place. Every box at its size from the first frame; a tap anywhere but a
  button skips to the end; reduced motion: the end at once. The reward card after it (Nov 22, [2026-11-22-inventory-layer.md](../decisions/2026-11-22-inventory-layer.md)) shows only crates and keys (`RewardBox endScreen`): centered, in the crate screens' blue window, OK and Go to inventory (your inventory as a layer over the end screen, `InventoryLayer`). RP first: "RP EARNED" (or "RP LOST 14", counting in red, the bar draining) along the ladder, `RANKED_1V1.pointsPerDivision` a bar, a division crossed: the bar flashes, the new division's name and emblem, which bounces once (Dec 16); landing exactly on 80 crosses too, the next division at 0 / 80, never "80 / 80" (Dec 17, [2026-12-17-rp-exact-80.md](../decisions/2026-12-17-rp-exact-80.md); scenes `duel-division-exact`, `duel-tier-exact`); every crossing changes the row's name, emblem, number and bar in the same frame (Dec 17, [2026-12-17-ranked-end-bars.md](../decisions/2026-12-17-ranked-end-bars.md)): going up the full bar flashes, then the new division at 0; a division lost shows the lower one at its 79 at once, a beat, then on down. The counts and their crossings are planned in `end-bars.ts` (XP's levels too; tests: `test/end-bars.test.ts`); the game's outcome reads your profile again (`duel.ts`, `outcome`), so home, the search's pill and the profile show the new rank at once (tests: `ranked-tiers.spec.ts`, "a new tier opens the rank-up" and "the versus screen shows both ranks' emblems", which plays again after the result). The end page's start is the server's rank before the game, read from storage (`recordDuel`, `recordTestLadder`), never the app's copy; a new tier (Gold to Paragon, Radiant I to Pearlescent, Pearlescent to Transcendent): the full bar holds `END_SCREEN.rankUpWaitMs`, then the rank-up opens over the page (`components/RankUp.tsx`: the game's blue window on a dimmed layer, light from every side in the new tier's color building on the old emblem, bursting, the new emblem and name; a tap jumps to the end, then a tap or Done closes it) and the sequence goes on to XP under the new rank; a skip, reduced motion or a remount show the new rank at once with no rank-up ([2026-12-16-rank-up-moment.md](../decisions/2026-12-16-rank-up-moment.md); scenes `duel-division-up`, `duel-tier-up`, `duel-top-up`; test: `ranked-tiers.spec.ts` "a new tier opens the rank-up"); placements and the placing game show the rank still ("Placement 2/5"). A game into, inside or out of a top tier counts its RP like any other (Dec 17), the top tier's bar full with its RP and no "/ 80", as home's row (scenes `duel-top-in`, `duel-top-out`). An unranked game (the same pair's 4th today, `RANKED_1V1.pair`; a test's clock on the live server) shows your rank as it stands, and the spot ends on "UNRANKED", "This game didn't count for rank." and why (scene `duel-unranked`). On a computer the strips show both new ranks once the result lands (yours from the outcome, theirs from their profile). Then XP. "Victory!" / "Defeat" / "A draw" and why, the coin strip under the XP bar (Nov 25), Play again and Home, and the game's moves under it (`GameSteps`, from the last). On a computer (Nov 25, round 2: [2026-11-25-end-screens-2.md](../decisions/2026-11-25-end-screens-2.md)) it is the game's own screen with its right column swapped: the board where it was, the same size, stepping through the moves (◀ ▶ in your strip); the right column (flush with the board since Nov 25's frame; its sizes from its own height: 1 from an 810 px window, 0.65 at 1280 × 600, its gap never under 8 px, so the chat keeps 40 px of messages: [2026-11-25-coin-strip-fit.md](../decisions/2026-11-25-coin-strip-fit.md)) holds the result, the rewards (the compact coin strip under the XP bar: 66 design px, three rows, since Dec 17), the quests, Play again and Home stacked, then the chat, the game's own (the typed field for everyone since Dec 3): for a player who may chat its post-game lines (`QUICK_CHAT.postGameLines`) are behind the field's quick chat button (Dec 4), and a guest sees the field greyed with no lines. A window taller than 768 px (Dec 2, Eric: "size up everything to fit the height of the board") shows the laptop's 1366 × 768 panel, in play and on the end page, scaled by the board's height over the laptop's (`--dv-z` in board-size.css, at most 1.6; the content zoomed, `.dv-box`), so it spans the board as the laptop's does. A phone: one tight column, buttons stacked, then the move by move, then the chat with a message area (the review before the chat: Eric, Dec 2, [2026-12-02-layout-sweep.md](../decisions/2026-12-02-layout-sweep.md)); an upright tablet the same, the review's board filling the room down to the chat (check: "resigning, then a flag"). Placements count games ("1 of 5 placement games", no RP slot over the card); quests none: one line. Checked at the real screens (`ranked-1v1.spec.ts`, "real screens"); every end screen at every size: `npm run stills:end-screens`. An aborted game's, a bot's and the town's result is a card over the board (no XP; Dec 17, so the footer and chat keep their boxes: [2026-12-17-duel-small-fixes.md](../decisions/2026-12-17-duel-small-fixes.md)). Its rules and storage: [accounts.md](accounts.md), "XP and levels".

- **Focus mode** (Dec 30; [2026-12-30-focus-mode.md](../decisions/2026-12-30-focus-mode.md)): a switch by the search's title and in Settings, 1 V 1 (`FocusSwitch.tsx`; `scoresheets/focus.ts`, `brc.focusMode`, per device, off). On, `DuelScreen.tsx` gives the game its own small screen, `screens/DuelFocus.tsx` (`duel-focus.css`), chosen once a game (`focusFor`): the board, names, ranks and clocks, the moves (each piece, square and time, newest in view; a tap looks back) under one fixed line, and a flag by the gear with the draw and Resign (`DuelMoves.tsx`).
  What decides the game is shared with the normal screen (`duel-game.tsx`, `VoteFrame.tsx`, `StageFrame.tsx`); it never imports a pawn, champion, chat, etching or the finisher. While it's on, everything that pops up by itself waits behind one gate (`Popups.tsx` in `main.tsx`: a new pop-up goes inside it) and only the moves, a check, your low clock and a draw offered or made sound (`sound.ts` `FOCUS_SOUNDS`). The normal end page follows,
  loaded as the game ends (at most `RANKED_1V1.focusEndWaitMs`). See it: `?scene=duel-play&focus`, `duel-voting`, `duel-versus`. Tests: `focus-mode.test.ts`, `e2e/focus-mode.spec.ts`.
- **A tap already on its way** (Dec 31; [2026-12-31-duel-taps.md](../decisions/2026-12-31-duel-taps.md)): a result's buttons (the end page's and the card's over the board) take no tap for their first
  `RANKED_1V1.drawAnswerWaitMs`, as a draw offer's Accept and Decline (`useTapReady`, `hooks.ts`); they look the same. Test: `e2e/finisher-1v1.spec.ts`. Back on the page with the connection gone,
  "Reconnecting…" waits `WAKE.quietMs`, as in a 50 v 50 (`MatchLink.downShown`).
  Known limit: back online after the finished game is gone (`resultsKeepMinutes`, 10), it says "That game has ended.", not how.
- Extra checks (Jan 1, an experiment; 2027-01-01-extra-checks.md): `checks-run.ts` (`DuelChecks`) runs one over a bot game: jump around (three
  earlier positions, your own move again), play it back (the last four moves, both sides) or openings (both sides' next moves in three of them), then two fast moves in the real game. It records
  and judges nothing. `BotDuel.hold()` stands both clocks and `release()` gives the time back. Settings: `EXTRA_CHECKS`. Drawn from `checks.ts`'s
  view in `duel-game.tsx` and `CheckCard.tsx`. Only on the admins' bench (`bench/CheckTry.tsx`, times kept on the device) and in the scenes
  `duel-check`, `duel-check-jump`; no queue, server or ranked game has one. Tests: `checks-run.test.ts`, `checks-openings.test.ts`, `e2e/extra-checks.spec.ts`.
  The openings (`checks-openings.ts`): your own lines first (the same move made `openSeen` times or more), then the popular set
  (`data/opening-check.json`, built by `packages/chess/scripts/build-opening-check.ts`). The bench reads only the games played on it and adds made-up
  lines, marked as such; its table adds the answers up (`openingSum`). Scene `duel-check-openings`.
- **Looking back in play** (Dec 30; [2026-12-30-looking-back.md](../decisions/2026-12-30-looking-back.md)): `duel-back.ts` (`useLookBack`), used by `DuelPlay` for both screens: arrows by the phone's draw button, the arrow keys on a computer.
  The board takes nothing meanwhile, so the hook sounds the game's own moves and plays a waiting premove. Tests: `e2e/focus-mode.spec.ts`.
- **The pieces taken** (Dec 30; [2026-12-30-captured-pieces.md](../decisions/2026-12-30-captured-pieces.md)): left of each clock on both screens and a computer's end page. `captures.ts` `takenIn` counts them from the moves (pure, for
  every mode); `layTaken` says where each goes (by its drawing's width, `PIECE_INK`) and `Captured.tsx` draws them in a room that fits all 15 (`ROOM`). The name, medal, pieces and clock end 7 px from the board as drawn (`.dv-strip`, `--off`; medals: `emblem-ink.ts`), the clock with no box; a phone's rank is its medal alone, and the name gives way. Looking back shows the pieces taken by then.
  See it: `?scene=duel-mid` (`&focus`, `&long`, `&all`, `&none`, `&offer`). Tests: `captures.test.ts`, `e2e/focus-mode.spec.ts`, every key size.
- **The winner's champion on the final board** (Dec 28; [2026-12-28-finisher-1v1.md](../decisions/2026-12-28-finisher-1v1.md)): `DuelPlayerView.champion`, set by the server as the game is made (`wornInDuel`, in the read PLAY
  makes; the Cup's too; a practice player's is picked once and stored with its account, like its items: `seedChampion`, [accounts.md](accounts.md)). App: `duel-finisher.ts` (whose, when, a phone's hold), `BoardFinisher.tsx`, `FINISHER.board`; both files asked for as the players meet (`askDuelChampion`), and nothing waits for one; one that fails never loads the page again (`afresh`'s `quiet`). Once he's done, a phone's end page waits only for words in the chat's box. It comes
  about 4.3 s after the end, so a test that waits for it there needs more than 5 s. See it: `?scene=duel-win&finisher&who=ninja` (`&king=`, `&end=`, `&chat`, `&watch`). Tests: `duel-finisher.test.ts`, `finisher.test.ts`, server `duel-champion.test.ts`, `e2e/finisher-1v1.spec.ts`.

- **The end page since Dec 13** ([2026-12-13-end-screen-one-spot.md](../decisions/2026-12-13-end-screen-one-spot.md),
  [2026-12-13-duel-chat-window.md](../decisions/2026-12-13-duel-chat-window.md), [2026-12-13-pgn-download.md](../decisions/2026-12-13-pgn-download.md),
  [2026-12-13-end-screen-cutoffs.md](../decisions/2026-12-13-end-screen-cutoffs.md)): `EndRewards` (since the same day on every end page: [2026-12-13-end-b-everywhere.md](../decisions/2026-12-13-end-b-everywhere.md)): RP and XP
  share one spot (`.es-spot`, RP's number first, then XP's in its place), and under it the plate (mockup B): the rank's emblem at 48 px on the
  left, the rank's row and the level's row beside it (`Track row`: the name and the landed gain, then the bar and "43 / 80 RP"), the rank's
  fill in its tier's color (`rankColor`). Under Home one small row: "Download PGN" (built on the device, `@chessroyale/chess/duel` `gamePgn`)
  and, on a computer or a sideways tablet, "Open chat" (the chat in a window, `ChatWindow`; a red dot for a line that came while closed);
  phones and the upright tablet keep the chat at the end. The coin strip sits 2 px in on the left, 4 on the right (its ring and shadow whole
  inside the column's clip). Since Dec 17 ([2026-12-17-end-page-sizes.md](../decisions/2026-12-17-end-page-sizes.md)) a
  computer's panel is zoomed at most its column's width over 340 px, and scaled (`--es-u`) at most to what the column's own height holds with the
  quest rows shown (`.dv-side` a size container; `--es-b` in styles.css; least 0.6, 0.55 for four quests and the scoresheets line at 900 × 700).
  The coin strip's words are 9 px, its "No coins: …" line 10 px (two even lines when long); the quest bar is 40 px so the goal shows whole; the review board is never wider than its column (test:
  `ranked-tiers.spec.ts`, "the end page fits its window"). Your own profile's Recent Matches: a "PGN" pill on each 1 v 1 game (`GET /api/1v1/games/<id>.pgn`, its players
  only, while its moves are kept: server `ranked.ts` `duelPgnOf`; `RankedRecentGame.game` and `.pgn`). Tests: `ranked-1v1.spec.ts` "real
  screens", `ranked-tiers.spec.ts`, chess `duel-pgn.test.ts`, server `ranked-store.test.ts` "a game's PGN".
- **Ranks in the game** (Nov 26; [2026-11-26-duel-rank-popup.md](../decisions/2026-11-26-duel-rank-popup.md)): each strip shows the
  player's emblem (24 px; an empty box in placements) by the pill, one button: a tap opens Ranks (`RanksSheet` in `DuelRankPill.tsx`,
  over `components/Sheet.tsx`): every rank from core's `rankSteps()`, highest first, with its emblem and starting RP, Placement last, the
  tapped player's row marked. Since Dec 13 ([2026-12-13-ranks-fold.md](../decisions/2026-12-13-ranks-fold.md)) folded by tier: the top two
  are rows of their own, every other tier one row (a tap unfolds its divisions I to V; the marked rank's tier and your own start
  unfolded), the pop-up one height (`.rk-sheet`), only the list scrolling. Since Dec 30 your own rank opens it too, on home and on your two profile
  pages (`RankTap`, which the strips' button is as well); home's is the shown mode's, with 50 v 50's or Squads' name in its title and that
  mode's placements (`e2e/home-card.spec.ts`). Tests: `ranked-1v1.spec.ts` "ranks in the game", core `ranked.test.ts`.
- **Country flags** (Dec 6; [2026-12-06-country-flags.md](../decisions/2026-12-06-country-flags.md)): each strip shows the player's flag
  (`components/CountryFlag.tsx`, the emoji at 12 px) 2 px after the name, whole, the name cut before it; only in the game's strips (never
  the stage). It comes from the account as the player joins (`DuelPlayerView.flag?`; [accounts.md](accounts.md), "The 1 v 1 flag"), and
  your own in a bot or town game from your profile. To fit it, the strip's gaps are 5 px (4 inside the name area, 1 in the rank button)
  and the pill's padding 3 px, so every name that fit at 360 px before still fits. Windows gets the Twemoji flags font, added only where
  flags don't draw. Tests: `ranked-1v1.spec.ts` "ranks in the game" and "Settings' 1 V 1", `server/test/country-flag.test.ts`.
- **The board on a computer** (Oct 29; docs/decisions/2026-10-29-desktop-board-size.md, [board.md](board.md)): the window's height
  less the room over and under it, never wider than its column. Its vote happens on the same board. **Its frame on a computer with a
  mouse** (Nov 25, mockup round 2: [2026-11-25-duel-layout.md](../decisions/2026-11-25-duel-layout.md); `Duel.tsx` `DuelWide`): no title
  line; the opponent's strip is the top ("1 v 1 · Blitz 3+2" just before their clock), the gear top right level with it, the board the
  window's height less 108 (the two strips: 621 px at 1536 × 730, 848 at 1920 × 960, 928 at 1858 × 1040, 968 at 1920 × 1080), and one
  panel beside it whose top and foot are the board's (to the pixel at 100%, 125%, 150% and 200%: at 125% and 150% the box is rounded to the
  board's step too), the gaps either side of the board equal (Eric's column rule, Nov 25 round 2: the gap to the panel is the screen's left
  padding; 62 px both sides at 1536 × 730, 47 at 1920 × 960 and 1858 × 1040): the chat over one row (Offer a draw | Resign, greyed until they apply; a draw
  offer's words, Accept and Decline take the row); "Your move" a chip by your clock, never narrower than its longest line and never with their name in it ("Their first move: 28 s", Dec 22); a long name beside a long rank shrinks, to 11 px at the least (`useFitLines`). The end page is the same frame. On a phone the
  rank gives up its points first, then the name shrinks, and only a name still cut at 11 px leaves the rank's emblem alone (`data-tight`, Dec 23). A phone and a touch
  tablet keep their layouts (the title line, the panel under the board). There the panel keeps its room from the vote to the end (Dec 11,
  nothing shifts): the status line (blank under the Timer) and the draw row (Offer a draw greyed until play), so the chat never moves. The draw row is one 40 px
  row for every name (an offer's words on two lines, dots at the very end), and a clock always has "10:00"'s room, so names are fitted once (Dec 24).
- **The mode** (Eric, Oct 16): "1 v 1 · Classic chess". Normal chess between two signed-in players: checkmate wins, real
  clocks, no power-ups, no engine scoring. One tap queues (`/1v1`, or `startRanked1v1()` from any screen); no
  settings. Online needs an account wherever sign-in is set up (`mayPlay`, as every mode), so guests and under-13
  devices can't queue there; banned players can't either. (A guest's one 50 v 50 a day, Dec 2, is never read into the mode ranks:
  [accounts.md](accounts.md), "What a guest may play".)
- **From a town table** (Nov 27; [town-square.md](town-square.md), "Ranked at the tables"): the same queue with `town=1` on the first ask;
  paired, the matchmaker tells the hub before the code goes out (`townMatch`, until the batch's deadline: `seatWaitMs` from its start).
  The game is a town game only on the town's word (Dec 3, [decision](../decisions/2026-12-03-ranked-free-dodge.md); `town=1` is only the
  app's hint): once the hub has seated the pair, `DuelGame.townSeated` marks it (whoever searched from the town then counts as told of it:
  everyone there sees them seated; one who searched from home doesn't, #1195's review S2, and a `townSeated` that throws frees the table, S3), and it tells the hub when it ends (its close's last try after the close, never awaited; a game already gone
  frees its table at once). Only such a game takes watchers, signed in and never its own players (`/ws?watch=1`: the game's messages,
  never chat or outcomes; one hello, refusals as close codes, `WATCH_REFUSED`). Cancel while the pair is being seated waits for it and
  answers the game, which the Worker hands to the game (called off, or their dodge once they were told of it).
- **The test ladder** (Dec 12, admins only; [decision](../decisions/2026-12-12-test-ladder.md), `server/src/test-ladder.ts`, `TEST_LADDER`): turned on in Settings → Testing for your own account (`users.test_ladder`), the queue seats you against the server's bot after 2 to 5 s; the room plays it (`botActs`), and the match menu has Win and Lose once both first moves are made (`testWin`, `testLose`: a resignation with no leave fee). Only your rank moves (`recordTestLadder`; XP and coins as any game). The game's row has `test_ladder` 1, no `pre` and `fair_at` set, so fair play never reads it; the account is in `LEFT_OUT` and its public profile shows no 1 v 1. Reset, or turning it off, puts your 1 v 1 rank back to the start. An admin session older than `ADMIN.sessionHours` is answered as every admin route answers it (`staleAdmin`: 401 and its "sign in again" line, Dec 13; it was "Not found"), and Settings shows that line under the greyed switch. A game is recorded only while the switch is still on; one test game at a time (the queue's `duelOpenGame`, `duelSeated`); while it's on, no one else sees or feels the climbed rank (Squads' badge, the Cup's seed and list, a first mode seed); an account no longer an admin is switched off as it queues. Tests: `server/test/test-ladder.test.ts`, `ranked-1v1.spec.ts` "the test ladder".
- **Its kill switch:** `PAUSE_RANKED1V1` ([ops.md](ops.md) "Kill switches"): the queue answers 503 with "1 v 1 is resting
  for a bit. Back soon."; games already running finish.
- **The queue** (`matchmaker.ts`'s duel mode, `queue.ts` `PAIR_BY_RATING`, core's `pairUp`): the Matchmaker object for
  `ranked1v1-default` (and a test's `?pool=`). The first ask reads the player on the server (`duelEntrant`: the
  account's name through the name filter, the inventory's look, the rank, the hidden rating) and makes a ticket; one ticket
  per account (a second tab or device is the same ticket, also while it's being seated, and an account never meets
  itself; Dec 3: while the account's last game is still open, a first ask is never put in line: since Dec 24 it's answered with that game,
  so PLAY on any device goes back into it, [matchmaking.md](matchmaking.md)). The first ask is answered with its
  ticket at once (paired if someone is there), so a Cancel always has a ticket to name (Dec 31, [decision](../decisions/2026-12-31-first-ask-at-once.md)). The app asks again at once with it (each of these waits up to `CAPACITY.queue.holdMs`): `{ searching }`
  until paired, then `{ code }`. Pairs: the longest wait first, with the closest hidden rating within
  `startRange + perSecond × seconds waited` (the longer wait's) `+ perRd ×` the larger of the two deviations (as they
  stand that day), at most `maxRange` (`RANKED_1V1.match`: 100, +10 a second, +1 × deviation, 1000; so two players in
  placements, still uncertain, meet at once, and settled ones at 160). **Rank Protection's new accounts** (Eric, Dec 2;
  `RANKED_1V1.newAccounts`; [the decision](../decisions/2026-12-02-rank-protection.md); numbers `reports/rank-protection.md`): an account
  with fewer than `games` (10) rated games is new (the ticket carries `games`, read by `duelEntrant`; a ticket without it is
  established, and so is a resident's; a pooled ticket keeps its games). Two new accounts meet within the range plus `widen` (300); a new account and an established player meet only when
  neither has anyone of their own kind in range and the longer wait is `crossAfterMs` (20 s) or more. A resident takes a person's
  game only as matchmaking.md says (`residentMayJoin`; Eric, Dec 29), and a pooled new
  account's whatever else the resident could do (queue.ts `residentTakes`, core pairUp's `anyKind`), as the pooled meet nobody else. Two accounts on one browser never meet (fair play's device
  cookie, hashed, on the ticket); it's a cookie the browser sends, so another browser, a private window or cleared cookies get past it
  (Dec 3: the page said "one device"). A ticket is only made with its player: one being seated (its game opening) is
  still known, so its ask waits for the game; a game that couldn't be opened (`create` answered no, or the call threw)
  puts the pair back at the front of the line at once, still searching, and the next batch tries again (a second later,
  or at their next ask); one the queue doesn't know (gone while the app slept, or made up) is answered `expired` and the
  app asks afresh. A server error under a search that's on (every deploy restarts the matchmaker mid-ask) is asked again, `RANKED_1V1.searchRetries`
  times in a row ([decision](../decisions/2026-12-24-updates-under-open-pages.md)), the stage saying "Reconnecting…" meanwhile; a 503 with a message (a paused mode) is shown at once. Cancel takes the ticket out (one still on its way back with the first ask is canceled when it
  comes; each search names itself, `queue.ts` `SearchId`, so that late cancel never ends the game of a search begun since, Dec 23,
  [decision](../decisions/2026-12-23-late-cancel.md)); a ticket paired already ends that game for its player (`DuelGame.abandon`): called off and nobody's dodge if they
  never connected to it and weren't yet told of it (pressed before the code reached them), else their own Abort or Resign ("Leaving
  early", below). PLAY's search has no box since Dec 17 (Dec 3's "Play a bot while you wait" and Keep waiting went): after
  `fewPlayersSeconds` (45) its line says "Expanding the search…", and its row offers a random boss fight instead (the stage, below). A town
  table's search keeps the box at the widening only, with Play a bot (unranked), which ends the search.
- **Colors** (Eric, Nov 25; [2026-11-25-duel-color-balance.md](../decisions/2026-11-25-duel-color-balance.md)): as a pair is seated, core's
  `firstGetsWhite` from each player's colors in their last ranked games (`recentColors`, read with the ticket): never a third in a row on one
  color when the other can take it (both stuck: the longer run switches), then more Black over the last `colors.recentGames` (10), then
  Black last, then a coin. No White edge in the rating. Bot and town games keep theirs and don't count. Tests: core `ranked.test.ts`,
  `duel-queue.test.ts`, `ranked-store.test.ts`, the e2e's second game.
- **The stage** (Eric, Oct 16: "your character's sitting there, and then there's like kind of this empty platform thing
  like waiting, and then when your opponent joins, like their pawn loads up next to you"; `components/DuelStage.tsx`,
  styles `dv-st-`; why: [docs/decisions/2026-10-16-ranked-1v1-versus-screen.md](../decisions/2026-10-16-ranked-1v1-versus-screen.md)).
  The search and the versus moment are one screen, in the home screen's frame (the side menu stays on a computer; its
  pages browse with the search going, below; during the versus moment they ask first, as on the board, [2026-12-23-versus-menu-asks.md](../decisions/2026-12-23-versus-menu-asks.md)):
  - **searching** (PLAY's; Eric, Dec 17: [2026-12-17-duel-search-puzzles.md](../decisions/2026-12-17-duel-search-puzzles.md)): "1 v 1 /
    Classic chess" at the top; your dressed pawn drops onto a platform on the left (gold rim), your name and rank under it; on the right
    an empty platform, a faint pawn's outline breathing and rings rising off it, "Finding opponent…" and the time waited under it
    ("Expanding the search…" after `fewPlayersSeconds`: the search widens by itself, no Keep waiting). Under them, once you've asked for it, a puzzle board
    (`components/SearchPuzzle.tsx`, `search-puzzles.ts`, `SEARCH_PUZZLES`): 100 Lichess puzzles (CC0, `search-puzzles.json`), their
    difficulty in 1 to 5 filled and hollow stars and "Hide puzzles" over the board, Retry (text and ↻) under it flush right, each 7 px from it (Dec 30, `--pz`); the other side's
    moves play themselves, a wrong move shows red and is taken back, no skip; solved, a word in the board's middle, then the next (at
    random, unsolved on this device first). "Hide puzzles" (Dec 26, [2026-12-26-hide-puzzles-whole.md](../decisions/2026-12-26-hide-puzzles-whole.md)):
    the whole of it goes, the pawns as big as with no puzzles in the game, a small "Show puzzles" over the row's right end; saved to the
    account (`users.puzzles_off`, `usePuzzles`) and nothing loads, in Auto chess too. Never chosen is hidden (Dec 30,
    [2026-12-30-puzzles-by-asking.md](../decisions/2026-12-30-puzzles-by-asking.md)), and the first search of either kind has a bubble over
    "Show puzzles" that asks (`ShowPuzzles`, once per account on a device: `firstPuzzlesOffer`), in the room the foot keeps, so nothing moves. (Where the page is short, the pawns give the board the
    room, Dec 22: `.dv-puzzling`.) A tap within `SEARCH_PUZZLES.hideTapMs` of the last change is ignored. At the
    bottom one row: Back (home, still searching: below), Inventory (your inventory, still searching), Random boss fight (a solo boss battle
    against a random boss on this device, the search going on; not kept or recorded, and a found game ends it with the found sound; its
    result's Home is the stage again, Play again another), Cancel. At a town table the stage is the older one: Cancel, and at the widening
    the "Expanding the search" box (Keep waiting, or a bot). The search starts only once the stage can be drawn (the match's chunk
    loaded: App.tsx `searchOnceDrawn`, Dec 21, [2026-12-21-duel-search-after-stage.md](../decisions/2026-12-21-duel-search-after-stage.md)),
    so a player who meets a waiting opponent at once still sees the whole versus moment;
  - **found:** while the game object waits for both players the right platform stays empty ("Opponent found…"; loaded again at the
    game's address, no words, their room kept, Dec 24: `snap.back`); as the
    versus moment starts the opponent's pawn drops onto it (0.42 s), their name and rank rise in under it, "VS" pops in
    between, and "You play White" (or Black) takes Cancel's place. It holds for the rest of `versusMs`, then the board
    (the bot game: the same, with the bot's pawn);
  - **sizes on PLAY's search:** the stage is the window's height: the pawns at most 22% of it (300 px), the board right under them at
    most 76% of the width, the room's height and 440 px (Eric, Dec 17: smaller), with a buffer of 36 to 40 px over the row, the row the same four on every device; its versus moment keeps that frame (the line in the
    puzzle's place, the row greyed), so the pawns never move. Beside a pawn under 189 px the rank emblem keeps its 48 px and moves inward (`--dv-in`, styles.css, Dec 23), so it
    never covers a crown, and "VS" sits under it. A town table's stage keeps the sizes below;
  - **sizes:** each side half the width (the pawn's box a little wider, into the gutter and the gap), never so tall
    that the stage with "Expanding search" and Cancel leaves the screen, at most 320 px (a computer). The space under
    the stage is always as tall as "Expanding search" and Cancel together, and the names' space as tall as the
    longest name and rank on two lines each, so nothing on the stage moves when the opponent (or the bot) arrives;
  - **motion:** transforms and opacity only (the drops, the waiting rings and outline, a slight breathing of each pawn
    from its foot, "VS"); `prefers-reduced-motion` turns them all off.
- **Browsing while queued** (Eric, Oct 16: "a back button or they can view inventory", "no confirmation needed";
  every queue's since Nov 10: `search.ts`, `components/SearchBar.tsx`, styles `dq-`; home's rows: [hub.md](hub.md); why:
  [docs/decisions/2026-10-16-1v1-browse-while-queued.md](../decisions/2026-10-16-1v1-browse-while-queued.md),
  [2026-11-10-search-on-home.md](../decisions/2026-11-10-search-on-home.md)):
  - **away from the stage:** Back (or Inventory) in the search stage's row (or a computer's side menu) goes home and keeps the search
    going: the queue is the app's (`DuelQueue` in App.tsx), not the screen's, so it keeps asking (and its ticket stays
    known) wherever you are. No confirm. Cancel on the stage still leaves the queue;
  - **home's rows** show it ("Searching · 1 v 1", "Ranked · near your level"; Cancel, Lobby (the stage), Start with bots
    (a bot, unranked), the two asking in place); **the bar,** on every other screen while you browse: a green dot, "Searching 1 v 1 · 0:42 ›" (back to the
    stage, the same search and wait) and Cancel (out of the queue, no confirm; the page stays). Under the maintenance
    banner; its height is `--qbar-h`, which `--banner-h` adds to the banner's `--maint-h`, so the page starts under it;
  - **few players:** at `fewPlayersSeconds` the bar turns gold and says "Expanding search · 0:45 ›"; its words take
    you to the stage, where Keep waiting and Play a bot (unranked) are. Keep waiting is the queue's (`keepWaiting`), so
    it holds as you come and go;
  - **found while browsing:** a sound (`bannerStart`) and a buzz (`navigator.vibrate`, 90-60-160 ms; none while sound is
    off), the page you were on closes, and the stage opens with the game's waiting and versus moment as ever;
  - **another mode while searching** (home's PLAY greys; the Boss raid's choices, Boss alone, a lobby made or joined):
    "Leave the 1 v 1 queue?" / "Starting this ends your 1 v 1 search." / Stay, Leave queue: the only confirm (any
    queue's name). Anything else that puts you in a match (an invite's lobby, a party's) ends the search;
  - **a reload** carries on with the search (`savedDuelQueue`: its ticket, when it began and its test switches in the
    tab's sessionStorage after every ask; dropped when found, cancelled or refused, or 2 minutes after the last ask):
    on the stage from /1v1, else in home's rows or the bar. A refusal while browsing (the mode resting) brings you to the stage,
    which says why.
- **A game** (`duel-room.ts`, pure, around the rules in `@chessroyale/chess/duel`; `duel-do.ts`, the `DuelGame` object):
  - **waiting** for both players' sockets (seats by account: a reload or another device of theirs goes straight back
    in), at most `joinSeconds` (10), or it's called off ("no_show", nothing recorded);
  - **the way back** (Dec 24): this device keeps the game's code (`brc.1v1.current`, duel.ts `keptDuel`) from its first word to its end, a
    resign or a leave, so the app opened at `/` goes back into it (`duelRejoin`, App.tsx; its status asked first). Newest game wins;
    The account not loading shows home, as with no game kept; come late, it takes you in only from an idle home (App.tsx `homeIdle`).
  - **versus** (`versusMs`, 2.5 s): the "found" moment on the stage (above): both players' pawns, names and ranks;
  - **the vote** (`voteSeconds`, 10; Eric, Nov 25, was 5): three zones on the game's own board (ranks 4 and 5; Bullet, Blitz, Rapid left to
    right from either side), each player's dressed pawn off the grid on their own side's line between their second and
    third ranks. Drag it into a zone, or tap a zone (your pawn glides there, picked up first or not: `VoteZoneHits`, Eric's rule
    for every pawn vote); it can change until the vote closes; the other's moves live. Once both have picked it closes
    `voteBothPickedMs` (1 s) after the second pick, never later than its own end (a change in that beat counts and doesn't put the
    close back); the room sends both the game with its new close. Residents and the bot pick 1.5-5 s in (`RESIDENTS.duel.pickMs`).
    [docs/decisions/2026-11-25-duel-vote-and-chat.md](../decisions/2026-11-25-duel-vote-and-chat.md);
    The control is halfway between the two picks (`votedControl`, over `RANKED_1V1.voted`; the times since Dec 28,
    [2026-12-28-duel-times.md](../decisions/2026-12-28-duel-times.md)): both Bullet 1+1, Blitz 5+3 or Rapid 10+0; neighbors, the one
    between (Bullet and Blitz 3+2, Blitz and Rapid 7+2); Bullet against Rapid, or no pick, Blitz 5+3; one pick counts alone. The control's id is
    stored with the game, so an id keeps its numbers for good and a new time gets a new id (`controls` keeps the old 2+1 and 10+5);
  - **the start** (Eric, Dec 13; [2026-12-13-duel-start.md](../decisions/2026-12-13-duel-start.md); the protocol's phase `overlay`;
    `DuelVote` keeps its layer from the vote, so the pawns are never drawn again; classes `dv-sx-`):
    - **the vote's result** (`overlayMs`, 1.5 s): the zone the control belongs to (its name's speed: Blitz 3+2 is Blitz's, Rapid 7+2 Rapid's) flashes
      green with the 50 v 50 vote's pick (`.vote-zone.win`, the "select" sound), its label the control, the others faded; the line
      (your strip's chip on a computer) says the control ("Blitz 3+2"). Each pawn stays where it voted; one with no pick goes to where it
      talks. It replaced "Timer: Blitz 3+2" over the board;
    - **the countdown** (`countdownMs`, 5 s): the zones fade, each pawn glides to the middle of the left end of its own fourth rank
      (`duelTalkSpot`: White's a4, Black's h5, outside every zone; [2026-12-13-eight-lines.md](../decisions/2026-12-13-eight-lines.md)), and
      5, 4, 3, 2, 1 pop in the board's middle (Dash's count, `.cc-num`, smaller; black in the light theme, white in the dark);
    - **your lines** through both: your picked quick lines (`QUICK_CHAT.maxLines`, 8) as buttons along your third rank, one a square,
      a to h from your side (a board under 420 px: two rows of four on your third and second ranks, two squares each, Dec 17; a long phrase takes two lines there, Dec 24), under your pawn and clear of the zones and the countdown. A tap says it from your pawn in the town's
      bubble (`readMs` long, or until your next line); the other player's lines come from theirs. It's the game's chat (`DuelTalk`:
      the relay, the limits, mutes, a ban, reports; the line is in the chat box too, a typed one comes from the pawn as well). The
      buttons gray while a line can't go (a guest, chat's opt-in off: a tap asks to turn it on; chat off on the
      device, which shows no bubbles either). The bot game keeps them on the device, its bot greeting once (`RANKED_1V1.bot.greetMs`,
      `QUICK_CHAT.botStartChance`); a resident greets in the countdown. A Weekly Cup game has no zones: the pawns stand where they talk
      from the start. All of it goes when play starts. A spectator's line: "Blitz 3+2 starts in 4";
    - the app runs it by its own clock from the vote's close, from the picks, so a late server alarm can't skip it (Nov 28): play
      starts at `duelStartsAt` (the close + `overlayMs` + `countdownMs`), which the server's own `startsAt` is;
  - **play:** each first move within `firstMoveSeconds` (20; White's from the start, Black's from White's) or the game
    is aborted (no result; a dodge for the side that didn't move: "Leaving early", below). The clocks start after Black's first move; then Fischer: the mover's
    thinking off their clock, the increment on after the move. Ends: checkmate; resigning (before both first moves,
    resigning is Abort); flagging (a loss, a draw when the side on time has a lone king, or a king and one knight or one
    bishop: `canMate`); stalemate, threefold repetition (a position count kept with the game), the 50-move rule (at
    100 half-moves, a mate on that move still wins), not enough material; a draw both agree to (an offer lapses when
    the other player moves; after a decline or a lapse its maker offers again after `drawOfferEveryMoves`, 3, moves of
    their own); a drawn game holds its last position `drawHoldMs`, its reason in the status line (`useDrawHold`). A disconnected player's clock keeps running; back, they're in the same game;
  - **over:** recorded (below), each player told what it did for them (`outcome`), the results up
    `resultsKeepMinutes` (10), then the object deletes everything it stored and its code is free again.
- **Sockets** (Dec 3, the ranked audit's issue 5; [decision](../decisions/2026-12-03-duel-socket-hello.md)): each socket's rate and size
  limits arrive with the online audit's PR #1194 (`socket-limits.ts`, `SOCKET_LIMITS`, messages past them dropped unread), which merges
  first; until then a game's socket has none. A player's first hello on a socket sets the socket's flag before anything is read (#1195's
  review, S4: a burst all took the full path), sends the game, then reads their chat packs, ban and switch and sends the chat (Dec 30, [decision](../decisions/2026-12-30-duel-clocks-and-coming-back.md): typed and quick lines wait till they're read as you join, "Servers are busy" if that fails); a hello again on the same socket is
  answered from the room alone (`rewelcome`): that socket only, nothing read or stored, so a flood reaches nobody and the other player's
  clock doesn't pay for it.
- **Timing** is the rules' own: `tick` moves the game on (the vote's close, the start after the result and the countdown, a first move that never came, a
  flag at the moment the clock reached zero), and the object's alarm is the next deadline. However it ends, the side to move's thinking comes off its clock
  (Dec 30). The app keeps the server's times as they come and turns them into the device's in `snapshot()`; only the game's own messages may
  give a turn on screen time back, and the page shown again asks for the game (`sync`). A move after the flag is
  never played. Moves carry their ply, so a move resent after a reconnect is never played twice; a refused move
  answers with the game, and the app's board goes back to it. **A dropped socket** (Dec 17, F04; [decision](../decisions/2026-12-17-duel-reconnect.md);
  `NetDuel`, `linkShown`, `DUEL_LINK`): your status line says "Reconnecting…" (red, in its place); your move is drawn at once over the server's
  game, the turn and your clock running the server's until it answers, its squares in the premove color while reconnecting or after
  `pendingShowMs` ("Sending your move…" then; test: `ranked-1v1.spec.ts` "a dropped socket"; scene `duel-reconnecting`). **A silent socket**
  (Dec 18; [decision](../decisions/2026-12-18-duel-heartbeat.md)): open on both ends with nothing getting through (a phone changing networks),
  which a browser can take minutes to notice. While linked and on screen the app pings (`DUEL_PING`) every `pingEveryMs` (5 s), with each move (`MatchLink.ask`: that ping
  unanswered for `answerMs`, 3 s, or twice the line's trip if slower, reconnects, which says the move again. The ping answered but not the move:
  it's said again on the same socket, then a reconnect 6 s later, then 12 and 24 s apart.
  The 1 v 1 only; Dec 30, `duel-drops.test.ts`),
  and at once when the page comes back; the game object answers through the runtime's auto-response (`setWebSocketAutoResponse`: no wake, no
  socket limit). A ping with nothing heard back for `deadAfterMs` (10 s) drops the socket and reconnects as above (tests: `duel.test.ts` "a
  silent socket", `duel-do.test.ts` "heartbeat", the same e2e). Since Dec 21 all this is `link.ts` (`MatchLink`), the 50 v 50's and Squads' too, and it tries at once when the browser is back online or the page comes back; after `DUEL_LINK.quickTries` tries in a row (about 30 s) they come up to 8 s apart (Dec 22). **Pressed as it drops** (Dec 24,
  [decision](../decisions/2026-12-24-pressed-offline.md)): a vote pick, Resign, a draw offer or its answer goes again once it's back
  (`askAgain`; an offer only if one may still be made), Resign after the screen has gone too (`partingWord`), and a search's ask unanswered
  for `askMs` is made again (at most `askMaxMs`); a Resign stands even if you come back in first (tests: `duel-drops.test.ts`, `parting-word.test.ts`). No lag compensation: the server times each move as it
  arrives. **Premoves** (chess.com's, the board's own: [board.md](board.md), "Arrows, highlights and premoves"): sent as
  an ordinary move the moment your turn shows, so the clock charges one the time from your opponent's move reaching the
  server to yours reaching it, about a round trip (chess.com charges 0.1 s); the bot game, on the device, about a frame.
  Nothing marks a premove for the server (1 v 1 has no timing signal), so nothing a premove does changes a rank.
- **Leaving early** (phase L1, Nov 9; Eric: "Quitting during time control. Yeah, that's fine. Quitting mid-game. Yeah, full
  loss."; the design: [docs/ideas/ranked-ladder.md](../ideas/ranked-ladder.md) section 4; the calls:
  [2026-11-09-ranked-l1-leave-rules.md](../decisions/2026-11-09-ranked-l1-leave-rules.md)). Every number in `LEAVES`
  (settings.ts); the math in core's `ranked-leaves.ts`; who left decided by the duel rules' `conductOf`; nothing from an app.
  - **Who left, and how** (decided once, as the game ends, from who was there then; kept on the room's record as `conduct`
    and sent in the game's view as `left`, which the result card's words follow). A player counts as **gone** only once their
    last socket has been closed `goneGraceMs` (12 s) by then (the room's `goneAt`, set as the last socket closes, cleared as one
    opens; a close the room never heard, a deploy's, counts from when it noticed): a backgrounded phone, a handoff, a reload or
    a deploy isn't leaving:
    - a **dodge** (before both first moves): Abort (also during the versus moment and the vote), a first move that didn't come,
      never connecting (`no_show`: only if the queue told them the code, `delivered`, or they had connected, `seen`; else
      nobody's). Abort or a missed first move with exactly one player gone: the one who's gone (they left first); neither
      gone (within the grace too): the one it's about; both gone: nobody (a server that dropped both looks the same). Before
      the game began (still waiting for both), Abort is the presser's. The queue's Cancel (`DuelGame.abandon` → the room's
      `cancelled`) is nobody's only from a player who never connected to the game (`seen`) and wasn't told of it (`delivered`: the code,
      or the town seating them; Dec 3, as a no-show); from one who is in the game now it changes nothing (Dec 24); otherwise it's their Abort or Resign;
    - a **leave** (after): resigning before your `quickResignMoves`th move (3), or a flag while you were gone and your
      opponent wasn't (abandoning: in 1 v 1 your clock is the hold). A flag that's a draw isn't one;
  - **What it costs** (`recordDuel`, `recordDodges` in `server/src/ranked.ts`): a dodge: no hidden-rating change, the game
    still called off for both, and `dodgeRp` (5, then 10 from dodge level 2) off the dodger's ladder; a leave: the loss as
    ever, then `leaveRp` (10) more (its `points` on the result card and the game's row include it). Never below Wood 5 0; none
    in placements (no ladder yet; the game that completes them included: a leave there is the mark only). A game's write is guarded on each player's ladder as read too, so a dodge's fee landing meanwhile is kept (the
    game is read again). Each is a row in `ranked_conduct`, keyed by player and game:
    a dodge's fee applies only with its own row (its nonce), a leave's only with the game's own row, so a retry, a second
    recording or two at once charge once;
  - **The dodge level** (one per account): +1 per dodge, −1 every `dodgeDecayHours` (12) without one, worked out from the
    dodges kept (never stored). The lockout from ranked by the level a dodge brought: none, 5 minutes, 30, 2 hours, 12 hours
    at most (`dodgeLockoutMin`), from that dodge;
  - **The last 20** (`marksInWindow`): marks among your latest `window` (20) ranked games and dodges (each mark keeps the
    player's game count then, so every clean game pushes the oldest out). 3-4: each search waits 2 minutes before it can be
    paired (its wait for the range counts from when the delay ends, Dec 3: `PAIR_BY_RATING`); 5+: 5 minutes (`delayed`), and home's note says "Finish ranked games to clear your leaves."; 8+ (`lockAt`): 1 v 1 locked
    `lockHours` (24) from the latest mark. Not built yet: the second 8+ in a season (7 days and a fair-play case: phases S1
    and A1);
  - **The queue** (`index.ts`'s `/api/1v1/play`, first ask): a lockout is refused (403 `{ message, lockedUntil, lock }`; home counts it by the server's clock, `now` in `/api/me`, Dec 24); the
    delayed queue gives the ticket `notBefore`, which `PAIR_BY_RATING` won't pair before (the ticket keeps its place), and
    the "still looking" answers carry `delayMs`. Every later ask (with its ticket) reads the standing again (`QueueCore.restrict`):
    a lockout takes the ticket out of line (the same 403), the delayed queue sets `notBefore` once. An ask answered with the
    game's code tells the game (`Matchmaker.told` → `DuelGame.delivered`), once per player. An overloaded database answers either ask
    "busy" (no ticket, `reads.ts` `overloadAnswer`): the app keeps searching;
  - **On screen:** home's line above PLAY with 1 v 1 picked: "You left early: 1 v 1 opens in 4:32" (or "Too many leaves: …")
    with PLAY greyed until it's over (drawn again as it ends), or "3 leaves in your last 20: +2 min queue" with PLAY on (the
    wait starts with the search); the stage's line: "Delayed queue · 1:42" in place of "Finding opponent…" while it counts
    down; home's note (its note slot, shown once per leave: [hub.md](hub.md), "Notices show once"): "You left before the game started: −5 RP" for
    `noteMinutes` (30) unless a game comes after it, or from 5 marks "Finish ranked games to clear your leaves." (the count is in the line); the confirms of the match menu and a computer's side menu (`ranked.ts` `duelExit`, one for both): Abort "The game is called off. Leaving
    before it starts costs 5 RP." (with the lockout it would bring: "10 RP and a 30-minute wait before your next 1 v 1"),
    Resign before your 3rd move "It counts as a loss, and resigning this early costs 10 RP more." (in placements: "…goes on
    your record"); the result card's line after your own dodge: "Left before it started: −5 RP" ("Updating your rank…" until
    it's recorded), its sentence without "No rank change."; the other player's sentence names the one who left, with "No rank
    change." (`calledOff` in `screens/Duel.tsx`, from the view's `left`). A bot's or the town's game
    says none of it. All from `/api/me`'s `leaves` (`RankedLeaves`: the standing, what a dodge now costs, the note), read
    again when an outcome says you left (or 2 s after leaving an aborted game whose outcome hadn't come);
  - **Its kill switch:** `PAUSE_LEAVE_PENALTIES` ([ops.md](ops.md)): nothing charged or marked, no lockout or delayed queue,
    `/api/me`'s `leaves` null (the confirms' words as before);
  - **The other player:** loses nothing, and goes back to the queue as ever (Play again).
- **Quick chat** as in other online matches (`MatchChat`, `ChatPanel`; typed chat for a signed-in player with chat on, as in every
  match since Nov 7), one channel (no teams: every line a player owns goes to both). The app's bridge (`duel.ts`) forwards the chat's
  messages whole, only `to` left off (Nov 25: it copied fields by name and dropped the typed text). Your own typed line always shows;
  when the other player won't see it (their chat off, or typed lines off there) the field's note says so (`typedUnseen`, never for a
  mute); the limits of `QUICK_CHAT`, mute by account on the device (`chat-mod.ts` in the app) and on the
  server (`chatPrefs`), and #252's chat bans (read as each player connects, again at most every `CHAT_MOD.recheckMs` as
  they chat: "mod" refusals).
- **Ranks** (core's `ranked.ts`; Eric, Oct 28: Puzzle Pirates' names, "each tier has numbers 1-5 within it wood 5 being
  the lowest", "80 per division"; [2026-10-28-ranked-tiers.md](../decisions/2026-10-28-ranked-tiers.md)):
  - **The hidden rating:** Glicko-1, each game its own period; a new player starts at
    1500, deviation 350, down to 60 with games, back up with idle days. Every new account starts there (Dec 3: no longer at its
    `users.rating` from other modes, which made a rowless account up to 2400 a seed anyone could farm placements against).
  - **The ladder:** one integer per player: division index × 80 + rank points (Wood 5 0 = 0). Wood, Silver, Gold,
    Paragon, Illustrious, Sublime and Radiant, divisions 5 → 1 of 80 RP (0-2799; each tier 400 points, as the old
    Iron … Diamond were, so a stored ladder kept its meaning on Oct 28). Crossing 80 points is the next division (the
    extra carried), below 0 the one before; no promotion series, no demotion shields; never below Wood 5 0.
  - **The top two tiers** (`topTiers`, `topFloor`), no divisions: **Pearlescent** at `topFloor` (2800, Radiant 1's 80 RP)
    or more and among the 500 highest ladders, **Transcendent** among the 100 highest; their RP count from the floor
    ("Transcendent – 120"). At the floor or more but outside the top 500 a player stays Radiant 1, the RP counting on
    past 80 ("Radiant I – 95"). The place is 1 + how many ladders are higher (equal ladders share a place), counted
    by the server (`topPlace` in `ranked-schema.ts`): only for a ladder at the floor or more, one `COUNT(*)` on the
    `ranked_1v1_ladder` index (the entries above it, never the table), less fair play's engine pool's ladders above it
    ([fairplay.md](fairplay.md)), kept a minute per ladder in each Worker instance. Falling below the floor is Radiant 1 again.
  - **Rank points a game:** 2 × 20 × (the result − the expected result from the two hidden ratings): ±20 between
    equals, more for beating someone stronger, less for beating someone weaker; plus 0.05 × (hidden rating − the
    ladder's rating), that adjustment within ±10 (a draw: half). A win never takes points, a loss never gives them. An established
    player's loss to a new account (fewer than `newAccounts.games` rated games) costs `newAccounts.lossShare` (half) of its points,
    rounded toward less, and since Dec 3 their win over one gains `newAccounts.winShare` (half), rounded down; a new account's own games
    count in full (core `lossToNew`, `gainFromNew`; Rank Protection, Dec 2; the ranked audit's issue 3); the hidden rating moves as ever.
    An established player nets at most `newAccounts.pointsPerDay` (80) from all new accounts together within the pair's `windowHours`
    (`newCapped`; `server/ranked.ts newToday` sums their points, losses included, against opponents new at the time, from each game's
    `pre`; #1195's review S5 and its delta review's M2, [decision](../decisions/2026-12-03-new-accounts-cap.md)). A farm of throwaway
    accounts is bounded at 80 RP a day, not closed.
    **The same two accounts** (Dec 3, `RANKED_1V1.pair`, [decision](../decisions/2026-12-03-ranked-farming.md)): past `gamesPerDay` (3)
    rated games against each other within `windowHours` (24) their games are unranked (the row kept for fair play with `unrated` 1, nothing
    of either rank moved, a leave marked with no fee, the outcome `unranked`: "Unranked game"), and neither gains more than `pointsPerDay`
    (40) from the other in the window (`pairCapped`: the game that passes it gains up to it). `server/ranked.ts pairToday` reads the
    pair's day; Weekly Cup and unranked games don't count, and Rank Protection, the pool's undo and the profile's recent games leave
    unranked ones out. In an unranked game a leave is marked with no fee, since the game moves no rank points, while a dodge costs its fee
    as in any game: it calls the game off before it starts, so its fee is for the other player's wasted wait (#1195's review, nit 3). An unranked game still pays XP and play coins, within XP's own caps: it's a game played (nit 5); since Dec 23
    its win bonus, XP and coins, and a draw's coins grow with the game's length, in full from `pair.fullWinMinutes` (3; core `pairWinShare`,
    `duel-do.ts withXp`; [decision](../decisions/2026-12-23-pvp-pay.md)). Never below Wood 5 0: the points are the ladder's real change (a loss at 3 RP is −3), so what's stored, shown and given back is
    what moved (the same in 50 v 50's `modeMatch`).
    The ladder's rating: 800 at Wood 5 0, +1600/2800 a point (2400 at the top tiers' floor).
  - **Placements:** the first 5 rated games show "Placement N/5"; the fifth places the player from the hidden rating,
    at most Radiant 5 0 (2400). Aborted games don't count.
  - **A player in review** (Dec 3, [decision](../decisions/2026-12-03-ranked-no-hold.md); was a hold that froze their side): their games
    move both ranks like anyone's; the ladder leaves them out (`LEFT_OUT`) while the case is open, a person's ban gives their victims
    their points back (Rank Protection), and a cleared player keeps the games they played. Their dodges and leaves cost as anyone's.
  - **The rank shown everywhere** (Oct 28: `RATING_RANKS` retired): home's line under your name, the profile card's pill.
  - **Kept for the public profile** (Oct 28; `RankedSummary` in core: the decision file has its exact shape): the peak
    (`ranked_1v1.peak`, only ever up), the current win streak (`ranked_1v1.streak`), each game's points by side
    (`ranked_1v1_games.white_points`, `black_points`), and the last 5 kept games (`recent`: when, the opponent by id, name
    and look, the result, your points). Never the hidden rating.
  - **Shown as** `RankView.label` and its emblem (`RankView.emblem`, below), the tier, its division in Roman numerals, an en dash and the
    points, no "RP" (Eric, Nov 25: "remove RP next to names and use Roman ... like Paragon IV - 50"; [decision](../decisions/2026-11-25-rank-pill.md);
    core's `divisionTitle` names a division alone, "Gold III", for the profile card, the end page's bar and the FAQ): "Gold II – 45", "Radiant I – 95",
    "Transcendent – 120", "Placement 2/5"; on the profile (your own: a "1 V 1" section; anyone's, yours as others see it
    included: the public profile's Ranked Standing card, [hub.md](hub.md), "Profiles"; null for a banned player), in the game's strips (the pill only) and the versus moment, and on the result card ("Gold II – 45
    (+18)", "Placed: Gold IV – 25"). With 1 v 1 picked, the home screen's panel under its RANKED row reads
    `ranked1v1Rank()` (`packages/app/src/ranked.ts`): "Your rank: Gold II – 45". Each tier's pill color is its
    emblem's main color, 4.5:1 or better on both themes.
- **The season ladder** (Nov 25, [decision](../decisions/2026-11-25-ladder.md); the page: [hub.md](hub.md)): `GET /api/ladder?mode=1v1` (`server/src/ladder.ts`) answers `{ season, mode, total, rows, you }` (`total` not shown while `PLAYER_COUNTS.show` is off, Nov 29)
  (core's `LadderAnswer`, numbers in `LADDER`): the top 200 read in order from `ranked_1v1_board`, places shared by equal ladders, their looks in one read; `total` and your place from
  `shownAbove` (the top tiers' count). `LEFT_OUT` (banned, under review, the engine pool, test accounts, closed accounts (Dec 2: seen as deleted ones) and an admin's test ladder (Dec 12)) is left out of the list, the count and every place, the top tiers'
  too. Residents are on the ladder like anyone ([decision](../decisions/2026-12-03-residents-on-ladder.md)). The rows and count are kept `LADDER.cacheSeconds` (60) in each Worker instance (a `Map`, as `topPlace`); `ladderFor` puts your fresh row in your copy, so a left-out player's answer is an honest player's in that spot. Someone newly banned, pooled or
  in review stays in the kept list (and `topPlace`) up to that minute. 50 v 50 (`?mode=50v50`) and Squads (`?mode=squads`): their own ladders while each mode's rank is recorded (else 404; "Mode ranks" below). No seasons are stored: "Season 1" is all, and the Handbook says so ("It has no end date yet, and your rank stays where it is while
  you're away"; Dec 3). A season's end and inactivity decay are Eric's design call (the ranked audit: today a top-100 place is kept by
  never playing again).
- **Mode ranks (50 v 50, Squads; designed Nov 27, recorded since PRs 3 and 4, Nov 30, on for players since Dec 5):** a rank each on these tiers,
  from placement and engine score against the lobby (Squads: placement alone); [docs/ideas/mode-ranks.md](../ideas/mode-ranks.md). The
  math is core `mode-ranks.ts` (`MODE_RANKS`); how it's stored: "Mode ranks" below; the screens: R2 (Dec 5). Bots never count: a
  squad's strength is its people's mean (ranked fill bots play at it), each member's step scaled by their share (softened, so
  teammates' RP differ only a little); last place (among the real players who stayed, behind a real player: both modes since Dec 5) never
  gains RP, and 1st wins over last; a loss's catch-up
  scales with the loss; `crowdRankOf`/`squadsRankOf` give one player's change ([the fix round](../decisions/2026-11-29-mode-ranks-fixes.md)).
  **Measured** (PR 2, Nov 30: `packages/sim/scripts/mode-ranks-sim.ts` → [reports/mode-ranks.md](../../reports/mode-ranks.md)): Eric's
  lobby cases hold, throwing never pays, few real players work; 50 v 50's `fullField` 3 → 2. **PR 1b** (Nov 30,
  [the note](../decisions/2026-11-30-mode-ranks-pr1b.md)): each mode's expected score reads a rating gap `spread` times smaller
  (`modeExpected`; 50 v 50 9, Squads 1.05), so its hidden rating settles on 1 v 1's scale (it had bunched: 76% in Paragon) and the
  tiers, seeds and bot curve read it unchanged; Squads' equal place counts as expected, not ½ (`squadPairScore`), so solo and duo
  squads settle where full ones do. `spread` is the one setting per mode to retune after launch (its comment says how).
- **The emblems** (Eric's set, approved Oct 28: a chess piece in a cut-gem badge; d5 plain, d4 studs, d3 wings, d2 a
  crest, d1 a gem crown and a wide glow; Pearlescent and Transcendent 2 s loops):
  - **The drawing** is `packages/app/src/characters/rank-set.ts` (as drawn on `claude/boss-art`, a8d5aa57; only its
    imports changed). `npx tsx scripts/bake-emblems.ts` bakes it into one picture, `packages/app/src/emblems/rank-emblems.png`
    (384 × 432, 22 KB: a row per tier, its divisions 5 → 1; a row per top tier, its 8 frames), with
    `rank-emblems.ts` (each emblem's cell, its frames and times, a hash the test checks against the drawing). No art
    code runs on a device.
  - **Shown by** `components/RankEmblem.tsx`: a cut of the picture in a box of 48 × `scale` px (whole steps, smoothing
    off), always that size with or without an emblem (placements, a bot) and before the picture loads. The loops
    step along their row by a CSS transform (8 steps in 2 s: no script, no repaint per frame), still on their first
    frame under reduced motion. Nothing of them in the town's frame loop (the town shows no rank).
  - **Where:** the stage (each pawn's inner top corner, facing each other above "VS": 48 px on a phone, 96 on a
    computer; it lands with its pawn), the result card (your rank after the game: a division or tier up shows the new
    one; its room kept from "Updating your rank…"), home's 1 v 1 panel (48), the profile's 1 V 1 section (96), the public profile's Ranked Standing card (drawn at 96 on a phone, 144 on a
    computer; shown at the mockup's 109 and 141), and the
    FAQ's ranks entry (each tier's division 5, Gold's five divisions, the top two). The in-game strips keep the pill
    alone (the board's room).
  - **An admin's `?rank=`** (`rankFromSwitch` in `ranked.ts`): `?rank=gold-3`, `?rank=wood-5`, `?rank=pearlescent`,
    `?rank=transcendent` shows that rank (45 RP into a division; 120 RP for a top tier) in place of your own on your own
    screens (home, the stage, your strip, the result, your profile, even before a game), only where
    `testSwitchesAllowed()`; read once as the page opens. A player's is ignored.
- **Coins** (since Nov 25: [2026-11-25-play-coins.md](../decisions/2026-11-25-play-coins.md)): a ranked game pays play coins as
  every counted game does (`PLAY_COINS`, paid with its XP by `duel-do.ts withXp` → `server/xp.ts grantXp`; [shop.md](shop.md), "Play
  coins"), plus the bonus's win (15) or ranked draw (5); none for an aborted or a bot game, nor for a player fair play holds. The
  outcome's `coins` is the grant's play coins and bonus; the end page shows them in the coin strip under the XP box (Nov 25). A grant D1 fails is tried again at once (3 tries); still
  failing, the recording's try fails after `recordDuel` and the room keeps its answer (`DuelRecord.ranks`): the next try (as below) goes
  on from it, never recording the game twice, and pays once (the grant is keyed by the game); the players hear their outcome once it's
  all in (Nov 25, the review's M1). A game whose old `ranked:<id>:<color>` coins went in before a deploy pays no play coins on top
  (m3). Ranked's own coins (`duelCoins`, 2.4/1.6/0.8 a minute, 20 paying games a UTC day) are gone; the row's `coin_day` and
  `coin_games` keep what they had and are no longer moved.
- **Recording** (`ranked.ts`, `recordDuel`): one D1 batch per finished game: the game's row, both players' ranks (from
  both records as they stand now); no coins of its own since Nov 25. The game's row goes in only if neither player's record changed since it
  was read (another game of theirs ending at the same moment), and everything else applies only if that row is this
  recording's (its nonce), so a game is recorded once; a row that didn't go in is read again and retried. The object
  starts a try at the end and again on any wake while no outcome has come back (15 s after the last try started for 4
  tries, then every `recordRetrySeconds` (60) up to `recordRetryHours` (24) after the end, Nov 10; the room waits to close
  for it, then says so on the ops page: a slow failure, an eviction, a deploy or a D1 outage loses nothing); a game
  already in answers each player's rank as it stands. A game on a test's clock where `TEST_SWITCHES` isn't "1" records nothing ("Unranked game").
- **The bot game** (`BotDuel` in `packages/app/src/duel.ts`): "Play a bot (unranked)" plays on the device by the same
  rules, the same vote (the bot picks at random) and the same board: Maia at the player's hidden rating (the first
  queue answer's `botRating`; the bosses' human-like engine, its own draw, `BOSS_BRAIN` temperature and top-p) when
  that's within `bot.maiaMin`-`maiaMax` and Maia may run here, else (while Maia loads, or no answer in 1.5 s) the
  bots' stand-in up to `BOT_STAND_IN.upTo` (`botStandIn`, its values its own and never the bosses'; Dec 24, [decision](../decisions/2026-12-24-town-bots-no-maia.md), numbers
  [reports/town-bots.md](../../reports/town-bots.md), sim `packages/sim/scripts/town-bots.ts`), Stockfish at that strength above it
  (`playAtElo`, 1320-3190). It thinks within `bot.thinkMs`, never more than `clockShare` of its clock; an engine that errs or
  hangs is given up on `bot.stallMs` past the think and the bot plays a legal move at random (Dec 2: a bot that sat on its turn
  for good). While the page sleeps on the bot's turn its clock doesn't run (`wake`, `bot.sleptMs`); on yours, yours does. **Your draw offer** (Dec 2, `docs/decisions/2026-12-02-bot-draw-offer.md`): the bot answers `bot.draw.answerMs`
  after it, from the ticker (an offer standing is always answered), by `botTakesDraw` (`packages/chess/src/duel/bot-draw.ts`)
  on its Stockfish's quick look (`evalNodes`) if that's back in time, else the material: clearly worse, it takes it at any
  point; level or worse past `fromPly`; about level with few pieces left; otherwise it declines. The offer never holds your
  moves, clock or menu. A declined or lapsed offer of yours, from a bot or a person, is said in the offer's place ("<name>
  declined the draw", `useDeclined` in `screens/Duel.tsx`) until your next move. Residents (ranked, on their host) already
  answer every offer within 1 to 4 s by their own rule (`acceptsDraw` in `scripts/residents/play.ts`), left as it is. No chat, no rank, no coins, nothing recorded. The town square's bots play the
  same game (`town`: the bot's name and rating, no versus moment, Maia's loading step before the vote, "Casual game",
  "Back to town"; [town-square.md](town-square.md), "The bots and playing them").
- **Fair play** ([fairplay.md](fairplay.md), "1 v 1"; Dec 1): every ranked game is checked. Between two people its outcome asks
  both players' apps to score its positions after the book and opening theory (`DuelOutcome.judge`; app `duel-judge.ts`, in the background on its own
  engine, nothing shown), each player's moves taken from the other's device and checked against their own's; against a resident
  both are asked as ever and the residents' program's scores of the person's moves are the ones used (`judgeAsks`, `acceptJudging`), as it scores any ply two people's devices didn't
  agree on. The deep check on our residents' host reads suspicious games first ([fairplay.md](fairplay.md)). A player whose recent games, or one game, read as an
  engine's goes to review (off the ladder while it's open, as below); never a ban. Reports from the profile, as everywhere (opened from the game, a report names
  it). The game's row keeps each side's hidden rating, deviation and games before it (`pre`, written by `recordDuel`).
- **The first-time vote hint** (`components/VoteHint.tsx`, shared by every pawn vote): "Drag your pawn into the speed
  you want" at the foot of the board, the first time a device meets a pawn vote (`brc.voteHintSeen`), until the pawn is
  dropped or the vote ends.

- **The tutorial's match** (Dec 23; `packages/app/src/tutorial/duel/`): the real screens over a scripted `DuelSession` on
  this device (`demo.ts`), its moments played by the game's own rules, its clock standing still at each. Nothing is sent, paid or kept; your rank there is a borrowed
  Wood III. Your opponent's strong moves lead to the report sheet, then to how we look for a cheater (Jan 1). His fair play lines say only what the code does: an engine's three choices on
  the board (drawn by the `arrows` prop of `DuelFront`), then two pages of its own: how a move is checked
  (`Check.tsx`, Dec 31: both devices' answers go to our server, and one that's wrong is thrown out; drawn in CSS, each scene plays once, still with motion off) and an example case (`Case.tsx`; its ten bot games and the move he points at: `case-games.ts`),
  never a number a check uses, nor anything about a person deciding a ban. A screen
  that loses a `data-tut` name a step lights fails `test/tutorial-duel.test.ts`; `e2e/tutorial-duel.spec.ts` plays it all. Decisions: [Dec 23](../decisions/2026-12-23-tutorial-duel.md), [Jan 1](../decisions/2027-01-01-tutorial-strong-moves.md).

## Mode ranks (50 v 50 recorded: PR 3; Squads: PR 4, Nov 30; on for players: Dec 5)

The design: [docs/ideas/mode-ranks.md](../ideas/mode-ranks.md); the calls:
[2026-11-30-mode-ranks-pr3.md](../decisions/2026-11-30-mode-ranks-pr3.md), [2026-11-30-mode-ranks-pr4.md](../decisions/2026-11-30-mode-ranks-pr4.md),
[2026-12-05-mode-ranks-live.md](../decisions/2026-12-05-mode-ranks-live.md) (on for players, the last-place and seed fixes, the leave
lockouts, and what 50 v 50's rank rests on in the judges' scores).
The math is core's `mode-ranks.ts` (`MODE_RANKS`); the server's `mode-ranks.ts` decides when it runs, `mode-ranks-schema.ts` stores and
reads it. On screen since R2 (Dec 5, [the note](../decisions/2026-12-05-mode-ranks-screens.md); the pages: [hub.md](hub.md)): the 50 v 50
podium's rank box (gone Dec 14: the rewards' rank row shows it, [note](../decisions/2026-12-14-podium-no-rank-box.md)) and Squads' rank line (`GET /api/xp`'s `rank`; Squads' `waiting` asked again every `MODE_RANK_WAIT.waitAskMs` while a
screen shows the line, resting otherwise, and after `waitMinutes` "Your rank will show on your profile"; an answer with no rank, the
ranks paused meanwhile, ends it unranked; a match that didn't count with
other people in it reads "Gold II – 45 (no change)"), the profile card's
mode entries and rows' RP, home's line and each mode's leave warning and lock (`/api/me`'s `crowdRank`, `squadsRank`, `modeLeaves`; one
read of each mode's row for its rank and its leaves), the ladder's mode tabs and the Handbook's lines. The match menu's Resign confirm in a
lobby that counts (the lobby's message says `ranked` only then, while a 50 v 50 fills too since Dec 30, for its queue and end page: a ranked lobby, `crowdRankedLobby` in `lobby.ts` or `squadsRankedLobby` in
`squads-lobby.ts`, with someone to compare with, core `crowdCounts` / `squadsCounts` over the entrants its results use; never bots, your
party or guests alone) adds what
leaving costs when your leaves count (`modeLeaveCost`: "Leaving puts you in the lowest place still open and costs 10 RP more."; in
placements "…goes on your record."). Squads: its own section below.
- **Gated:** recorded only while `modeRanksOn`: `MODE_RANKS_LIVE.crowd` (settings.ts; **on for players since Dec 5**, Eric: "Everything's
  just ranked by default"), always on a test server (`TEST_SWITCHES` "1": the e2e suite runs it), never while `PAUSE_MODE_RANKS` rests
  it (nothing read at a seat, moved, or shown on the ladder, a profile or a result, and no leave lockout).
- **Which matches:** a public 50 v 50 (`crowdRankedLobby`: matchmade, not a raid, a Boss Battle party's or a test switch's lobby),
  not one resting on one device's word (`unvouched`). Each real player is measured against every other real player outside their
  party (a matchmade party of 2 or more); bots never count; nobody to compare with: no change, not a placement match.
- **The join snapshot:** as a person takes a seat (before the match begins), the lobby's object reads their 50 v 50 record
  (`modeRecordOf`: their row, or one seeded from their 1 v 1 rating, else the start; never the account's Rating, which casual play
  moves: the audit's pass 3, #2, Dec 5) into `LobbyRecord.modes` (rating,
  deviation, when it last moved), once; never a practice seat's. A read that fails leaves that person unranked in that match.
- **One device (Dec 31, [the note](../decisions/2026-12-31-shared-device-50v50.md)):** two accounts that both played from one device in the last
  `CROWD_SHARED_DEVICE.days` (30) aren't in each other's field, as two in one party aren't (`sharedDeviceAccounts`, read with the seat and
  kept as `ModeSeat.shares`; core `CrowdEntrant.shares`). Both are ranked against everyone else; with nobody else, the match moves nothing. So the lobby's
  `ranked` is each person's own answer (`countsForRanks`), and a result that lost points keeps who was left out (`rp_apart`), for Rank Protection.
- **The per-cut windows:** core's `endStage` keeps each person's points a move and counted moves at each cut they're in for, keyed
  by the cut's move (`PlayerState.perMoveAt`), and `finishGame` the whole match's for those in at the end. A pair compares over
  the window of the earlier one's last cut, its own moves checked against `scoreMinMoves`; a missing window is no score.
- **One write** (`recordCrowdResult`, called by `lobby-do.ts writeResult` for each result): the player's own row read fresh, the
  change from core's `crowdRankOf` (everyone else from the snapshot, `crowdEntrantsOf` from the lobby's own record), and one batch:
  the rank, only if the row's `games` and `ladder` are as read and the result isn't in yet (then `last_match` names this result);
  a leave's mark, only with it; the result row, only with it, carrying `rp`. A miss writes nothing: read again, up to 4 tries, then
  the room keeps the result and tries again later. Its time is the result's; `last_at` never moves back.
- **Small matches' daily limit (Dec 31, [the note](../decisions/2026-12-31-small-50v50-limit.md)):** every match stays ranked, but 50 v 50s
  with fewer than `SMALL_CROWD.opponents` (10) real opponents give at most `pointsPerDay` (40) net together in
  `windowHours` (24). A gain is cut to what's left (core `smallCrowdCapped`; server `smallCrowdNet`, the results' own `rp`, read after the
  player's row), a loss counts in full, the hidden rating moves as ever. `rp`, the ladder and every screen carry the points given;
  the answer's `limited` puts "You reached the daily RP limit for small matches." under them on the end page.
  The opponents are counted at the end of the match ([Jan 1](../decisions/2027-01-01-opponents-at-the-end.md); core `crowdStayed`, kept as
  `results.rp_stayed`): those still in, or cut by the rules, when the player's own match ended. Places, `rp` and Rank Protection use the whole field, as before.
- **Leaving:** a leave mid-match is the last place still open (as ever), its result the place part only, then `LEAVES.leaveRp` more
  (none in placements, the match that completes them included, nor while held) and a mark (`ranked_conduct`, mode "crowd"; none with
  `PAUSE_LEAVE_PENALTIES`, and none in a match with nobody to compare with, held or not, since only counted matches clear the window:
  #1252's review, F2). 1 v 1's lockouts and window read 1 v 1's marks only (`marksOf`). Leaving before move 1 records nothing,
  as before. The bot that takes a leaver's seat plays at their 50 v 50 rating (`leaverBotSkill`), not `LEAVING.botSkill`. A leaver is
  placed half a place behind their result (`crowdEntrantsOf`), so anyone who stayed and was cut at that place later is ahead of them.
  **The lockout (Dec 5):** 1 v 1's leave rules from the mode's own marks (`rankedLeaves(sql, id, now, "crowd")`, `LEAVES`): with
  `lockAt` (8) marks among the last `window` (20) counted matches, 50 v 50 is locked for `lockHours` (24) from the latest. PLAY refuses
  it (403 `{ message, lockedUntil, lock }`, as 1 v 1's; `lockedLine(lock, LEAVES, "crowd")`), read on every ask, a ticket or not (`modeRefusal`, the lobby's check too; #1252's review, F1);
  a party with a locked member waits in line with "Bo is locked out for leaving matches early." (`partyLockedLine`), asking
  again each minute, until the lock ends or they leave it, so a party of one can't get round it. No delayed queue in this mode (the
  decision note says why); none while the ranks or `PAUSE_LEAVE_PENALTIES` rest. Squads the same, from its own marks.
- **A rank that can't be written:** once its result has been failing past `MATCH_SAVE.strictMinutes`, the result row goes in alone
  (`rp` null, the rank unmoved; counted as `lobby.modeRankFailed`), so a player never loses a result to the rank.
- **Fair play's hold:** a held player's rank doesn't move; their result goes in with `rp` null; everyone else's counts.
- **Shown (for PR 5):** `GET /api/ladder?mode=50v50` (the 1 v 1 ladder's page from `ranked_modes_board`; its top tiers per mode;
  404 while off), the public profile's `crowdRank` (rank, matches, 1st places, peak) and each recent row's `rp`, and
  `GET /api/xp?game=CODE`'s `rank` (core `ModeRankResult`: the rank now, whether this match counted, its `rp`), beside the XP the
  results screen already asks for.

- **Squads (PR 4):** the same table (mode "squads"), gate (`MODE_RANKS_LIVE.squads`, on for players since Dec 5; a test server records
  it; `PAUSE_MODE_RANKS`), write and answers, through the Squads lobby:
  - **Which lobbies:** matchmade (`squadsRankedLobby`: not a test lobby, no test control used). Each squad is measured by place
    alone against every other squad with a person whose record was read; bots never count; no such squad: no change, not a
    placement match. A squad whose own match rested on its own party's devices (`SquadsRecord.unvouched`) has no people for the
    rank: not compared with, its people's ranks unmoved. Nor does a squad whose every person left during the votes (it played as
    bots; the review's S3); one who left early from a squad with someone still in it counts in its strength (their seat's bot
    plays at their level). A row is `ranked` ("Ranked" on the profile) only when its rank moved: not while held, nor unkeyed (N2).
  - **The join's read:** `squads-do.ts readModeSeat`, at a new seat's hello while the lobby waits (the only time a seat is taken),
    kept by `SquadsCore.connect` before the fill (`SquadsRecord.modes`), once, one per account.
  - **Bots:** at the fill, a ranked squad's fill bots play at its people's mean (`squadFillBotSkill`); a person's seat a bot plays
    (left, or three misses) at that person's rating (`seatBotSkill`, `leaverBotSkill`). Squads of bots alone keep their draws.
  - **The write (only the rank waits, Dec 2: the review's S1):** each reward carries its time (`SquadsReward.queuedAt`: the
    placement's, or the leave's; its row's, its XP's day and the daily cap's, never a retry's). A reward with a rank goes in at once
    (`writeReward`: XP, coins, crates, its results row with `rp` null and `rank_wait` 1, labeled `ranked` as it should end), so the
    results screen has its XP. Its rank follows (`writeRank`, `recordModeRank` "squads", core `squadsRankOf`; teammates from the
    snapshot, each their own share), in one batch guarded on the row still waiting: the rank's compare-and-set, a leave's mark, the
    row's `rp` and `ranked`, `rank_wait` back to NULL. Places are decided match by match, so the rank is written in the same pass
    only when every other squad with people is placed or still in beyond its place (`squadsSettled`), or the lobby is over (squads
    still in: the worst they could finish); otherwise the entry stays queued for its rank alone (`rankOnly`, at most the rest of its
    round). A pass asked for while one runs goes again (S2); the lobby doesn't close on a waiting rank. Ranks turned off or paused
    meanwhile, or a rank still failing past `MATCH_SAVE.strictMinutes`: the row stops waiting, unranked. `GET /api/xp`'s `rank`
    says `waiting` meanwhile.
  - **Leaving:** once the bracket is drawn (as Squads' loss on the record), the worst place the squad could still finish
    (`worstPlacement`), then `LEAVES.leaveRp` and a mark (mode "squads"); the teammates keep the squad's place. Before the bracket:
    nothing, as before. Everyone gone (the wrap-up): each a leave. Too many marks lock Squads as 50 v 50's lock 50 v 50 (above), at its
    PLAY and its party's.
  - **Last place** (Dec 5, PR 4's N1): 50 v 50's rule (`lastPlaceRule`, `squadsIsLast`): a person behind a real squad, at or below the
    worst place a person who stayed has, never gains RP. Placement alone already keeps a squad below its expected result from gaining.
  - **Shown:** `GET /api/ladder?mode=squads`, the profile's `squadsRank` (each mode's entry and rows' `rp` only while that mode is
    recorded), `GET /api/xp?game=CODE`'s `rank` (`mode: "squads"`).
- **No unkeyed rank (#1111's review, N1):** `recordResult` throws when given a rank part it can't key by its lobby; `recordModeResult`
  sends a code that fails `LOBBY_CODE` to one plain write. **A seat read late (N2):** `keepModeSeat` keeps none once the match has
  begun, and one record per account.

## The protocol

`packages/chess/src/duel/protocol.ts` (`DUEL_PROTOCOL` 1; an app on another answers `error` with `reload`, and it
reloads once). HTTP: POST `/api/1v1/play[?ticket=&pool=&clock=]`, POST
`/api/1v1/cancel?ticket=`, GET `/api/1v1/game/CODE`, `/api/1v1/game/CODE/ws`. The socket gets `welcome` (your side, the
game in full), `game` (a phase change, a sync, the end), `picks`, `move` (with the clocks), `moveNo` (with the game),
`draw`, `presence`, `outcome`, `chat`, `chatLog`, `chatNo`, `error`, `closed`, each with the server's `now`; it sends
`hello`, `pick`, `move` (with its ply), `resign`, `draw` (`accept`: only an accept, nothing once the offer has lapsed), `drawNo`, `chat`, `chatPrefs`, `sync`. The versus moment ends
by the clock (`voteAt`); everything else comes as a message. A player (`DuelPlayerView`) is their uid, name, look and rank, and their
flag (`flag?`, two capital letters, Dec 6) only while their "Show my flag" is on.

## Data stored

| Table / column | What | Kept |
| --- | --- | --- |
| `ranked_1v1` (user_id, rating, rd, games, wins, losses, draws, ladder, last_game, last_at, coin_day, coin_games, peak, streak; index `ranked_1v1_ladder` on ladder, Oct 28; partial index `ranked_1v1_board` (ladder DESC, user_id DESC) WHERE games >= 5, Nov 25) | A player's hidden rating, record and ladder place; the UTC day of their last paying game and how many paid that day (until Nov 25; no longer moved); the highest ladder reached and the current run of wins (from Oct 28) | With the account; deleted with it; in the download |
| `ranked_conduct` (user_id, match_id, at, mode, kind, games, rp, nonce; PK (user_id, match_id); indexes on (user_id, at) and at; Nov 9) | Each dodge and leave (ranked's leave rules): which game, when, the mode ("1v1"), which kind, the player's ranked games by then (the last-20 window), the rank points it cost, the recording that wrote it | `LEAVES.keepDays` (90), then the 15-minute cron (`purgeConduct`); deleted with the account; in the download (`leaves`: game, at, mode, kind, rp) |
| `ranked_1v1_games` (id, white_id, black_id, control, result, reason, moves, times, started_at, ended_at, checked, nonce, white_points, black_points, pre, judged, fair_at, event (a Weekly Cup game's event id, Dec 3: never rated, no points; every rank reader skips these rows, `AND event IS NULL`; [events.md](events.md)), unrated (1: the same pair's game past `RANKED_1V1.pair.gamesPerDay`, Dec 3: no points, nothing of either rank moved; Rank Protection, the pool's undo, the profile's recent games and the pair's count skip it, `AND unrated IS NULL`), server_wait (0, or the waiting side's engine-server tier + 1); partial indexes `ranked_1v1_games_settle` and `ranked_1v1_games_wait`, Dec 1; `ranked_1v1_games_full` (ended_at) WHERE moves != '', Dec 2) | Each ranked game (never an aborted one): moves (UCI), think times (ms), how it ended; fair play's checks by side (both devices' or the engine server's); the rank points it moved for each side (from Oct 28); each side's hidden rating, deviation and games before it (from Dec 1); the devices' numbers until its check settles, when it settled, whether a side waits for the engine server | Its moves, times, page switches and fair play's checks `gamesKeepDays` (30) after it ends (the 15-minute cron, `purgeDuelGames`, which slims the row: `moves = ''`, settled, waiting for nothing); longer only while a player in it has a fair-play case open (watch or review) or an appeal of a ban waiting (`purgeEvidence`'s rule); the slim row (who, when, the result, the points, `pre`) stays with the account, so Rank Protection pays at any age; on account deletion that player becomes "deleted" in it, and their side's points and part of `pre` go as the row is slimmed (at once if it already is: `rankedErase`; the opponent's side stays theirs); the download has a player's games (opponent by name, not the check). `kept` (Dec 22): what fair play's slow total keeps of a cleared, checked game, by side: each counted move's weight in the evidence, no moves (about 0.4 KB a game, 4.8 KB whole); gone `FAIRPLAY.duel.slow.days` (90) after the game, a deleted account's side as `pre`'s; not in the download, as the check |

| `ranked_modes` (user_id, mode, rating, rd, games, wins, ladder, peak, last_at, last_match; PK (user_id, mode); partial index `ranked_modes_board` (mode, ladder DESC, user_id DESC) WHERE ladder IS NOT NULL; Nov 30) | A player's rank in one mode ("crowd": 50 v 50; "squads": Squads, PR 4): the hidden rating, counted matches, 1st places, the ladder (null until placed), the peak, when and which match last moved it (`last_match`: lobby code and result time) | With the account; deleted with it; in the download (`modeRanks`) |
| `rank_protection` (user_id, mode, match, cheater, points, listed_at, paid_at, nonce, seen_at; unique (user_id, mode, match, cheater); Dec 2) | Rank Protection's points back ([fairplay.md](fairplay.md)): each ranked match a player lost rank points in to a player a person banned (one row per banned player), the points, when it was paid and when its notice was read; the banned account (the case page's total; never shown to the player) | With the account; deleted with it; in the download (`rankProtection`: when, the mode, the points) |
| `results.rp` (Nov 30) | The rank points a 50 v 50 or Squads result moved (with a leave's fee); NULL when none moved (placements, held, nobody to compare with, not ranked) and on every row from before | As the result; in the download; NULL on the rows kept after deleting the account |
| `results.rank_wait` (Dec 2) | 1 while a Squads result's rank is still to be written (its place not comparable yet: `recordModeRank` sets it back to NULL with the rank); NULL on every other row and every row from before | As the result; in the download; NULL on the rows kept after deleting the account |
| `results.rp_opponents`, `results.rp_party` (Dec 2) | Rank Protection's share of a 50 v 50 result: how many opponents its rank points were measured against (NULL with no `rp`), and the player's matchmade party in that lobby (NULL: none) | As the result; in the download; NULL on the rows kept after deleting the account |
| `results.rp_apart` (Jan 1) | The accounts a shared device kept out of a 50 v 50 result's opponents (JSON), on a result that lost points: Rank Protection reads it after a ban; NULL: none | As the result; an account deleted is taken out of it; not in the download, as fair play's device records aren't; NULL on the rows kept after deleting the account |
| `results.rp_stayed` (Jan 1) | How many of a 50 v 50 result's real opponents were counted at the end of the match, for small matches' daily limit; NULL with no `rp_opponents`, and on every row from before (`rp_opponents` is used then) | As the result; in the download; NULL on the rows kept after deleting the account |

No `results` rows for 1 v 1 (Crowd's stats and `users.rating` stay as they were). The privacy policy's "1 v 1 (ranked)"
entry says the same.

## Where the code is

| What | Where |
| --- | --- |
| The vote's rule, Glicko-1, the ladder, rank points, placements, pairing (pure); coins: `packages/core/src/play-coins.ts` (`PLAY_COINS`) | `packages/core/src/ranked.ts`; numbers `RANKED_1V1` |
| The mode ranks' math (50 v 50, Squads: the field's Glicko-1 at each mode's spread, pair results, RP, placements, seeding, the leaver's and fill bots) | `packages/core/src/mode-ranks.ts`; numbers `MODE_RANKS`, `MODE_RANKS_LIVE` |
| The per-cut windows (each person's points a move at each cut, then at the end) | `packages/core/src/match.ts` (`perMoveWindow`, `endStage`, `finishGame`) |
| 50 v 50 recorded: the gate, the join's read, the entrants (`crowdEntrantsOf`, in `lobby.ts`), the one write (`recordModeResult`), the results screen's answer | `packages/server/src/mode-ranks.ts`; called from `lobby-do.ts` (`readModeSeat`, `writeResult`), `lobby.ts` (`keepModeSeat`, `giveSeat`), `api.ts` |
| Squads recorded: the ranked lobby, its entrants, when a place can be written (`squadsRankedLobby` and `squadsEntrantsOf` (in `squads-lobby.ts`), `squadsSettled`) | `packages/server/src/mode-ranks.ts`; the read at a seat `squads-do.ts` (`readModeSeat`), kept in `squads-lobby.ts` (`connect`, `rankedFill`, `seatBotSkill`), written by `squads-do.ts` (`writeRewardQueue`, `squadsRankOf`, `writeReward`) |
| The table and column, each mode's top tiers' place, the profile's read, download, delete | `packages/server/src/mode-ranks-schema.ts`; the ladder's 50 v 50 source in `ladder.ts` |
| The game's rules and the protocol (pure, shared with the app) | `packages/chess/src/duel/` (`@chessroyale/chess/duel`) |
| The game's room (pure) and object | `packages/server/src/duel-room.ts`, `duel-do.ts` (binding `DUELS`, migration v6) |
| Ranks and games in D1; the schema, the profile's read | `packages/server/src/ranked.ts`, `ranked-schema.ts` |
| The queue | `packages/server/src/matchmaker.ts` (duel mode, `duelNext`, `cancel`), `queue.ts` (`PAIR_BY_RATING`) |
| Routes, the cron's purge | `packages/server/src/index.ts` (`duelRoute`, `scheduled`) |
| Leaving early: the math (fees, dodge levels, the last 20, the standing) | `packages/core/src/ranked-leaves.ts`; numbers `LEAVES` |
| Leaving early in 50 v 50 and Squads: the lock at PLAY and a party's Find match (`modeRefusal`, `modeLockOf`; `rankedLeaves` and `marksOf` with the mode; core `LeaveMode`, `lockedLine`, `partyLockedLine`) | `packages/server/src/mode-ranks.ts`, `index.ts` (`/api/play`, `/api/squads/play`, `lockedAnswer`), `squads-do.ts` (`SquadsParty.lockedMember`), `ranked-schema.ts`; `packages/core/src/ranked-leaves.ts` |
| Leaving early: who left (`conductOf`), the room's record of it, recording it, reading it | `packages/chess/src/duel/rules.ts`, `packages/server/src/duel-room.ts`, `ranked.ts` (`recordDuel`, `recordDodges`, `purgeConduct`), `ranked-schema.ts` (`marksOf`, `rankedLeaves`) |
| Leaving early on screen: home's line and note, the confirms, the stage's countdown | `packages/app/src/ranked.ts` (`leavesLine`, `leavesNote`, `abortNote`, `resignNote`; 50 v 50's and Squads' `modeLeaveCost`, used by `match-exit.ts` and `screens/squads-exit.ts`), `screens/Home.tsx` (`LeavesLine`, PLAY), `App.tsx` (the note), `screens/Duel.tsx`, `duel.ts` |
| Fair play's checks of 1 v 1 games (the devices' numbers, the engine server, the level) | `packages/server/src/fairplay-duel.ts`, core `duel-fairplay.ts`, chess `duel/judge.ts`, app `duel-judge.ts`; the case page in `admin.ts` |
| The app: queue, online game, bot game, the way in | `packages/app/src/duel.ts` |
| The screens (`DuelFront`: the stage, then the board); the stage; the vote on the board; the hint; the rank pill; the emblem | `packages/app/src/components/DuelScreen.tsx` (which screen), `screens/Duel.tsx`, `DuelFocus.tsx`, `duel-game.tsx` (both's), `components/DuelStage.tsx`, `DuelVote.tsx`, `VoteHint.tsx`, `DuelRankPill.tsx`, `RankEmblem.tsx`; styles `dv-` and `re-` in `styles.css` |
| The emblems: the drawing, its bake, the baked picture | `packages/app/src/characters/rank-set.ts`, `scripts/bake-emblems.ts`, `packages/app/src/emblems/` |
| The top tiers' place (the count and its minute's cache), a rank with it | `packages/server/src/ranked-schema.ts` (`topPlace`, `rankOf`) |
| The stage, recorded (GIFs and stills, light and dark, 320-1280 px) | `scripts/frames-versus.mjs` |
| Browsing while queued (every queue's since Nov 10): the search, the bar, the leave confirm, the found alert; App's `duelAway` | `packages/app/src/search.ts`, `components/SearchBar.tsx` (mounted in `main.tsx`), `App.tsx`; home's rows in `screens/Home.tsx`; recorded by `scripts/frames-queue-browse.mjs` |
| The sounds for your low clock (`lowTime`), an offered draw and a drawn game; the tab's title while you're in another tab; the held draw (Dec 30) | `packages/app/src/duel-cues.ts` (`useDuelCues`, `useDrawHold`; tests: `duel-cues.test.ts`, `board-tools.spec.ts`, `finisher-1v1.spec.ts`) |
| The home screen's helper; an admin's `?rank=` | `packages/app/src/ranked.ts` (`ranked1v1Label`, `ranked1v1Rank`, `rankFromSwitch`, `yourRankShown`) |
| Wiring (`/1v1`, `/1v1/CODE`) | `packages/app/src/App.tsx` |

## Settings

`RANKED_1V1` (controls, the vote and the game's timings, pairing, the hidden rating, tiers, the top tiers and their
floor, rank points, placements, coins, games kept, the bot); `LEAVES` (leaving early: the fees, the dodge lockouts and their
decay, the last-20 window, the delayed queue's waits, the 8-mark lock, the quick resign, home's note, how long marks are kept);
`CAPACITY.queue` (the queue's asks); `QUICK_CHAT`, `CHAT_MOD`; the kill switches `PAUSE_RANKED1V1`, `PAUSE_LEAVE_PENALTIES`.
Rank Protection: `RANKED_1V1.newAccounts` (new accounts' pairing and losses), `RANK_PROTECTION` and `PAUSE_POINTS_BACK` (points back).
The mode ranks: `MODE_RANKS` (each mode's numbers), `SMALL_CROWD` (small 50 v 50s' daily limit), `MODE_RANKS_LIVE` (recorded for players; on for both since Dec 5), the
kill switch `PAUSE_MODE_RANKS`; their leave lockouts are `LEAVES`' numbers.

## Tests and tools

- Unit: `packages/core/test/ranked.test.ts` (every pair of picks and missing picks, Glicko-1, the ladder's labels,
  placements, promotion and demotion, the floor, rank points with the expected result, farming bounded, pairing's
  widening, deviations and devices, coins; Rank Protection's new accounts: half a loss to one, new with new first), `packages/chess/test/duel-rules.test.ts` (the vote and the start, first
  moves and the abort, Fischer clocks, flags and the draw when the other side can't mate, every ending, repetition by
  position (castling rights, en passant), resign and abort, draw offers), `packages/server/test/duel-room.test.ts` (the
  timeline, no-shows, aborts, moves and refusals, a resent ply never played twice, checkmate handed over, recording
  tried again until an outcome is in, disconnect and reconnect with the clock running and the flag while gone, draws,
  a test clock, closing, chat: relay, limits, mute, off, a chat ban), `duel-do.test.ts` (the object on a fake runtime:
  a game to mate over its sockets, recorded once, a restart, closing; a recording slow to fail or lost to an eviction
  tried again without the alarm spinning; a test clock unranked without test switches; an old app told to reload;
  nothing stored for a sync or a refused move; a seat without a player refused; only its two players get in),
  `duel-queue.test.ts` (pairing and widening, one ticket per account and one device, a ticket without its player
  never paired, an expired or made-up ticket, an ask while its game is being opened, Cancel, the Matchmaker's duel
  mode; a game whose opening throws: the pair back in line in order and seated next, the batch's other pairs too, a
  throw every time tried once a second, never at once; putBack leaving placed tickets placed; an account's other
  device while its ticket is being seated), `ranked-store.test.ts` (recording:
  placements, ranks, no coins of its own (the old daily count left as it was), once (and the answer to a repeat), a race with another game, aborted games,
  fair play's hold (no rank change, no coins), a deleted account; the purge by fair play's rule; the profile; the
  download, deleting), `fairplay-duel.test.ts`, `fairplay-duel-detection.test.ts` (fair play's checks: both devices on one build, our program where they don't agree, the deep check's
  order and read, the flag), `kill-switches.test.ts` (the 1 v 1 queue resting), `account-data.test.ts` (the tables pinned and covered);
  `packages/app/test/duel.test.ts` (the hint once per device, an expired ticket, the clock sample, a move resent after
  a reconnect, clocks, the result's words, the home screen's label), `internal-handbook.test.ts` (1 v 1's words follow the
  settings).
- Leaving early (L1, Nov 9): `packages/core/test/ranked-leaves.test.ts` (dodge levels and their decay, the fees and lockouts,
  the floor, the quick resign, the last-20 window and the delayed queue, the standing), `packages/chess/test/duel-rules.test.ts`
  ("who left early": every abort, no-show, no-first-move, quick-resign and flag path), `packages/server/test/duel-room.test.ts`
  (the room's record of it, decided once; the queue's Cancel excused only before the game opened, else Abort or Resign in each
  phase; the grace before a player counts as gone, for an Abort, a missed first move and a flag; a no-show never told;
  `left` in the view), `duel-queue.test.ts` (the re-check on a ticket's ask: dropped by a lockout, held once by the delayed
  queue; a placement delivered once, the game told by each player's own ask), `ranked-store.test.ts` ("leaving early": a dodge's fee
  and mark, charged once under a retry and two recordings at once, the levels and lockouts, placements, fair play's hold, the
  kill switch, a leave's loss plus its fee, the last 20 and home's note, the purge, the download, deleting, the
  profile; no fee on the game that completes placements; a dodge's fee racing a game's write kept), `duel-queue.test.ts` (the delayed queue in the line and the Matchmaker's `delayMs`), `kill-switches.test.ts` (a
  locked-out search refused; `PAUSE_LEAVE_PENALTIES` lifts it), `account-data.test.ts` (the table pinned and covered),
  `packages/app/test/ranked-leaves.test.ts` (home's line and note, the confirms' words), `internal-handbook.test.ts` (the FAQ's words follow
  `LEAVES`); e2e: `ranked-1v1.spec.ts` (a dodge from the vote: the confirm's words, the result, home's note; a first move that
  never comes; a quick resign's confirm), `home-ranked.spec.ts` (a lockout greying PLAY with its countdown, one line from 320
  px; the delayed queue's line).
- Tiers and emblems (Oct 28): `packages/core/test/ranked.test.ts` (every ladder to its tier, division and RP at the
  edges; the top tiers' floor, top 500 and top 100; stored ladders 0-4000 keep their hidden rating; each pill's
  contrast), `packages/server/test/ranked-store.test.ts` ("the top tiers": the place counted, ties sharing it, the
  count's plan on the index and its minute's cache, the profile, the queue and a result), `packages/app/test/rank-emblems.test.ts`
  (the baked picture is the drawing, every rank's emblem in it, `?rank=`'s values), `e2e/ranked-tiers.spec.ts` (the
  versus screen's emblems, a division up's result, home's panel and the profile, `?rank=` for an admin and not a
  player, the loops still under reduced motion), and the stills: `npx tsx scripts/frames-ranked-tiers.ts <dir> [url]`.
- Simulation (Rank Protection, Dec 2): `npx tsx packages/sim/scripts/rank-protection-sim.ts [hours]` → `reports/rank-protection.md`, run on
  GitHub's runners (`batch.yml`, job = the script's path, 1 runner, args `240`: under a minute). A queue with new accounts (8% of entries,
  each one's first 10 games as one session), smurfs and fresh cheaters, the rules on and off: waits, games against new accounts, honest
  newcomers' games against smurfs and cheaters, rank points lost and given back (placements included).
- Simulation: `npx tsx packages/sim/scripts/ranked-1v1-sim.ts` → `reports/ranked-1v1.md` (synthetic players with a
  known strength through core's own functions: convergence, the rank distribution, the scale, waits and gaps,
  sandbagging, trading wins). Run it again after changing `RANKED_1V1`'s rating, points, placements or pairing.
- e2e: `e2e/ranked-1v1.spec.ts` (two players on phones and computers: the queue, the vote on the board by drag and by
  tap, the overlay, the board unmoved from the vote to the game, checkmate by taps, ranks moving; resigning, then a
  flag after Play again; every change drawn with the page's clock held still (the result, then the rank); an aborted game; a reload mid-game back into the same game with its clocks running, a
  declined draw offer then a draw both agree to; Leave before the first moves; the search's Cancel, "Expanding
  search", Keep waiting, a bot game arriving on the same stage; the stage: your pawn on the left platform while
  searching, the opponent's pawn, name and rank on the right when found, your pawn's element kept and nothing on the
  stage moved, held for `versusMs`, then the board; the stage whole at 320, 360 and 390 px (1280 on a computer) with
  the longest names and ranks, searching with "Expanding search" and in the versus moment (held there by the test's
  own copy of the game's messages), no scroll either way, nothing animating under reduced motion). Its `meet()` waits
  for each page's game to be on the board (the vote on, not over), never for the 2.5 s versus moment. A failure's report
  keeps each player's `window.duel.snapshot()` and the app's breadcrumbs (`window.__crumbs`, with `?debug`), so a lost
  move shows which side lost it ([2026-11-20-duel-flake-diagnostics.md](../decisions/2026-11-20-duel-flake-diagnostics.md)).
- e2e: `e2e/ranked-1v1-browse.spec.ts` (phones and computers: Home from the search, still asking, the bar on home and
  in the shop over nothing, back to the stage with the same wait, Cancel from the bar; found in the shop: the sound and
  the buzz, straight to the stage, the versus moment whole, then the board; 1 v 1's PLAY back to the stage, another
  mode's confirm, Stay and Leave queue; a reload on the stage and from home carrying on, then found, no buzz with
  sound off, no bar after; the bar whole at 320/360/390 (1280), gold at Expanding search and to its choices).
- Frames: `node scripts/frames-queue-browse.mjs <dir>` records browsing while queued at 390 px, light and dark: the
  stage, home and the shop with the bar, found in the shop, the board (GIFs), and the bar at Expanding search, the
  confirm and home at 320 px.
- Frames: `node scripts/frames-versus.mjs <dir>` (against a local Worker) records the search and an opponent arriving
  at 390 px, light and dark (GIFs), stills at 320, 360, 390 and 1280 px, "Expanding search" and the bot, and flags
  the stage moving or the page scrolling sideways.

- Mode ranks (PR 3): `packages/core/test/mode-ranks.test.ts` (the pair's window by key, its own move count, a missing window),
  `packages/chess/test/crowd.test.ts` (every person's windows at each cut and at the end), `packages/server/test/mode-ranks-store.test.ts`
  (the migration and the board index's plans, the gate, the join's read and seed, one write: a retry never counts twice, two matches
  close together in either order, `last_at` never back, a record that keeps changing; placements, the hold, nobody to compare with, a
  deleted account; leaves, their fee and mark, placements, no mark with nobody to compare with (a party of friends with bots), a player in review rated as anyone, `PAUSE_LEAVE_PENALTIES`; the entrants; download, delete;
  the ladder, the profile, the results screen's answer), `lobby-do-mode-ranks.test.ts` (the read at a seat, once, off, paused,
  private; `writeResult` with and without a rank), `resign.test.ts` (the leaver's bot at their level), `account-data.test.ts` and
  `purchases.test.ts` (the columns pinned; the live schema's migration).
- Mode ranks (PR 4, Squads): `packages/server/test/squads-mode-ranks.test.ts` (the read kept on a new seat before the fill, once, one per
  account; the Squads object's read, off, paused, a test lobby; ranked fill bots at their people's level, bot squads' draws kept; a
  person's seat's bot at their level; a reward's time; the write: a retry never counts twice, two lobbies in either order, teammates'
  shares, a squad of one with bots, a leaver's worst place and fee and mark while the teammates keep the squad's; only the rank waits
  (the XP and results answer at once, the rank later, the profile; ranks paused meanwhile; held: not "Ranked"); a failed write doesn't
  start a waiting rank's window; the result's own time for the XP and crates; a pass asked for during one goes again (the object's
  loop); not counted (off, test lobby, test control, no read, a squad on its own devices' word, held, a squad whose people all left
  during the votes); N1: an unkeyed
  rank refused, a bad code to one plain write, every lobby code passing; the ladder, the profile per mode, the results answer, the
  account's data), `resign.test.ts` (N2: a 50 v 50 seat read as the match starts keeps none; one per account); e2e
  `squads.spec.ts` (a matchmade lobby alone with bots: a leave mid-bracket: no mark, nobody to compare with; its unranked 5th, the results answer's rank).
- Mode ranks live (Dec 5): `packages/core/test/mode-ranks.test.ts` (a lone finisher and a field all tied: nobody last; 1st wins over
  last; Squads' last place; the seed from ranked records only), `packages/server/test/mode-leaves.test.ts` (each mode's standing from its
  own marks; the lock gated on the ranks and `PAUSE_LEAVE_PENALTIES`; 50 v 50's and Squads' PLAY refused, an ask with a ticket too, a raid and
  the other mode not; the gate with the live switch alone and switched off; a party of one held, a Squads party until the member leaves), the "switched off" cases in `mode-ranks-store`,
  `lobby-do-mode-ranks` and `squads-mode-ranks` (`MODE_RANKS_LIVE` set off for the test).

## Open items

- **Squads victims of a banned player get nothing until `listOwed` lists Squads** (Rank Protection, a named follow-up to #1143; Squads
  ranked is on for players since Dec 5, so this is now live). Squads rank points are recorded now (#1116), so `listOwed`
  (`rank-protection.ts`) needs a Squads statement: a squad's share of its loss to the banned player's squad, never the banned player's
  own squad, and its result's opponents kept as 50 v 50's are (`rp_opponents`, which `recordModeRank` doesn't write yet).

## Rules for this area

- Ranks are worked out on the server from the game object's own record, never from anything an app sends. A game
  against a bot never moves a rank. Residents are the exception, and players are told: the Handbook and the terms say the
  ranked queue includes computer practice players we run, which move your rank like any opponent and appear on the ladder. A
  resident's game is rated for everyone, and residents are on the ladder and in the top tiers' counts, so no result card, profile or
  ladder tells a resident from a person. Pooled players are left off the board (`LEFT_OUT`), so a pooled player can find their pooled
  opponents missing from it (fairplay.md, "The ladder and a left-out player"). [Decision](../decisions/2026-12-03-residents-rated.md) (Dec 3, the
  review's M1); [the ladder](../decisions/2026-12-03-residents-on-ladder.md) (its delta review's M1).
- Every number in `RANKED_1V1`; the FAQ quotes them from there. A change to the rating, the points, placements or
  pairing is measured with the simulation first (the ranked lane's rule).
- The search and the versus moment are the same `DuelStage` element under the same component (`DuelFront`), so Preact
  keeps it from one to the other: your pawn is never drawn again (its drop would play twice). Render them through
  `searchStage` / `versusStage`, never as components of their own.
- Nothing on the stage moves when something arrives or goes: anything new on it is absolute, or has its room kept.
- 1 v 1's CSS classes start with `dv-` (the shared hint's is `first-vote-hint`): a generic name can already be someone
  else's. (`.vote-hint` was Crowd's line above its vote board; styling it moved that board 12 px, caught by
  `votes.spec.ts`.)
- The game screen redraws by a count, never by setting the time as state: Preact skips a state set to the value it
  holds, so a change in the same millisecond as the last draw was lost ("Updating your rank…" for good;
  [2026-10-28-two-flaky-tests.md](../decisions/2026-10-28-two-flaky-tests.md)).
- A phone's game screen is locked (nothing scrolls) while the game is played; once it's over it scrolls, so the result
  card never clips the chat (which never gets less than 140 px).
- The board never moves from the vote to the result: anything new for the vote or the game is drawn over it, in
  eighths of `--board-size`.
- Anything the game object starts has an end (a result, an abort, a no-show, closing after its results): a test for
  each.
- A new table (or column) goes in `ACCOUNT_STORES` or `NO_ACCOUNT_DATA` and the privacy policy in the same PR.
- A fee is charged once: its write goes in the same batch as the row that proves it's this recording's (a nonce), never on its
  own. A mode rank moves only in its result row's batch, compare-and-set on the row as read (`recordCrowdResult`). The leave rules' standing (lockouts, the delayed queue) is worked out from the kept marks, never stored.
