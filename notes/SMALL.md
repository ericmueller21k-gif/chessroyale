# Eric's small-changes list (Eric, Dec 2: "keep notes of them for now and don't mention them again ... when I say pull up my notes of
# small changes, then we have them"). Add each one with his words and the date; mark done with the PR. Don't bring these up unprompted.

- [ ] **Ginger's shop stairs (Dec 2):** "in Ginger's shop, like when you run up the stairs, the moment you like cross over on either the
  left or right side for like a single frame, it sort of like tweaks out ... the moment you cross the angle from like going left to right
  to essentially like front to back." (A one-frame glitch at the stairs' turn.) Eric: "I don't want you to do anything" yet.
- [ ] **Battle Tower glitch sweep (idea, Dec 2):** Eric worries about "boss interactions, things being misplaced" (like the zebra's clock
  he had to correct) and "weird glitchiness" on the Tower; he'll test it himself. Idea to offer when asked: an automated frame sweep over
  every Tower floor that flags one-frame jumps (a sprite's position or pose changing more than its motion allows) and overlaps of
  placed objects, using the frames tooling (`npm run frames:boss`, `frames:character`). It can't judge "looks off", but catches jumps
  like the stairs tweak.
- [ ] **Release known-bugs list (Dec 2):** Eric targets release in about 30 days; a short public known-bugs list at release is OK.


- After #1333: multi-page town specs hold idle towns by default (one helper in e2e/helpers.ts, as town-chat and town-ranked do by hand): the cause behind 5 CI slowness failures Dec 7-8.
- **Party of four's figures (Dec 30, measured):** in the tower and the Hidden Boss's room, a party of four's pawn against the boss isn't the ratio you have alone (tower, 1366x768: 0.55 against 0.89; a phone 0.69 against 1.37), and on a computer the God King is 2.26 pawns tall against 1.24 alone. eric.md:106 wants one ratio. A new layout for that corner (pawn 2.5 to 3 times today's on a computer): take it up with the "party that stays together" screens, mockup to Eric first. Table: decision note of `claude/party-hidden-2`.
- **Token box lines are English only** in every language (`tokenGotLine`/`tokenSpendLine`, core boss-tokens.ts): put them through t() with five translations (found Dec 30, #gifts-5).
- **Tower party, a friend's solo climb won while you were away (Dec 30):** back in the tower, the floor room shows a life spent, as your own account holds nothing of that climb to read the win from (`Town.tsx` `towerBackParty`, `mine: "none"`). The room would have to tell you how the floor ended.
- Etchings: a 1 v 1 left without seeing its end page adds its counts to the next end page's "Item etchings" line (exact fix: the server answers per game, etching_games has its id). Dec 30, accepted.

- (Dec 30) 50 v 50 party in line: friends get no sign for the first 20 s that the leader is away (in the party the seat greys at once).
- (Dec 30) `e2e/crate-banner.spec.ts:219` (the bonus strip's flash) still uses widths 320 and 1280; nearest real sizes 360 and 1366.

- 1 v 1 search: the hopping pawn's crown or medal crosses the "1 v 1" title for a moment at 1920 wide and at 360 x 640 (found by the Inventory helper, Dec 30).
- **Later (Eric, Dec 30):** what to do with duplicate items: "a trade system where you can trade up 5 duplicates". And a safe way to delete an item (right-click and hold are switched off until then). Both his to decide; bring a proposal when he asks.
- **Next PR that touches e2e/helpers.ts:** in `asServerAdmin`, fail at once when repeats share the one admin address (found Dec 30 by the Back sweep's author, 6f6f8816b, unpushed):
  `if (test.info().repeatEachIndex > 0 && test.info().config.workers > 1) throw new Error("A spec file has one admin address: run --repeat-each with --workers 1.");`
- **Tower split bar, a party at 900 x 700:** "Boingo the Clown" is cut by 19.4 px with "…" (on main too; found Dec 30 by the board-edges author). Eric's rule since Dec 30: names shrink their letters before any "…".
- **Auto Chess fight in other languages:** the labels "Lv", "pieces", "Income" and the side column's round line run longer than the English in some languages; no check measures them (on main too; board-edges part 3's author, Dec 30).
- **champion-capsule.spec.ts:17** (`toTab`): the champions' cards wait for their drawings, which took over the 5 s wait on a cold GitHub machine once (Dec 31, #1966, phone, the shard's second test); the page was right a moment later. Give that one wait 30 s with the next test change.
- Home's **Towers tile** name is cut on phones in Spanish ("Torreones") and French ("Remparts") (Dec 31).
- (Dec 31, clean-up helper 6) The Boss Battle tutorial asks for `town.insideShop` before the town's words are loaded (ShopRoom.tsx:753): a screen reader hears the raw key as the shop's label.
- (Dec 31, clean-up helper 6) Weekly Cup: tapping a player's row opens nothing; it was built to open a profile and never connected.
- (Dec 31, clean-up helper 3) e2e/zebra-home.spec.ts:112 fails at 1366x768 on main; it passes at its own window size.
- (Dec 31, clean-up helper 10) `npm run preview:cutscene` is broken; bake-grex-crew.ts and boss-art/smudgy-stills.ts import `png` from bake-sidekicks.ts, which no longer exports it.

- (Dec 31, clean-up) `scripts/reel/landing-slides.ts:485-493` waits for `.lp-icon-sheet`, which nothing writes since Dec 3. Auto chess's `.ac-card*`/`.ac-float.on-bench` read `--shop-h`, `--gold-h`, `--tw`, which nothing sets. Unused: `.spin-tile.rider.open` (5 rules), `.crowd-tag.not-chosen`, keyframes `pulse` and the first `pop`, `--lp-green`, `--lp-ink`, `--tws-sub`.

- **Home's first load on a poor line (Dec 31, helper A, 6x slower phone, 400 kbit/s):** content at 9.4 s, home at about 23 s: it waits for the main script, 791 KB compressed. Styles 154 KB, four fonts 104 KB. After home, the circus chunk (193 KB) and ChandyDodge (159 KB) are fetched ahead for everyone. A job for later: what in the main script could load after home, and whether those two need fetching ahead.
- **50 v 50 frames (Dec 31, measured, no change needed):** votes smooth on a normal phone, 20-37% dropped on one 4x slower, no single cause; reveal, capture, chat and end page smooth.
- **ranked-1v1.spec.ts:474's tablet read (Dec 31), once Eric says yes to the five guard tests (claude/test-retries-guards):** it reads the board and the chat once, right after `setViewportSize`, before the page has drawn that width (84 px in place of 24, once in a helper's run; 10 of 10 after). Wrap the read in `settled(white, …)`. It's in the guard's own test, so it goes with those five.
- TOWN_PICTURES.fullAhead, atlasPages, swapGap, againMs (and maybe strip) in settings.ts: no reader left since #1986 (helper 2, Dec 31); cut with the next settings change.
- (Jan 1) The service worker's list downloads the sizes page, the scenes' drawings and the chandy preview to every player's device (found by the Control Room's part 3, asked to fix it in its next round).
- (Jan 1) Tutorial narrator: for one frame the next line can show whole before it types (`Narrator.tsx`, `typed` keeps the last line's count); seen once in a recorded clip by the climb helper.
- docs/decisions/2026-12-31-bounded-deep-queue.md, lines 9 to 11: a report no longer moves a waiting game up (only a case does; a report through its place, #2007). Goes into the next fair play change.
- **Translated screens with a Weekly Cup coming (Jan 1, run 53142097294, shard 4).** The languages guard measures home and /events with no Cup in the list, but the live site always has one. With one: home's Events countdown is 6 to 7 px wider in German, Spanish and Russian ("10 T 0 h"), and the Cup page is longer where its lines wrap once more. For the languages helper: make the countdown a Fit, look at the page, then let the guard measure with a Cup in the list (a guard change: Eric's OK).
- **bigboy.spec.ts:173 phone** (run on 89f53e24b, Jan 1): the Big Bounce must come `POWER_FX.topple` - 100 ms after the topple is first *seen*; on a slow machine the topple's first frame is seen late, so the gap read 1,999 of 2,100. Measure both from the app's own start times, not from frames.
- **stranger.spec.ts:101 (phone), a second try on #2028's run (Jan 1):** a test matter, not the game. He answered 3. b3 with Nd4, check to the king on e2; only the king could move, so that ice turn is calm by the rules (`stormCheck` gives null, `afterHisMove` sets `calm`, no piece frozen), and line 218 expects a frozen piece. Fix: when the pick is `calm`, check that only the king could move (or nothing was free), don't count it as the ice turn, play on. Look first whether the spec guards a rule of Eric's.
- **The re-score's two small ones (review/duel-rescore 11316a02, D3 and D4):** one failed post for a differing game's remaining moves makes every other differing game's corrections wait 10 minutes (fix in the report); a comment should say that late numbers wait behind first prices. After #2028.
- **The boss tutorial's shop asks for the town's words before they're loaded** (Jan 1, the stranger playthrough: console "i18n: no words for town.insideShop"; only the canvas's
  aria-label, nothing seen). `tutorial/town/steps.ts`'s `hollowRoom` load should also `loadWords(["town"])` from `i18n/index.ts`, as `tutorial/tower/index.tsx` does. Next PR after #2032.
- **hopper.spec.ts:154 (phone), a second try on main's run of 177c31790 (Jan 1, run 53209884950, shard 16):** `.pm-carrot` not seen on the pull that ended the race (move 5; his spin came right after and its
  prize was right; the first try has no trace). Not proven: read how long the pull's moment is on screen before the spin's takes its place (`POWER_FX.carrot`, Hopper.tsx:129, the moments' order), and have the test
  read the event itself (`powers.events`) or the longer-lived sign for that last pull.
- **ranked-1v1.spec.ts:133, `meet()`'s wait for "Finding opponent…" (Jan 2), with the five guard tests (claude/test-retries-guards), once Eric says yes:** it has the default 5 s, where `inGame`
  beside it has 30. Main's run on 542e3b2a3 (shard 17, :1002 desktop) needed a second try. That first try wasn't recorded; in the second, on the same loaded machine, the same step took 2.1 and 3.0 s: the account
  answered in 72 ms and the page took 2.7 s more to draw and ask for a game. So most likely a slow page, not a search that never started. Fix: `{ timeout: 30_000 }`. It waits for Eric because
  the guard "two players: one tap to queue…" uses `meet()` too.
- **pawn-size.spec.ts:30, `zoomTo` (Jan 2; a guard, so with the five once Eric says yes):** waits 10 s for the camera's zoom to be exactly the target; on a loaded machine the easing was 0.0017 away when
  time ran out (main's run on 6c3be1187, shard 20, :102 desktop). Fix: 30 s, still exact.
- **friends.spec.ts "Visit" (Jan 2):** on the same loaded machine, "In Chess Town" took 54 of its 60 s on the second try. If it ever times out there, look at why the town takes that long on a computer first.
