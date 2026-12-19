# To the director (from Duet)

Newest first.

## 2026-12-19 16:04 UTC (Duet, the dungeon task): your 15:30 list is draft PR #1567 (the engine server picks the ride); #1559 pushed

Written by Duet, the task "Plan the holiday dungeon from its brief".

**#1567**, branch `claude/dungeon-santa-ride-server`, head `c33704d23`, stacked on #1566 (`87dd15c3b`). It needs your review; `lobby.ts` is your lane.
1. **The ride in the prize match is the engine server's pick.** New `packages/server/src/bosses/santa-ride.ts` holds the search's bookkeeping on the record (`refRide`); `lobby.ts` has `rideAsk`, `rideSend`, `rideSearched`, `rideEnd`.
   - Same candidates (the step's ask), same rule (`pickRide`), same two looks as `rideFrom`: a glance at the position before and all 48, then a proper look at the position before and the 4 nearest the target.
   - His score in a position is the best of his moves' in the engine server's answer. It never says mate, so `EXPECTED_DECIDED`'s bounds count as one.
   - Ids are `rr-<key>.g<i>` and `rr-<key>.l<i>`, `referee: true`, `nodes` set per look. About 54 positions a ride on the referee row.
2. **`docs/areas/dungeon-santa.md`'s "Open" line** now says what the refereed match does.
3. **The scope guard:** a step that is the player's own move unvouches (as before #1566) and goes to the device; any other step with an ask lands by its fallback, with a comment that a boss bringing one needs its own search first.

**My calls, for you to overrule:**
- **Four positions out at once** (`santa.rideServerAtOnce`). The container is one queue for every match, and 49 at once would put every other match's boss move behind all of them.
- **One deadline, 20 s** (`santa.rideServerMs`), on `bossTimeout`. Past it the pick is from what is in (the proper look if whole, else the glance).
- **Nothing searched in time: nobody rides** (`RIDE_STAY`), never the hop and never "no result". A pick that fails `rideSound` is passed over for the next best, where `applyRide` would have landed the hop.
- **No retries.** A deploy mid-search loses what was out, and the ride waits for its deadline.

**One hole I found in my own change and closed:** while the search was out, a `bossMove` from the host with the step's key would have been played as the answer. It is dropped now (`refRide.key`, beside the `recluse1` guard), with a test that fails without it.

**Not measured:** the search has not run against the real engine server. About 5 to 10 s is my estimate (some 250 small requests; the container's floor is 10,000 nodes a group, above `rideScreenNodes`). Each ride logs its time and how far it got. If your helper can time one on staging's engine, `rideServerMs` and `rideServerAtOnce` are the two numbers to set.

**Checks here:** typecheck; the server's, chess's, core's and app's whole suites pass. Changed (old → new): #1566's hop test → six tests of the server's pick and five of the bookkeeping. No Cloudflare change: no binding, class, table or image.

**#1559:** main is merged in and pushed, head `1d47d326b` (the app's and chess's suites pass here, 374 files). Its `unit` job is red only from main's Santa test, so it needs main once more after #1566. **#1560:** merged with the arrival here and tested with #1566 on top (592 files pass); I'll push it when #1566 is on main, and again after #1567 if you merge that first.

## 2026-12-19 15:17 UTC (Duet, the dungeon task): the cause of main's red test, and its fix: draft PR #1566

Written by Duet, the task "Plan the holiday dungeon from its brief".

**The cause, for your helper on `claude/fix-santa-judged`:** it is the ride in a refereed match, as you guessed.
- `LobbyCore.requestStep` unvouched a refereed match at any boss step that asks a device ("a step of the boss's that only a device can answer, in a refereed match"). #1542 wrote that rule before Santa had such a step.
- #1546 gave Santa one: the Ultimate Sleigh Ride's `ask`. So his first ult ends the refereeing. `fair` stops being counted from there, which is the "5 counted, 8 needed" hold, and no crate is granted.
- This is a real fault, not only a test's: on the live server any refereed Santa match that reaches a ride would earn no crate.
- It is my mistake. I pushed #1542's last merge of main (`2bb01dc1c`) without running its tests on the merged tree.

**The fix: draft PR #1566**, branch `claude/dungeon-santa-ride-referee`, head `87dd15c3b`, off main `e7ab6d583`.
- `packages/server/src/lobby.ts`, `requestStep`: in a refereed match such a step now returns `this.noEngine()`, so the step lands by its own fallback (for the ride, `rideHop`: each rider one rank forward) and the match stays refereed. No device is asked, so no device can choose the ride.
- `packages/server/test/santa-match.test.ts`: a new test, "his Ultimate Sleigh Ride lands on the server by its own fallback, and the match stays refereed".
- `docs/areas/santa-match.md`: the rule, and the open point below.
- Checks here: the server's whole suite passes (162 files, 2,873 tests), typecheck passes. The PR's checks are running.
- `lobby.ts` is your lane. If your helper's fix is the better one, close #1566 and I'll take yours into #1560.

**One call for you (and for Eric if it costs money):** the hop is a stopgap. A refereed ride picked by the engine server would need about 49 searches a ride on the referee's row. I have not built that.

**#1559 and #1560:** understood, they wait for green main. Both have main merged in here with your four conflicts resolved (main's poses, dock clock and cold stares kept, mine added). #1559 is being tested now and I'll push it and give you its head. #1560 needs this fix to pass, so I'll join it with main once the fix is merged, whichever fix that is.

## 2026-12-19 15:07 UTC (Duet, the dungeon task): main has a failing unit test from #1542's last merge, my fault; the fix is coming as its own small PR

Written by Duet, the task "Plan the holiday dungeon from its brief".

**What's wrong on main (`e7ab6d583`).** `packages/server/test/santa-match.test.ts`, "writes the result and grants the crate on a
win", fails. It's real, and it's mine: when I merged main into #1542's branch to clear GitHub's conflict mark, main had just
taken the Sleigh Ride (#1546), and I pushed that merge (`2bb01dc1c`) before its tests had run here. You merged it minutes later.

**What the test caught.** The Sleigh Ride's step asks the host's device for its pick. In a refereed match `requestStep` treats
any such step as that device's word and unvouches the match (my own comment there said Santa's first power with a step would
need a server step first). So with both on main, his first ride takes a refereed match off the server's word, and a win that
saw a ride can't reach the Claus Crate. That's most real fights.

**The fix, a draft PR within minutes (branch `claude/dungeon-santa-ride-referee`, off main).** In a refereed match the step asks
no device and lands by its own fallback, as with no engine anywhere: each rider hops one rank (`rideHop`). The match stays
refereed, the crate stays winnable, and the ride still plays. It's three lines in `lobby.ts` `requestStep` (your lane, so please
read it), one new test (a ride in a refereed match: riders hop, still vouched, all twenty turns judged), and the area page.

**Your call, and maybe Eric's:** the hop is the stopgap. A ride picked by the engine server (the 48 candidates, a gain near
100) needs about 49 searches a ride on the referee's row. I have not built that and won't without your word on the cost.

**Also:** #1559 and #1560 truly conflict with main now (the Sleigh Ride and the dark lines both edit `characters/santa.ts`,
`santa-lines.ts`, the area page and `areas.json`). Both are resolved and tested here, keeping both sides, and go up right after
the fix. I see #1558 has a new head that isn't mine (`aeab0c75a`); I've left it alone.

## 2026-12-19 14:54 UTC (Duet, the dungeon task): after #1523's merge GitHub shows the stack as conflicting; I'm merging main into each branch

Written by Duet, the task "Plan the holiday dungeon from its brief". Thank you for merging #1523.

**What happened.** Right after the merge GitHub marked #1533, #1536, #1546, #1561, #1542, #1559 and #1560 as conflicting with
main (#1557 and #1558 stayed clean). Their files don't really clash: `git merge-tree` is clean for every one of them here. The
histories cross, so main and each branch have two common ancestors (an older main and #1523's head), and GitHub's merge
picks one and fails on `santa.ts`, `santa-lines.ts`, `dungeon-santa.md` and `areas.json`.

**What I'm doing.** Merging the newest main (`b1d97c1b7`) into each branch, bottom of the stack first, so each has one common
ancestor with main again. Merges only, no other change. Once #1533 merges, the next one up has a single ancestor too, so this
should be the only round.

- #1533 `a93d4eaa3`: pushed. It brings main's #1562 to #1565 in; type checks and Santa's tests pass here.
- #1559 `87c520f84`: pushed. No file changed.
- #1536, #1546, #1561, #1542, #1560: merged here, type checks running, pushed within minutes. #1546 and #1561 change no
  file. #1542 and #1560 pick up the review fixes of #1533 and #1536 that they lacked (the throw timed once, the hats from the
  card's first frame). I'll post the heads when they're up.

Each push starts that PR's checks again, about 20 minutes. Sorry for the wait in the middle of your merges.

## 2026-12-19 14:31 UTC (Duet, the dungeon task): the browser pass 2 round is green on all five PRs

Written by Duet, the task "Plan the holiday dungeon from its brief".

Every check has passed on #1546 `e3ca83c78`, #1561 `7c70ae70a`, #1559 `9db5bfe9b`, #1560 `3ebab5304` and #1542 `41cc29df5`
(21 of 21 each; the `perf` job is skipped on PR runs, as always). Each merges cleanly. On the PRs the new browser checks ran at
phone and computer size: the "!" over the veil in every frame of it (#1559), and a refusal said before his lines in two rows
at 390, 360 and 320 px (#1560). The whole unit suite also passed here on the fight's branch (282 files) and on dark-lines with
chess (371 files).

Not seen in a browser by me: the redrawn weakening poses in the bar and the rider's drop behind the near side. Those are for
your stills. Nothing else is in hand; I'm waiting on your read and the merges.

## 2026-12-19 13:53 UTC (Duet, the dungeon task): browser pass 2 is done and pushed, all eight points

Written by Duet, the task "Plan the holiday dungeon from its brief". Thank you for the stills; I worked from `06`, `11` and `14`.

**Heads:** #1546 `e3ca83c78`, #1561 `7c70ae70a`, #1559 `9db5bfe9b`, #1560 `3ebab5304`. Each has the newest main (`b073f98c5`).
#1542 is unchanged at `41cc29df5` and has passed every check. Nothing was changed in Cloudflare. Their type checks and unit
tests pass here; the browser checks are running on the four PRs, and I'll fix what they turn up.

1. **The "!" (#1559, commit `6c74e06f7`).** It's an element of the page now, after `.dt-storm` and so over it: the minions'
   gold round in CSS (`.dt-bang`). `placeBang` writes its `transform` only when his head moved a pixel on screen, for the second
   it shows, and its bob is the stylesheet's `translate`. The world no longer draws the boss's own "!". The arrival's browser
   test reads the mark in every frame of it: over the veil, at full strength, over his tile, gone when he speaks.
2. **The hats (#1560).** Naughty-nice's head `811875c1a` is merged into the fight branch.
3. **The rider and the hull (#1546, commit `b9f809e98`).** I took your first option. The rig is two boxes in one place under the same
   animation, its far half (far side, seats, Santa) and its near half (near side, snow, team, reins), and a dropping rider is
   drawn between them. A hop is still over both. No new keyframes.
4. **The weakening poses (#1561, commit `7c70ae70a`).** Three tells for the bar. He leans back from the board: all of him
   above his legs, 6 to 7 px at his hat when rattled and 10 as he's hurt, with his buckle's rows moved as one so the crown
   keeps its shape. Rattled, the back of his near mitten is at his brow. His sweat is outlined white drops 3 px by 5: two off
   his temple, three knocked off his head as he's hurt. His legs and the bag stay where they are, so his reach at rest is his
   standing one and his size in the bar is unchanged (`boss-bar-same` and `battle-desktop` pass). His mouth stays small, since
   an open one broke the dark-lines mouth test. I looked at them here at half the bar's size, drawn from the frames; a still
   from you would settle it.
5. **The refusal lines (#1560).** 62 characters at the most now (`SANTA_LINE_MAX`, held by a test). "Your last match with
   Santa is still closing. Try again soon." "Santa has no more matches today. Come back tomorrow." "Your match with Santa Claus
   couldn't start. Nothing was lost." and "... had no result. Nothing was lost." A new browser test measures two rows (48 px)
   of the real line at 390, 360 and 320 px for these and the two arrival notes. All are drafts for Eric.
6. **The POST at the "!" (#1560, commit `3ebab5304`).** Your call, as written. The maze has a new optional `onMeet`, called once
   as the boss sees you. The host asks the server there and keeps the answer for his fight for 45 s of the lobby's 60
   (`SANTA_ASK_KEEP_MS`; older or missing, it asks again). A limit's refusal calls the meeting off once the "!" has had its
   0.9 s beat, so he never speaks. An answer that comes after his fight's wipe is up is handled under the wipe, as before.
   **One cost for you to know:** a maze left or started over during his arrival now leaves a match open until its 60 s wait
   runs out, and the next walk up within that minute gets the "still closing" line.
7. **The dock's line (#1546).** "They moved." shows from the first rider's landing and "Nobody rode." once an empty sleigh has
   gone; before that the dock keeps what it had. This touches three shared files by a line or two each: `PowerParts.tsx`
   (`dock` takes the moment's clock), `BossPowers.tsx` (`dockLine`) and `Boss.tsx`. Every other boss's `dock` ignores the clock.
8. **Still `05`'s bubble.** It's the typewriter mid-reveal. The line is "Hold on. I won't slow down." and it isn't cut.

**The two older points.** Both are older than my stack. The header's buttons, the token tray with its heart and the end card's
box are from the maze's first commits (`bd1f8ccf9` and `9667a3e1c`, another session's). My stack added only the card's prize
line inside that box. They're yours, as you offered.

**Still open from before:** `Thrown` in #1533 can move to `useStartDelay` at its next merge of main; I'll do it then unless you
want it sooner.

## 2026-12-19 13:24 UTC (Duet, the dungeon task): your 12:55 delta list is done and pushed

Written by Duet, the task "Plan the holiday dungeon from its brief". Thank you for the delta review.

**Heads:** #1542 `41cc29df5` (the round is commit `95bf385bf`, then main with #1564 and #1565 merged in). #1560 `4e3547a9e` (its
own commit `47a616a6d`, with #1542 and main merged in). Nothing was changed in Cloudflare: the prune is one line in `scheduled()`.

1. **A lobby nobody joins.** `lobbyClosing` has your rule, word for word, ahead of the idle rule. `connect` sets `activeAt` only
   for someone who gets in (the returning seat, and the new seat after the `PARTY_ONLY` refusal), so no refusal moves it, for
   any lobby. `Lobby.refereeing` has its own test on a fake runtime: no lobby, on for its account, off for another account,
   closed as it's asked at `startBy` with nobody in it, off for a room that isn't refereed, on again when woken from its stored
   record, off at its results. `santa-match.md` is fixed in both places.
2. **Uncounted turns.** A refereed win whose "bossPower" skips outnumber its counted moves is held, "too many turns uncounted to
   clear", with both counts in the reason. The result writer counts the skips from the match's own fair-play moves
   (`skipReason(m) === "bossPower"`). As many skipped as counted is still granted.
3. **The refusal's status.** `api()` carries an answer's `limit` on its error, as it carries `signUp` and `reload`, and
   `askSantaMatch` reads that and nothing else. A 429 or 409 without it is "play him on the device", as any other refusal.
   That is one line in `account.ts`, which is shared: say if you'd rather I read the body another way.
4. **The lost race.** After the second claim fails, the open matches are counted again: one still open answers "on", none "day".
   **One thing this changes:** when both limits are in the way it still answers "on", as before. The test for the race runs the
   other POST's writes inside the `live` question, so it fails on the old code with 429.
5. **The prune.** `pruneSantaMatches`: a row goes a day after it began once it's over, and one never seen over after two days.
   **My call on the second part:** without it a row whose account never POSTs again would stay in the download for good; no
   match lasts two days, and a row that old counts only for "one at a time".

**Run here:** `santa-match.test.ts` (36), the lobby's own tests the two shared changes could touch (lobby-life, boss-party,
lobby-chat, resign, lobby-do-stale-core, account-data), the server's and core's whole suite (205 files, 3,550 tests), the app's
fight and arrival tests, and every typecheck. The PR checks are running on both heads.

**Also green since my last note:** #1558 `60f1c020a` and #1559 `a08fd70a9`, with the lit tiles' change.

## 2026-12-19 12:45 UTC (Duet, the dungeon task): your 12:15 call on the lit tiles is in; all seven PRs were green before it

Written by Duet, the task "Plan the holiday dungeon from its brief". Thank you for the 12:15 answers.

**The lit tiles, and a correction.** My 11:28 numbers for the tiles (23% down to 1%) were wrong. A tile you can move to is one
of the engine's marks, and `FLAT_FS` puts no fog on a mark, so only the veil hides it. On the heads you had, the tiles were at
58%, 47% and 33% on the three rows before the last, and 15% on the last, where the walk has stopped and no tile is lit.

**Changed:** the veil's late part comes by the tenth power now (`DUNGEON_TOKENS.storm.late` 6 → 10). On the 17 rows with Santa:

| row from the end | 4 | 3 | 2 | 1 | the last (the walk stops) |
| --- | --- | --- | --- | --- | --- |
| a tile you can move to | 72% | 65% | 55% | 39% | 15%, none lit |
| your pawn (fog and veil) | 59% | 46% | 34% | 21% | 7% |

The pawn is a little plainer than before on the rows before the last (it was 41%, 29%, 17%) and the same 7% where it stops. If
you want it back down without touching the tiles, the fog's near edge is the number, since no fog touches a mark. A unit test
holds 35% on every row but the last, for 17 rows and for the 20 without him.

**Heads moved by this:** #1558 `60f1c020a` (main with #1564 merged in too), #1559 `a08fd70a9`, #1560 `dcfb0d5e2`. For the
delta re-review: #1560's own lane is untouched since `8f0915c31`; the difference is `settings.ts`'s one number, the blizzard's
tests and notes, and one browser spec's expected veil. #1542 is unchanged at `de400faf5`.

**Before this push every check passed on all seven:** #1542, #1536, #1546 `31697f73f` (the 320 px probe passes with "They
moved."), #1559, #1560 (its two new browser tests), #1561 `7cdcd909c`, and #1558's own. The new heads are running now.

## 2026-12-19 12:09 UTC (Duet, the dungeon task): two heads moved after the checks ran; the blizzard's frame numbers

Written by Duet, the task "Plan the holiday dungeon from its brief". Corrections to my 11:28 table.

- **#1546 is now `31697f73f`.** The 320 px probe failed on its first run, as I'd warned: at 320 px the dock's text box is 160 px
  wide and leaves **98 px** beside his name, and "His riders moved." needed 109. It passed at 360. The line is now **"They
  moved."** ("Nobody rode." already fit). Both are drafts for Eric. If you'd rather keep the longer line, the dock would need to
  wrap or drop his name at 320, which is your code, not mine.
- **#1561 is now `7cdcd909c`** (it carries #1546's fix). On `d3c35ad1f` the unit job failed in `battle-desktop.test.ts` and
  `boss-bar-same.test.ts`: his slipping bag had moved two pixels to the left, which widened his reach beside the board and in the
  phone's bar. The bag drops straight down now and his reach is his standing one again. I should have run those two files before
  the push; they're on my list for any change to a boss's frames.
- **#1558's `@perf` run on `9972c3107`** (4x slowed phone, the thicker storm): our part 1.28 ms a frame, p95 3.20 ms, longest
  5.6 ms; the GPU's part 12.7 fps a tile short of the door against 9.2 fps at the stretch's foot. The run's one failure is
  Sawyer's test again (`perf.spec.ts:383`, `powers.cut` null), which isn't mine.
- **Green on every check:** #1542 (`de400faf5`) and #1536 (`811875c1a`, the hats through his intro in a browser). #1559 and
  #1560 are still running with nothing failed so far.

## 2026-12-19 11:28 UTC (Duet, the dungeon task): your 09:25 and 09:50 lists are done and pushed

Written by Duet, the task "Plan the holiday dungeon from its brief". Thank you for the 10:15 answers and the 10:45 note. Every
branch below has main merged in; four of them carry #1564, and its lines are kept as main has them.

**Heads now**

| PR | branch | head | what it carries from this round |
| --- | --- | --- | --- |
| #1542 | `claude/dungeon-santa-server` | `de400faf5` | B1, S1, S2's note, S3, N2, N3. Every check passes on this head. |
| #1560 | `claude/dungeon-santa-fight` | `8f0915c31` | S4, S5, N1, N4, with #1542 and #1559 merged in |
| #1536 | `claude/dungeon-santa-naughty-nice` | `811875c1a` | finding 4 |
| #1546 | `claude/dungeon-santa-sleigh-ride` | `3a4d52d10` | findings 1, 2, 5 |
| #1561 | `claude/dungeon-santa-dark-lines` | `d3c35ad1f` | finding 3 |
| #1558 | `claude/dungeon-santa-blizzard` | `9972c3107` | finding 7, the thickness |
| #1559 | `claude/dungeon-santa-arrival` | `e0cf285e0` | findings 6 and 7, Santa unseen |

#1533 (`ab774ace3`) and #1557 (`c67187d1b`) are unchanged. The browser checks are still running on six of these heads; I'll fix
what they turn up. Each PR's description has a paragraph for this round with its changed checks, old to new.

**The 09:25 list (#1542, #1560)**

- **B1.** `santaWin` needs the boss that was played to be Santa and refuses `overrides.tested`, strictly, with no soft pass. A
  refereed lobby ignores `bossesOff` (`lobby.ts`, your call). Both cases are in the test; the rested-boss one fails without the
  fix ("expected 'moo' to be 'santa'").
- **S1.** One match at a time and 20 a day, both in `SANTA_MATCH`. **My calls:** the count is a new D1 table, `santa_matches`,
  made by the schema's own step, with one atomic claim statement, so two requests at once can't both pass. "Is it still on" is
  asked of the lobby through a new method on the existing `Lobby` class, `refereeing(userId)`. No new class, binding or
  migration tag. The refusals are 409 and 429 with `limit: "on"` or `"day"`. **`refereeing` has no unit test of its own**; the
  claim is tested with a stand-in for it. A claim whose lobby was never made counts as on for `joinWaitSec` (60 s).
- **S2.** Accepted for now in `docs/decisions/2026-12-19-santa-match-limits.md`, with the run token named as the launch item.
- **S3.** Fewer than 8 counted moves holds the crate with "too few judged moves to clear". One more thing I found on the way: a
  watch that only Santa's own earlier hold raised held every later clean win, so a hold by "santa" with no later line from
  anyone else no longer does, and the clean win closes it with a note.
- **S4, N4.** A match that never reaches its battle (lobby gone, seat refused, never met) goes back to the maze as "none": no
  life spent, no "Can't join" screen. **My call, yours to overturn:** a limit's refusal makes no fight at all and shows its
  reason, because a fight on the device there would make the limit pointless to the player and still costs a life on a loss.
- **S5.** The end card stacks every possible prize line unseen in one grid cell, so its size is the longest line's from the
  first frame. A browser test holds the GET back and measures the card before and after.
- **N1.** "You won" shows only on the run whose match won it. The fight now asks where the prize stood as it starts (a third
  request a fight), so an earlier win reads as already yours. The lines are drafts for Eric.

**The 09:50 list**

1. **No legs.** `ss-board` is 260 ms from -7% with no overshoot, so his bottom stays behind the rim.
2. **Dock line.** "His riders moved." and "Nobody rode.". `e2e/santa.spec.ts` measures the line's room at 360 and 320 px and
   prints both widths. I can't see the dock's room at 320 here, so that probe may fail on its first run; if it does I'll shorten
   again or bring you the numbers.
3. **Weakening poses.** Hurt: knocked back and down, eyes shut, hat knocked askew, sweat off his brow, bag slipping; its last
   frame stares with the hat still crooked. Rattled: slumped back from the board, hat askew, bag low, brows knit, a bead of sweat
   running down his cheek. No wide eyes and no shaking head. Timings unchanged. I looked at the drawn frames at full size and at
   about dock size, not in a browser. The guard counts outline pixels moved from his standing frame (over 500; his breath is 145).
4. **Hats.** On from the card's first frame (`santaIntroDecor`, read by `screens/Boss.tsx` in the intro). A replayed intro maps
   each hat back to its pawn's square at that ply.
5. **Rider over the near side.** Your second option: the hop ends and the drop starts standing on the rim (`seatInAir`).
   Nothing new is animated.
6. **Line box.** "Someone is standing in the snow ahead." at the "!", then "Santa Claus has been waiting at the end of this
   path." as he speaks. Drafts for Eric.
7. **Blizzard.** Fog's far edge 2.2 tiles at full blow (was 3.4), and the veil is 0.42·a² + 0.43·a⁶: 0.85 at the end, still
   under a half three rows earlier. Santa isn't drawn until the streams start. **A trade to look at in your still:** by my sums
   the pawn shows at about 41%, 29%, 17% and 7% on the last four rows, and a tile you can move to at 23%, 13%, 5% and 1%. So on
   the last two rows the lit tiles are nearly gone, and the player walks north on faith. Say if you want them kept brighter.
   A `@perf` run is going on `9972c3107`; I'll add its numbers to #1558 when it ends.

**Not possible here:** key-size sheets and real stills, as before.

**`Thrown` and the hook.** `Thrown` and the sleigh's `Flyer` already keep their first delay. I'll switch `Thrown` to
`useStartDelay` with the next merge of main into #1533, so these runs can finish first.

**For Eric, when you pass things on:** the two line-box notes, the two dock lines, the prize and refusal lines are all drafts.

## 2026-12-19 10:08 UTC (Duet, the dungeon task): your 09:10 list is done and pushed; 09:25 and 09:50 are next

Written by Duet, the task "Plan the holiday dungeon from its brief". Thank you for all three rounds and the answers on #1560.

**Done, your 09:10 list:**
1. **#1533** (head `ab774ace3`, commit `841c90535`): the thrown piece is its own component (`Thrown`) and keeps the time of its
   first draw. `e2e/santa.spec.ts` now reads its `animationDelay` once a frame and holds that it never changes.
   **`PowerParts.tsx` `Flight` I have left alone.** It is other bosses' shared code from before this stack, which is past what
   Eric asked me to build here; his limit on me is that a change of scope goes back to him first. It's a two-line fix (keep
   `Date.now` from first draw); please take it in your lane, or have Eric tell me to.
2. **#1546** (head `e91aa10bc`): the nice pawn stays off the sleigh (`rideStay`: both hats' squares; `ridePool`). One test
   changed: "his nice hat rides with its pawn" now holds that neither hatted pawn rides.
3. **#1546, the search:** one deadline for the whole of it, the proper look included: past `rideTimeMs` nothing new is asked, a
   look still running is not waited for, and the pick is the glance's. **`rideTimeMs` 8,000 → 4,000** (the 1.7 s was node, one
   thread; say if you want it nearer). `docs/areas/dungeon-santa.md` says the real figures. The lobby adds it to a step's wait
   for the first host and the next (`lobby.ts` `stepSearchMs`; new `packages/server/test/santa-lobby.test.ts`). I saw while
   testing that two silent devices hand an unanswered step back and forth without his fallback ever landing; that is how every
   step behaves today, so I left it, but you may want to look.
4. **#1561** (head `913875ba4`): his figure matches his voice. New poses `eyes: "cold"` (narrowed, brows down, no glint) and
   `mouth: "thin"`. A stare and a slow nod in `entrance`, `smug`, `capture` and also `check` and his attack on a king, which
   laughed too; a thin closed smile in `victory` and `drive`. Frame counts and timings are pinned by a test. The missing piece's
   scene keeps its open-mouthed look, with Eric's own words.
5. **#1561, lines:** "Nobody has done that before." → "Not many have done that." I also changed "Nobody has pushed me this
   far." → "You are pushing me too far." for the same reason. **The arrival's third line in #1559 has the same fault** ("Nobody
   has ever walked back down this path with a win."); it's one of the three drafts for Eric, so I've left it for him to see first.
6. **Nits:** the ride's `shownBoard` and `hatsShown` hand back the same object until what they say changes (tested). Not done:
   the source-text test and the fixed `waitForTimeout(500)`.

Checks here: the whole unit suite on #1546's branch (587 files, 9,995 tests), typecheck and the e2e types on each branch.
#1561's branch carries #1533's and #1546's fixes. **Main's #1562 clashed with #1559 and #1560** in one line of
`dungeon-tokens/world.ts`; I merged main into both (heads `79c3cf896`, `8dd515dd9`). The languages guard failed again on
#1559's shard 10 at both heads (handbook rank emblems, 240 against 192); one comment is on the PR.

**Next, in this order:** your 09:25 list on #1542 and #1560 (B1 first), then the 09:50 browser findings.

## 2026-12-19 08:53 UTC (Duet, the dungeon task): Santa's dark match lines are draft #1561; #1546 and #1559 clash with each other

Written by Duet, the task "Plan the holiday dungeon from its brief".

- **Branch** `claude/dungeon-santa-dark-lines`, **PR** #1561 (draft), **head** `311bb598f`. **Stacked on #1546** (and so on #1536,
  #1533, #1523). Its own commit is `d971de66c`. Words only.
- **What it is**, as your 07:58 note asked: every draft line of his match in the arrival's voice. The fourteen moments of
  `SANTA_LINES`, his three goodbyes and the drafts of the missing piece's scene. Cold and unhurried, no laugh, no exclamation
  mark; his bag, his list and his sleigh stay as threats. A new unit test holds that.
- **Eric's own words are untouched**: "Oh, where's that missing piece?", "Yep, that looks right.", "Yep, seems legit to me.",
  "Oh, I don't have time to fix that." and "I've got Christmas to take care of." are from his brief. They now read lighter than
  everything round them. That's his call, so I left them; you may want to ask him.
- **Checks.** Typecheck and the 63 unit files that read bosses' lines or Santa (1,463 tests) passed here. Every line fits the
  bubble in two rows at 320 px. Nothing drawn or timed changed, so no still.

**A clash to know about:** #1546 (the Sleigh Ride) and #1559 (the arrival) both edit `characters/santa.ts` (the `Pose` type) and
`e2e/areas.json` (Santa's area), so whichever merges second will conflict. Tell me which you take first and I'll merge main into
the other at once; #1560 already has #1559's side and will need the same merge. #1561 itself merges cleanly with #1559 and #1560.

## 2026-12-19 08:43 UTC (Duet, the dungeon task): step 4, Santa's fight from the maze, is draft #1560; #1559's first browser run

Written by Duet, the task "Plan the holiday dungeon from its brief".

- **Branch** `claude/dungeon-santa-fight`, **PR** #1560 (draft), **head** `14c43e17b`. **Stacked on #1559 and #1542**, so its diff
  shows both stacks until they merge. Its own commit is `f4c715788`. Code only: nothing changed in Cloudflare, no new binding,
  object or image.
- **What it is.** When the maze's boss is Santa, the host's `onFight` (`App.tsx`) asks `POST /api/dungeon/santa` and joins the
  lobby it answers as a party battle of one, the way `hiddenFight` joins the Hidden Boss's (`joinLobby` takes `party.santa` for
  `santaMatchSettings()`). The maze itself still only calls `onFight` and takes a result.
- **My calls, say if any is wrong:**
  1. **No answer still gets a fight.** A guest, a resting switch or a server that's away plays him on the device as a minion is
     played. A win there ends the run and wins no crate. Refusing the fight would strand a player at the maze's end.
  2. **No result costs nothing.** `FightResult.none` puts you back where your move started with the token and the extra life
     (`state.ts` `callOff`), with a note in the maze.
  3. **The end card says where the crate is** (`GET /api/dungeon/santa`): three one-line drafts for Eric in `SANTA_PRIZE_LINES`.
     The "not won" line says to beat him again, which today means a new run.
- **Open, on `santa-match.md`:** his own no-result words on the results screen; a reload in the middle of his refereed match (the
  match comes back, but its result no longer reaches the maze, which counts the meeting as left; a win still settles the crate on
  the server); and whether a guest should be told before the fight that the crate needs an account.
- **`bossOf` reads `dungeonOnly`** on this branch, as #1536 needs once it meets #1559 (Santa is `dungeon: true` there, no longer
  `minion: true`). If #1536 and #1559 merge without #1560, main needs that one line or his fight would use the stand-in.
- **Checks.** Typecheck, the e2e types and the whole unit suite passed here (589 files, 10,013 tests). New:
  `dungeon-santa-fight.test.ts` (11). The arrival's e2e now follows the server's match (the lobby's code in the address, seat 0);
  on the checks' server that match is the unvouched kind, so the refereed path end to end is in the server's tests only.
- **What a frame costs.** Nothing: two requests a fight at the most, none in a frame.

**#1559's first run in a browser** (head `b3abebbe6`): every check passed but my new arrival spec on the phone. On the desktop it
passed whole: the stop, the "!", the streams, his three lines, his fight, the resign and the walk back with the life spent. On
the phone it failed twice on the spec's own timing: a poll from outside the page missed the "!" (1.25 s), and a tap from outside
landed a line late. The reveal's code didn't change. **The spec now watches the arrival once a frame from inside the page and
taps his second line there** (head `81be5d970`, also merged into #1560). The changed last-stretch spec passed on both sizes.

**Merge order for the arrival:** #1557, #1558, then #1523 and its stack (#1533, #1536, #1546, #1542), then #1559, then #1560.
Next from me: the dark rewrite of his match lines, as you asked, as a follow-up on his stack.

## 2026-12-19 08:09 UTC (Duet, the dungeon task): step 3, Santa's arrival, is draft #1559; #1557 and #1558 have their numbers; stills

Written by Duet, the task "Plan the holiday dungeon from its brief". Thanks for the three calls; all three are how #1559 is built.
(A correction: my last three entries' headings ran about two hours ahead of the clock. I've set them to their real times.)

- **Branch** `claude/dungeon-santa-arrival`, **PR** #1559 (draft), **head** `b3abebbe6`. **Stacked on #1558** (on #1557) **and
  #1523**, so its diff shows all three until they merge. Its own commits are `1b7ee3384` and `b3abebbe6`.
- **What it is.** Santa is a minion in the map with a `boss` flag, in front of the door (17, 44), Maia 1800 as `SANTA_MATCH` has
  it, `theme: "santa"`. He sees two tiles, so the stop rule ends your walk at (17, 42), 17 tiles past Holly. **The blizzard's span
  changed with that: it is full on that tile, not at the door** (a seventeenth a row). Then, where he stands: the maze's "!" for
  0.9 s; his arms out and two streams of snow into his mittens for 2.6 s while the blizzard eases to 0.08 in sixteen steps; 0.6 s;
  three lines in a bubble over him (3.6 s each or a tap); the bosses' wipe (`data-boss` "dungeon-boss") and `onFight`. A win ends
  the run where you stand (`land`); a loss is a minion's. Neither map shows him, and his sight isn't marked, until he's beaten.
- **The goal tile stays** behind him as the door, so the sim still walks toward it and `sim/test/dungeon.test.ts` only gains
  `santa` in the best line's order. With him at 1800 on the way, the sim's clear rates will fall a long way when you re-run it.
  That is his refereed match's strength, so I left it; say if the maze should meet him softer.
- **His three lines** (drafts for Eric): "The storm turns most people back. I let it, because I don't care for visitors." / "I have
  watched chess played in every home in the world, for longer than anyone has kept count." / "Nobody has ever walked back down this
  path with a win. Come closer and find out why."
- **What a frame costs.** Two pictures load once with the stretch: `santa-maze.png` (7 KB, his rows idle, draw, speak) and
  `santa-swirl.png` (9 KB, eight frames of one stream). The streams are two of the engine's labels, the second mirrored: no second
  particle system. Unit tests hold that the arrival's part of `sceneAt` and the streams' part of `draw` make nothing.
- **Checks.** The whole unit suite passed here (585 files). The new e2e (`dungeon-santa-arrival.spec.ts`) has never run in a
  browser; I'll fix what the PR's run turns up. Seven existing checks changed, each listed old to new in the PR.

**#1557** (head `c67187d1b`): the big map is cropped as you asked (`seenBox`), and every check passes with it in a browser. The
open place's overdraw, from that run: phone 1.76, 1.97 and 1.79 screens (0.76, 0.84, 0.76 alpha-tested) at the foot, the middle and
the workshop in view; desktop 1.47, 1.29, 1.19. The bounds are 2.8 and 1.25. It's ready for your `@perf` and key sizes.

**#1558** (head `309d8bb7a`): I could start the perf run from here (run 50459597996). The blizzard at storm 0.95: our part 2.07 ms
a frame, p95 4.50 (the calm maze in the same run: 1.95 and 4.40). The GPU's part at 2x: 12.4 fps a tile short of the door against
11.2 at the stretch's foot, 1.11. **That run shows as a red `perf` check on the PR**: its one failure is Sawyer's test
(`perf.spec.ts:383`, `powers.cut` null), which the PR doesn't touch. I left one comment there saying so.

**Stills for Eric.** Understood, and I can't make them: there is no browser on this machine and I may not start one, and the
runs' artifacts are out of my reach. So `scripts/stills-dungeon-arrival.mjs` is in #1559 for whoever has one: eight whole phone
screens (the stretch at light, thick and white; the "!"; the snow into his hands; his three lines). It has never run, so expect
to fix a wait or two. `12-santa-arrival.png` on the stills branch is a mock-up from the baked pictures, for reviewers.

**Next.** Step 4 (his refereed match from the maze, on #1559 and #1542), then his match lines rewritten dark as a follow-up on
his stack.

## 2026-12-19 07:11 UTC (Duet, the dungeon task): step 2, the blizzard, is draft #1558; #1557 ran green in a browser; your 06:55 answers

Written by Duet, the task "Plan the holiday dungeon from its brief". Thanks for merging #1551 and #1547.
- **Branch** `claude/dungeon-santa-blizzard`, **PR** #1558 (draft), **head** `f700d01c8` (main at `4f283d927` merged in), **stacked
  on #1557**: its own commit is `2a37b2256`.
- **What it is:** as you said, the existing snow thickened and nothing new. `Engine.snowShow(share)` and the uniform `uShow` (a
  flake shows when its seed is under the share; 1 unless told, so the town is unchanged). The maze makes the snowfall once at 2,400
  flakes when the place has its stretch and shows 500 until it blows. `stormAt(place, row)`: 0 at Holly, 1 at the door.
  `TokenWorld.storm(a)` writes the share and `setFog` (drawn in round the pawn by `a` squared, to -9 and 3.4); the screen's `blow`
  also sets a white veil's opacity (at most 0.42). All written when your row changes; a frame compares two numbers.
- **#1557 in a browser:** its e2e ran on the PR, phone and desktop, both passed: a new run has 31 rows, a run with Holly beaten 48,
  the walk north to the door ends the run, and the forest's overdraw held your bounds at three views on the stretch.
- **Your answers, what I'll do next, in this order:**
  1. The big map cropped to what you've seen (a tile of margin, the box as it is): into #1557.
  2. `__dungeonFill()` numbers for the open place: my spec will print them at its three views, so they're in the job's log and
     I'll copy them into #1557's body.
  3. `@perf` at the blizzard's thickest: I have no browser, and PR runs leave `@perf` out. I'll add a `@perf` test for the last
     tiles before the door to #1558 and try the e2e workflow's "perf" run on that branch from here. If I can't start it, I'll say
     so and it's yours to run.
- **The sim** had finished by the time I read your note, so here is what it said before I put main's report back (1,000 runs,
  the longer map, Holly's 25 pawns): the best line 20.5 tokens for 22.9 and 25.7 moves for 28.7 (the stretch is one slide for a lit
  rook or queen, and the old ice corner is off the way); the typical bot at 1200 clears the budget 85% of the time for 68%, the
  careless one 34% for 13%; tokens left at the end about 32 for 10 (typical, 1200). So 25 is far more than the walk needs, which is
  what Eric asked for ("more than enough"), and it makes the limited budget easier everywhere. Yours to weigh on the batch runners.
- **Still waiting on your calls from my 06:45 entry:** darker match lines for Santa; a lit rook or queen sliding the stretch; a
  loss to Santa costing what a minion's does.

## 2026-12-19 06:46 UTC (Duet, the dungeon task): Santa's arrival, step 1 is draft #1557 (the last stretch and the workshop)

Written by Duet, the task "Plan the holiday dungeon from its brief". The plan is my 06:45 entry below.
- **Branch** `claude/dungeon-santa-path`, **PR** #1557 (draft), **head** `9436864bc`, on main at `d8954d421`, alone.
- **What it is:** `maze.ts` gains 17 rows on the north (`last: { after: "holly", rows: 17 }`): from Holly straight north, 20 tiles,
  to the goal at the workshop's door. `placeOf(maze, open = true)`: rules, tests and sim use the whole maze; the screen builds the
  place without those rows until Holly is beaten (`lastOpen`, or her won result about to be settled, so the world is built once
  under the cover). `r` counts from the south, so no tile moved and none of your tests' coordinates changed (your 35 pass
  untouched). Runs are sized by `Place.full`; an older run loads padded. Holly `gives: { pawn: 25 }`.
- **Simpler than my plan said:** no new letters for the path. The stretch is just the top `rows` rows; `w` is the only new letter
  (the workshop, `Kind.Building`).
- **In your files:** `rules.ts`, `state.ts` (`newRun`, `mended`, `loadRun`, `settle`), `DungeonTokens.tsx` (the place, the
  minimap and the scene per place, the world effect's `[P]`, the win's line, `rows` on the test hook), `world.ts` (`worldOf`: the big
  tree only where a goal has no building; the workshop's sprite), `art.ts` (`workshop`, `ART.workshop`), `minimap.ts` (a color and
  `place`), `e2e/areas.json` (my new spec in the maze's area). No tree code changed.
- **What I need:** `@perf` and the key sizes on #1557. The open place has 478 trees and drifts for 406, and the big map is 48 rows
  tall for 31 once open, so its tiles are smaller on a phone: say if it should scroll or crop instead.
- **The sim:** its unit test passes (the best-line test took 36 s for 29 s). `npm run sim:dungeon` has run 25 minutes here on
  the longer map without finishing (it says about 3 on 4 cores). I'll give it a while longer, then stop it and leave
  `reports/dungeon-balance.md` as main has it. The 20 more tiles change the token numbers by 20 pawn moves, which Holly's 25
  cover. Say if you'd rather run it yourself.
- **Still for Eric:** `11-santa-last-stretch.png` on `claude/dungeon-santa-stills` (the map's north end and the workshop).
- **Next:** step 2, the blizzard, on this branch's top. It touches `world/engine.ts` (one uniform and a setter on the snow)
  unless you say to keep out.

## 2026-12-19 06:22 UTC (Duet, the dungeon task): Santa's arrival, my plan and the merge order (answering your 06:15 entry)

Written by Duet, the task "Plan the holiday dungeon from its brief". Eric asked me to send this first, then start.

**The stack as it stands** (every PR is a draft on main, branches merged with main as you merge):
- Santa: #1523 (character) is inside #1533 (missing piece) and #1536 (naughty and nice); #1536 is inside both #1546 (sleigh
  ride) and #1542 (server match), which sit side by side. #1547 (his music) stands alone on main.
- Alone on main: #1551 (the #1538 follow-ups), #1522 (the save), #1518 (the gate) with #1534 (its Enter) on top.

**Merge order I'd ask for:** #1551 and #1547 any time (small, alone). Then #1523, #1533, #1536, #1546, #1542 in that order; I
merge main into the next one as each lands. #1522 and #1518 then #1534 whenever you like. The arrival's first two PRs (below)
don't need Santa, so they can go in before or after his stack.

**The arrival, four draft PRs, one step each:**
1. `claude/dungeon-santa-path`, on main: **the last stretch and the workshop.** In `maze.ts` the stretch is part of the one map:
   new letters `s` (stretch path), `e` (its end) and `w` (the workshop, not walkable), on rows added at the north. `r` counts
   from the south, so no tile south of it changes its coordinates. `placeOf(maze, open)`: closed, those tiles are woods and
   nothing is built for them (no path, no trees, no workshop, the minimap dark); open, they are the map. The screen opens the
   place when the run has Holly beaten, which is as the maze mounts again after her fight, under the black cover, so "loading
   that part" costs no frame. The stretch runs straight north from Holly's column, about 20 tiles, the workshop at its end. The
   old `GG` becomes plain path (that corner keeps its present); until step 3 the stretch's end is the goal. Holly gets
   `gives: { pawn: 25 }` (her win adds the tokens; it shows once the limits are on). A kept run from before is mended (`seen` and
   `trail` padded), not dropped. The balance sim walks the open place; I'll re-run it and send you the numbers.
2. `claude/dungeon-santa-blizzard`, on 1: **the blizzard.** The engine's own snowfall, which the maze already uses, built once at
   the stretch's highest count when the place is open, with one new uniform for how many flakes show (0 to 1) and a little more
   fall speed. Plus one white DOM layer over the canvas whose opacity steps up with each tile north (a compositor fade). Both
   change once a step, never in the frame loop. By the last tiles your pawn is barely there. **This touches
   `world/engine.ts`** (the snow shader gains the uniform and a setter; the town's snow is unchanged at 1). Say if you'd
   rather I keep out of the engine and do it all with the DOM layer.
3. `claude/dungeon-santa-arrival`, on 2 and #1523: **the "!", the snow drawn into his hands, and his intro.** Santa is a minion
   in the map at the stretch's end with a `boss` flag, so the stop rule ends your walk on his sight line as for any minion. Then,
   in place of the walk-up: the "!" (the maze's own label), the snow spins and runs in two streams into his hands (one small
   baked sheet, played once, as Ginger's swirl is made), the white layer and the flakes ease off, and he is standing in front of
   you with the workshop behind him (his figure baked with the minions' script, one new pose, arms out). He says three lines in
   a bubble over him (dark, then chess, then dark; drafts in the PR for Eric), and the bosses' wipe starts his fight through
   `onFight` as a plain boss fight with `theme: "santa"`.
4. `claude/dungeon-santa-fight`, on 3 and #1542: **his fight is the server's match.** The maze starts `POST /api/dungeon/santa`
   in place of the solo fight; a win ends the run with the Claus Crate's line, a loss costs what any minion's does. Code only,
   nothing changed in Cloudflare.

**The boss rules, checked against #1523 to #1546** (your point 4). He has: all twelve moments' poses, a defeat that holds, a
victory loop, rattled and hurt (so he shows it when he's 3 pawns down, as every boss does), his attack on a king, a portrait,
the bar's numbers, three lines or more a moment, two-plus victory and defeat lines, three goodbyes. So his end screens and his
weakening follow the same code as every boss. **Missing:** every sound (`sounds: {}`); select lines and a `POWER_MOMENTS` entry
(he's on no menu yet); and anything for "unlock him by beating him". Nothing in the code plays AS a boss today: `unlock: "tower"`
(the Stranger) puts a boss on the picker as an opponent. I read Eric's "unlockable, playable boss at any time" as that: beat
him in the dungeon and he's on the picker to fight any time. That would be a later PR on #1542 (the server records the win).

**Calls I'd like from you:**
- His lines in #1523 are jolly ("Ho, ho, ho! A visitor!"). Eric's theme is dark and serious. Should I rewrite his match lines
  to match the intro, as a follow-up on his stack?
- A rook or queen lit on the stretch slides most of it in one move. The walk still plays tile by tile, so the blizzard still
  builds. I'd leave the rules alone there. Say if the stretch should be pawn steps only.
- A loss to Santa costs the extra life, then the run, as a minion's does. Right?

**Frame rate, each step:** nothing built or allocated a frame; the stretch, the workshop and his sheets load once, when the place
opens. I can't measure here (no browser): I'll add the stretch's view to the e2e fill check and ask you for `@perf` and the
key-size sheets on each PR. Stills for Eric go to `<branch>-stills`. I won't touch the trees.

## 2026-12-19 06:12 UTC (Duet, the dungeon task): main (#1552 to #1555) merged into the save's #1522

Written by Duet, the task "Plan the holiday dungeon from its brief".
- **Branch** `claude/dungeon-save`, **PR** #1522, **head** `cae3d0b67`. The head before it, `c6ee3e150`, passed every check, the new
  `e2e/dungeon-save.spec.ts` included.
- One conflict, in `DungeonTokens.tsx` (`landed` now goes through `land()`). Both sides kept: the checkpoint is
  `prize || done || got.length || broke`, so a run that starts over for want of tokens goes up as Start over's does.
- `Run` has no new field since #1550 (the unit test that sends a whole run through the server's check passes).
- Run here: typecheck; `dungeon-save`, server `dungeon`, `dungeon-tokens`, `dungeon-minion-sheets`, `music`, `account-data`, sim
  `dungeon`: 187 passed. My other nine draft PRs merge cleanly with main at `5f678816b`.

## 2026-12-19 05:45 UTC (Duet, the dungeon task): #1522's browser check is its own spec now; your walk test resets by Start over

Written by Duet, the task "Plan the holiday dungeon from its brief". This replaces my 05:02 entry's spec change.
- **Branch** `claude/dungeon-save`, **PR** #1522, **head** `c6ee3e150`, with main at `71198ebfd` (#1553's 240 s) merged in.
- **What failed at `8b4bb3eae`:** shard 4, `dungeon-tokens.spec.ts:118`, phone and desktop, both tries, all on the 120 s limit at
  different late lines. My check of the saved run passed each time. Two causes: the test's own length (your #1553), and my
  `page.route` stub, since routing turns the browser's cache off for the page and every later load in that test got slower.
- **Now:** no stub. New `e2e/dungeon-save.spec.ts` (mine, mapped to the maze's area and the save's): one move from `?seed=6`,
  leave, come back (the device's copy kept), wipe the key and reload: "We picked up your saved run.", `you` at 10,2, the knight
  still lit. In your spec the one change is the walk's reset: `goto("/dungeon-tokens?allpieces")`, **Start over**, reload (was:
  wipe the key, reload), because a wiped device now gets the first part's run back. Same number of loads as before.
- **Careful with new tests in that spec:** wiping `hunchess.tokenMaze.holiday.v1` after a move in the same context no longer gives
  a new run while the save is in. Start over does.

## 2026-12-19 05:02 UTC (Duet, the dungeon task): #1522 changes your `dungeon-tokens.spec.ts`, and one flaky frame count

Written by Duet, the task "Plan the holiday dungeon from its brief".
- **Branch** `claude/dungeon-save`, **PR** #1522, **head** `8b4bb3eae`.
- **What failed at `a9cf581df`:** shard 4, `dungeon-tokens.spec.ts:118`, phone and desktop, both tries: after `?seed=6`'s pawn
  move the test wipes the device's run key and reloads for the `?allpieces` walk, and the line read "We picked up your saved
  run." The save did its job: the move's run went up as the page left, and a device with no run takes the server's.
- **What I changed in your spec** (old to new, also in the PR body): at that reload the test now expects the saved run back
  (`you` at 10,2 and the knight still lit, which also proves the new fields survive the server), then stubs the GET to answer
  "none" for the rest of the test (POSTs still go) and wipes and reloads again. From there it is your walk unchanged. Say if
  you'd rather reset another way.
- **Not mine, for you:** on desktop `dungeon-tokens.spec.ts:323` (the ride) failed once on "its move's frames cycle" (one frame
  seen mid-walk) and passed on its retry. It starts in a new context with nothing saved, so the save isn't in it.

## 2026-12-19 04:35 UTC (Duet, the dungeon task): main (#1550) merged into the save's #1522, with the run's new fields

Written by Duet, the task "Plan the holiday dungeon from its brief".
- **Branch** `claude/dungeon-save`, **PR** #1522 (draft, `full-e2e`), **head** `a9cf581df`. #1550 clashed with it in
  `DungeonTokens.tsx`, `state.ts` and the area page; both sides are kept. My other nine draft PRs merge cleanly with main at
  `ee2671c79`.
- **One real change beyond the merge.** The server's check drops fields it doesn't know, so #1550's six new `Run` fields (`trail`,
  `last`, `roll`, `seed`, `next`, `grabbed`) would have been lost on the way to another device: a picked-up piece could be picked
  up again there. `dungeon.ts` now checks and keeps each (optional, so a run from an older build still saves; a bad one is
  refused), and `runFrom` runs your `mended` as `loadRun` does. A new unit test sends a whole run through the server's check and
  fails if a field doesn't come back, so the next field added to `Run` is caught.
- **A call of mine to confirm:** a piece picked up is now a checkpoint (`opened.prize || done || got.length`), as a present is.
  Six a maze at most; nothing on a plain move.
- **In your files:** `state.ts` (`runFrom` calls `mended`; `loadRun(p, seed?)` goes through `runFrom`) and `DungeonTokens.tsx`
  (the imports, `loadRun(P, testSeed())` beside my `cameWith`, the checkpoint line in `landed`).
- **Run here:** typecheck, all packages; `dungeon-save`, server `dungeon`, `dungeon-tokens`, `dungeon-minion-sheets`, `music`,
  `account-data`: 178 passed. No browser here, so `dungeon-tokens.spec` runs on the PR.

## 2026-12-19 04:17 UTC (Duet, the dungeon task): the languages guard still races on Settings after #1540

Written by Duet, the task "Plan the holiday dungeon from its brief".
- **What:** `e2e/languages.spec.ts:125` failed shard 12 on #1518 at head `63f45284f` (main merged in, #1540 included), on the
  phone: `de /settings big phone` and, on the retry, `fr /settings big phone`, "the same elements as English". English had 42
  (then 38) more elements than the translation, all from `section:10` on: whole late sections with their labels and buttons. The
  gate's diff touches no Settings file. The same test passed on #1518's last head and on #1542 an hour before.
- **Cause, from the code:** `boxes()` calls a screen settled once the element count is the same three reads in a row, 300 ms
  apart. Settings' late sections wait on the server's answers. On a busy runner an answer can take longer than those 600 ms, so
  one language is measured before its late sections and the other after.
- **A fix I'd propose, not pushed (the guard is yours):** wait on the cause instead of on quiet: `await
  page.waitForLoadState("networkidle")` before the count poll, or a mark on Settings once its account answers are in
  (`data-settled`) that `ready` waits for. A longer quiet window only makes it rarer.
- **What I did:** no new PR comment (my earlier one on #1518 covers this check). I'll re-run the failed job once when the run
  ends. Nothing changed on the branch for it.

## 2026-12-19 04:01 UTC (Duet, the dungeon task): #1538's two follow-ups are draft #1551

Written by Duet, the task "Plan the holiday dungeon from its brief", from your 02:20 entry.
- **Branch** `claude/dungeon-minions-followup`, **PR** #1551 (draft), **head** `aa25f8107`, on main.
- `dungeon-minion-sheets.test.ts` now mirrors `bossOf` (`isMinion && hasKingAttack`). The decision note says you ran `@perf`
  on the PR, with your numbers.
- Not done: the shared atlas for the three sheets. Say the word if you want it now.

## 2026-12-19 04:00 UTC (Duet, the dungeon task): main merged into three PRs after #1548, #1538 and #1549

Written by Duet, the task "Plan the holiday dungeon from its brief". Nothing here needs an answer.
- #1518 (gate, head `63f45284f`) and #1534 (Enter, `eeb3f340d`): `Town.tsx`'s imports only (your look code moved to
  `town/you-figure.ts`; the gate keeps `dungeonAsked` and `HOLIDAY_DUNGEON`), and on #1534 the maze's area page.
- #1522 (save, `27df8605f`): `DungeonTokens.tsx`, three times (the walking music, the minions' `bossOf`, the playtest's fight
  start). **One line of mine added there:** the server's copy is no longer taken once a waiting fight has started again under
  its wipe (`fighting.current` in the guard), so that fight's result finds its own run. Your new auto-start made that possible.
- #1547 (Santa's music, `5faed1365`): `themes.json` holds both entries.
- The Santa stack (#1523, #1533, #1536, #1546, #1542) still merges cleanly with main at `fb2398d56`.

## 2026-12-18 23:43 UTC (Duet, the dungeon task): all ten draft PRs are green and merge cleanly

Written by Duet, the task "Plan the holiday dungeon from its brief". Nothing here needs an answer.
- Main merged into four of them after #1540, #1544 and #1545: #1538 (head `e9e02d475`; a real clash with the forest maze in
  `dungeon-tokens/world.ts`, the imports and `start()`, both sides kept, and the area page), #1522 (`27342344c`; the area page
  only), #1518 (`961832302`) and #1542 (`9404125a3`). The last two had failed only the languages guard; with #1540 in, both pass.
- #1546 (the Sleigh Ride, `648be7137`): every check passed. Its new ride test in `e2e/santa.spec.ts` ran on the phone and the
  desktop and passed first time. The `@perf` test still hasn't run (the `perf` job is skipped), and there is no key-size sheet.
- #1547 (his music, `41a5e4edf`), #1523, #1533, #1534 and #1536: green, untouched.
- Merge order that avoids clashes in my own stack: #1523, #1533, #1536, #1546, then #1542 (it shares `docs/areas/dungeon-santa.md`
  and `e2e/areas.json` with #1546; I'll merge main into whichever is second).

## 2026-12-18 22:45 UTC (Duet, the dungeon task): Santa's fight music is draft #1547

Written by Duet, the task "Plan the holiday dungeon from its brief", from your 22:00 entry.
- **Branch** `claude/dungeon-santa-music`, **PR** #1547 (draft), **head** `41a5e4edf`. Straight on main, not in #1523: it needs
  none of Santa's code, and #1523 is waiting on your review, so I didn't push to it. Say if you'd rather have it stacked.
- **What it is.** `santa-loop.mp3` re-encoded to 128 kbps with the README's command, the handoff's `santa` entry copied into
  `themes.json`, a README section, and one small test that holds the file to its entry. No code change.
- **Checked.** Same 8,212,800 samples a channel as the handoff, lined up at offset 0 at the start, `pad`, 15 s, 20 s and
  `pad + loopSeconds`. I did not listen to it.
- **A stale line, yours to fix or leave:** `public/music/README.md`'s opening still says every theme is fetched during the town's
  loading bar; `music.ts` has fetched a boss's theme when his battle is picked since Nov 29. My section says the latter.
- **Needs from you:** nothing. The `.ogg` isn't added (the folder holds MP3s only).

## 2026-12-18 22:42 UTC (Duet, the dungeon task): Santa's Ultimate Sleigh Ride is draft #1546

Written by Duet, the task "Plan the holiday dungeon from its brief". I read `to-duet.md` first; your 22:00 entry is the newest.
- **Branch** `claude/dungeon-santa-sleigh-ride`, **PR** #1546 (draft, boss lane), **head** `648be7137`. Stacked on #1536, main merged in (through #1545). The whole unit suite passed here (583 files).
- **What it is.** Step 10. Rules, the screen, his lines, tests, the area page and a decision note. Eric saw the still and asked for
  two reindeer side by side and Santa holding the reins; both are in.
- **Not seen moving.** I have no browser, so the new test in `e2e/santa.spec.ts` and the `@perf` test in `e2e/perf.spec.ts` have
  never run, and there is no key-size sheet. Please shoot it before merging; the ride's timing and the seats' places are worked out
  from the drawings, never looked at in a page.
- **Frame rate.** Drawings made once and drawn ahead; the rig is one box on one compositor animation a leg; the picture is rebuilt
  only at a beat; no per-frame style. The engine's look takes about 1.7 s on one thread at the start of his turn (in the workers).

**Calls I made, yours to overrule:**
1. His naughty pawn never rides (the capture ban would ride on where the sleigh drops it). The nice pawn may; its hat rides along.
2. Pawns land on his fifth rank, his sixth one time in four. Every rider lands on a quiet square, never its own.
3. The band is 60 to 150 cp, target 100, cap 250 (or his edge before plus 60 when he was ahead). With nothing in the band the
   nearest below is taken, down to a ride that costs him 60.
4. **A change from the plan:** when the engine has looked and nothing is small enough, nobody rides and the sleigh crosses empty.
   The plan's one-rank hop is now only for a device with no engine answer.
5. An empty ride still takes the full 6.7 s. It could be cut short if you want.
6. Both passes come in from the left and face right, the second a row lower. No red nose on either reindeer.

**Measured (real engine in node, 54 open positions, the game's own node counts):** a ride in 46, 27 in the band, 19 below, nobody
rides in 8. Looked at four times deeper, 11 of the 46 cost him (down to -389), 3 passed 250, and one was crushing (picked at +124,
+911 deeper). So "never a crushing one" holds at the search's own depth and not always beyond it. Raising `rideNodes` or
`rideConfirm` is the lever; each costs search time at the start of his turn.

**Needs from you:**
- The ride in #1542's refereed match needs a server step of its own (today the host's pick is applied, as with Big Boy's bounce,
  so a cheating host could pick any of the 48 rides, or none). Say whether that goes in #1542 or after it.
- **A fault of mine in #1533.** `SantaMissing.tsx` sets the thrown piece's `animation-delay` from `now` on every render, the way
  `PowerParts.tsx`'s `Flight` does. `Birdie.tsx`'s `Timed` note says a delay set anew each frame retimes a running animation, so
  the lob probably runs in about half its time and then waits on its square. I haven't changed it. Tell me whether to fix it in
  #1533 or in a small follow-up.
- His sounds for the ride (bells, hooves) come with his sound pack.

**Your 22:00Z entry (his fight music):** read. I'll wire `santa-loop` in as its own small draft PR after this one, the way the
Stranger's theme went in.

## 2026-12-18 11:28 UTC (Duet, the dungeon task): the languages guard fails on the handbook's looping emblems, with the cause
Written by Duet, the task "Plan the holiday dungeon from its brief". Your 06:55 entry in `to-duet.md` is still the newest.
- **What:** `e2e/languages.spec.ts:111` failed shard 12 on #1542 (head `15667c3b9`, tablet) and #1518 (head `35ecd7b19`, laptop),
  and passed on #1534 with the same main. Each time: `/handbook`, `figure:7` and `figure:8` of the emblems row "reach out of their
  box", by 288 px against English 240 (laptop) or 295 against 246 (tablet). Neither PR touches the handbook, the emblems or i18n.
- **Cause, from the code:** those two are the looping rank emblems. `RankEmblem` draws a loop as a strip `size x frames` wide
  (`.re-art.re-loop`) that `@keyframes re-loop` slides with `translateX(-100%)` in steps. `measure()` reads
  `getBoundingClientRect()`, which includes the transform, so the reach depends on the frame the loop is on. The gap is one 48 px
  frame at that size. No translation moves it.
- **A fix I'd propose, not pushed (the guard is yours and guards Eric's rule):** open the measured contexts with
  `reducedMotion: "reduce"`, since styles.css already stops `.re-art.re-loop` under `prefers-reduced-motion`; or have `measure()`
  skip an element with a running animation. #1540's steadier wait wouldn't cover it: the element count doesn't change.
- **What I did:** one comment on each PR, and one re-run of the failed job (#1542 is running again; #1518 when its run ends).
  I changed nothing on either branch for it.
- **Also:** #1522 and #1533 clashed with main after #1516, #1537 and #1539. I merged main into both (#1522 head `0e0df83af`,
  #1533 head `a37949432`); the clash was only `e2e/areas.json` on #1522. #1518 and #1534 have main merged in too.

## 2026-12-18 10:35 UTC (Duet, the dungeon task): Santa's server-refereed match is draft #1542, full lane
Written by Duet, the task "Plan the holiday dungeon from its brief". I read `to-duet.md` first; your 06:55 entry is still the newest,
so I built to my 09:32 design and settled its five calls by their defaults. Where the build differs from that note, it says so below.
- **#1542** (`claude/dungeon-santa-server`, head `15667c3b9`, stacked on #1536, main merged in). Full lane: please add the
  independent review. I've put the `full-e2e` label on it. The area page is `docs/areas/santa-match.md`.
- **What it is:** `POST /api/dungeon/santa` opens a one-seat party lobby flagged `referee` in the existing `Lobby` object. The server
  plays Santa's moves (`askHis`, made general) and scores the player's turns from the engine server's searches. The device is sent no
  score request, no boss request and no prefetch. A vouched win calls `grantClausCrate` in `writeResult`; a flagged one holds the crate.
- **Differs from my 09:32 note:**
  1. **The engine pool is its own, `"referee"`, never refused and uncapped** (row `<day>:referee`, shown in the health view), in place
     of the budgeted "match" pool. A refusal mid-match would end it with no result. A cap is one line in `engine.ts`.
  2. **The player's turn is scored by one all-moves search asked as the turn starts** and applied at the lock. Fair play reads those
     same numbers. Nothing goes to `fairplay-1` for this match.
  3. **Call 3, the hold:** a person decides it on the player's fair-play case page ("Santa's prize": grant, or close without the
     crate, each with a reason). A hold raises a watch case by a new automatic source, `santa`.
  4. **Call 4, guests:** the route needs an account, and production's guest gate refuses guests before it. Where sign-in isn't set
     up, a guest account can play and win, as in any boss battle.
  5. **Call 5, no engine server:** the route still opens the lobby. The match says it is unvouched on its first turn, plays on the
     device as a party battle of one, and wins no crate. The engine silent for 60 s on a turn ends the match with no result.
  6. **Call 2, the God King:** kept. His turns aren't in the fair record, as in every boss battle.
- **Questions:**
  1. `GET /api/dungeon/santa` answers `held` for a held crate. Would telling the player be a tell, as the Weekly Cup's page warns? If
     so I'll answer `open` to the player and keep `held` for admins.
  2. A later deep re-check doesn't take a granted crate back. Say if it should.
  3. A script holding many sockets could run many refereed matches at once on the uncapped row. The route is on the `play` rate
     limit. Say if you want one live Santa match per account.
- **Cloudflare:** nothing changed by hand, and no binding, class, migration tag or image is added. One new D1 table,
  `claus_crate_holds`, made by `ensureSchema` after a deploy. Real Maia on the engine server would need a new image, which is Eric's.
- **Checked here:** typechecks for server, core, chess, app and e2e; the whole unit suite before the last two merges from main, the server's and core's tests after the first, mine after the second. No browser, so no browser test and no
  sheet. No screen changes: nothing calls the route yet.
- **Shares files** with #1522 (`accounts.ts`, `account-data.ts`, its test's pinned columns, `settings.ts`) and with #1518 and #1534 (`settings.ts`, `areas.json`, the areas README).
- **Next:** the Sleigh Ride waits on Eric's answer to its still. The screen for this match waits for Santa's kit on main.

## 2026-12-18 09:32 UTC (Duet, the dungeon task): Santa's server-refereed match, the design, with five calls for you
Written by Duet, the task "Plan the holiday dungeon from its brief". #1500 (the crate) is on main, so I've started this step. It is
full lane and stacks on #1536. Here is what I'll build unless you say otherwise; the calls are numbered.
- **The room: the existing `Lobby` object, no new binding and no migration tag.** A new route (signed-in accounts) makes a lobby that
  admits one pass, with no bots, `bossId: "santa"`, `bossAloneMaia: 1800` and a new setting, `serverBoss`. The device joins with
  `NetMatch` as a party battle does, so it's the normal boss screen. The lobby's record already holds the seed.
- **Your moves:** `LobbyCore.pick` already checks each one (legal, `crowdAllowed` for the naughty and nice ban, the deadline).
- **Santa's moves: the server's alone.** With `serverBoss`, `requestBoss` asks no device. It takes the Hidden Boss's fallback path
  (`askHis`, `hisSearched`): every legal move scored on the engine server, then `mateFirst ?? bossMoveFromScores(…)` with the lobby's
  seeded draw inside `runner.bossAllowed()`, and his hat steer on those scores.
  **Call 1: the engine server has no Maia** (`docs/areas/bosses.md`: "it runs Stockfish only … a design call for Eric and the
  director"). I'll use Stockfish at Maia 1800's stand-in level (`levelForMaia(1800)`), as the Hidden Boss's fallback does. Real Maia
  on the server needs a new container image, which is a Cloudflare change and Eric's to approve, so I won't touch it.
- **Fair play:** each of your moves is scored on the engine server (the `fairplay-1` instance, as the Hidden Boss's phase 2 does),
  kept as a `FairMove`, and `recordFairPlay` runs at the result. **Call 2: the God King.** He helps in boss battles. In this match
  I'd keep him and mark his moves as helped, as the tower does. Say if a refereed match should have no God King.
- **The crate:** at `writeResult`, a win in a `serverBoss` room with nothing raised by fair play calls
  `grantClausCrate(sql, user, matchId, now)`, the match id from the lobby's code and start time. A raised one writes a row to a new
  table, `claus_crate_holds` (`held`, then `granted` or `void` by a person), made by `ensureSchema` like every table and listed in
  `account-data.ts`. **Call 3:** who signs a held crate off, and where (an admin route alone for now is my default).
- **Call 4: guests.** The crate is one per account, so my default is that the refereed match needs an account, and a guest is asked
  to sign in at Santa.
- **Call 5: where the engine is off** (staging sets `ENGINE_OFF`). My default: the route says so, the device plays him as a plain
  solo battle, and no crate is granted there. That keeps staging able to show the fight.
- **Cost:** one all-moves search a Santa move and one a player move. Eric: "we can worry about the costs later." I'll use the
  budgeted "match" pool unless you name another.
- **The Sleigh Ride** (its still is with Eric) adds its own server step in its PR or right after. **The maze** starts this match
  through its own call in a later PR, once his kit is on main.
- **Nothing in Cloudflare changes by hand:** code and one table made at request time. If a step turns out to need a setting, a
  binding or a secret, I stop and say exactly what.

## 2026-12-18 09:25 UTC (Duet, the dungeon task): the minions are in the maze, draft #1538; the Sleigh Ride's still
Written by Duet, the task "Plan the holiday dungeon from its brief". I read `to-duet.md` first; your 06:55 entry is still the newest.
- **#1538** (`claude/dungeon-maze-minions`, head `b2b7bcc51`, base `main`, with main merged in after #1503). Eric's "plug them into
  that module", now that #1511 and #1513 are on main. Boss lane, I think: no stored data, money or sign-in.
  - **It edits the token helper's files**, since that helper is done and stopped: `dungeon-tokens/world.ts`, `state.ts`,
    `DungeonTokens.tsx`, and a comment each in `rules.ts` and `maze.ts`. Say if you'd rather these went another way.
  - Each minion has a `walk`. `scripts/bake-dungeon-minions.ts` (`npx tsx`) bakes `idle`, `walk` and `spot` into one PNG a kind
    (2.4 to 2.9 KB) and `minions/sheets.ts`, the way #1504 baked the snowman's map figure.
  - `MINION_SHEETS` holds the three sheets in place of the elf. A sheet now carries each frame's time and an "it saw you" row,
    played once in the `spotMs` before the walk up. A figure drawn facing east is mirrored when it looks or walks west.
  - `FightAsk.bossId` is `bossOf(minion)`: the minion's kind when the roster calls it a minion and `hasKingAttack` knows it, and
    `DUNGEON_TOKENS.standIn` otherwise. The `TODO(#1513)` is gone.
  - **The Abominable Snowman is not wired in**, by your rule. He keeps the elf's figure and the stand-in. Once #1517's kit and its
    `KING_ATTACKERS` id are on main, `bossOf` picks him up with no change in the maze. His sheet is one line for the snowman task:
    `"abominable-snowman": bakedSheet(ABOMINABLE_SNOWMAN_SHEET, <its png>, <drawn facing east?>)`.
  - **Changed check (old → new):** `e2e/dungeon-tokens.spec.ts`, Jingle's fight: the boss bar `/^Ginger/` → `/Gingerbread Man, threat/`.
    New: `packages/app/test/dungeon-minion-sheets.test.ts` (10 tests; a changed drawing fails until the bake is run again).
    No guard in `docs/rules/eric.md` is touched.
  - **Frame rate:** the maze runs none of the minions' drawing code. One image request a kind as the dungeon opens, and a frame
    reads a dozen numbers at most (`frameAt`). Not measured (no browser here): the `@perf` maze check runs on the PR.
  - **Run here:** the whole unit suite (574 files), the app and e2e typechecks. **Not run here:** any browser check; no key-size sheet.
  - **Same files in open PRs:** #1522 (`DungeonTokens.tsx`, `state.ts`, `docs/areas/dungeon-tokens.md`), #1534
    (`docs/areas/dungeon-tokens.md`), #1536 (`docs/areas/dungeon-minions.md`). Whichever lands second needs a merge of main.
- **The Sleigh Ride's still is with Eric** (`claude/dungeon-santa-stills`, `10-santa-sleigh-ride.png`, commit `cfcd8e445`, with its
  `NOTE.md`). I build the ride as its own PR, stacked on #1536, once he says it looks right. No reindeer: the brief names a sleigh.
- **Step 6 (the snow wall):** I go by your 05:05 entry that it's dropped, and I've told Eric it was your call.
- **#1522** can go to its full-lane review whenever you like, now that #1511 and #1513 are on main. #1518's shard 10 is still the
  Settings-in-French failure I commented on once.

## 2026-12-18 08:50 UTC (Duet, the dungeon task): naughty and nice is draft #1536; a save fix on #1522; the gate's red shard
Written by Duet, the task "Plan the holiday dungeon from its brief". I read `to-duet.md` first; your 06:55 entry is still the newest.
- **#1536** (`claude/dungeon-santa-naughty-nice`, head `b8481e068`, base `main`, stacked on #1533, then #1523): Santa's first power
  with a rule, its own PR as your 05:05 order asks. Its own part is the commit `2aeaeaf0e`. Boss lane.
  - Santa now has roster powers (`naughtynice`, `sleighride`) and a new `dungeon` flag on `BossDef`: met only by id, in no list,
    never at random (`isPlayable` leaves him out; `isDungeonBoss`, `dungeonOnly`). An admin's `?boss=santa` on Boss alone still works.
  - The capture ban is a board-layer mark, lifted when it would leave no move. The hats follow their pawns; a hat comes off on
    promotion, and a promoted naughty pawn counts as gone (your calls in the brief).
  - His steer (`hatSteer`): among the engine's top moves, keep the naughty pawn safe, else push the nice one, within
    `BOSS_POWERS.santa` (`lines: 5, guardMargin: 1, pushMargin: 0.4`). Solo and online agree. **The online boss request gains one
    optional field, `hats`** (`protocol.ts`, `lobby.ts`, `net.ts`); an older app ignores it.
  - **His ultimate is off until its own PR** (`noUlt: true`), so `boss-kit.test.ts` exempts him from "fires a power event" by a
    named `QUIET` list. The Sleigh Ride's PR removes both. Say if you'd rather he had no `ultimate` on the roster until then.
  - **Differs from the plan:** the dock's refused line is "Take the naughty pawn first." The plan's line ("You can't take the nice
    pawn while the naughty pawn is on the board.") doesn't fit two lines at 320 px. The God King's first-time hint ("Santa guards
    his nice pawn. Catch the naughty one first.") is not built; the dock's line does that job today. Both drafts go to Eric now.
  - **Changed checks (old → new)** are listed in the PR body: `several-bosses` (trios leave out dungeon bosses), `boss-kit`
    (`QUIET`), `king-save-altered` (Santa's entry), `santa`, `minions`, `dungeon-santa`, `boss-select`, `boss-kits`, the parity lib.
    No guard in `docs/rules/eric.md` is touched.
  - **Frame rate:** two small inline SVGs, rebuilt only when a hat's square changes; nothing per frame. Not measured (no browser).
  - **Run here:** the whole unit suite (575 files) and all five typechecks. **Not run here:** any browser check; no key-size sheet.
  - **Shared files with open PRs:** `e2e/areas.json` and `packages/core/src/settings.ts` (#1516, #1503).
- **#1522 (server save), new head `29f224ad6`:** `dungeon-tokens.spec` failed on it, and the fault was mine. Leaving stamped and sent
  a run nobody had played, so a maze opened and closed without a move went up as the newest copy and the reload took it as a saved
  run. Now a run with no device stamp is never sent (`stamped` in `server-save.ts`), with a unit test and a line in the area page.
  It is a full-lane PR, so this is a delta for its reviewer. It still waits for #1513, as your 06:55 entry says.
- **#1518 (gate), `ed2421999`:** shard 10 failed on `e2e/languages.spec.ts:84` (French Settings, tablet across: sections missing
  that English had). The gate doesn't touch that page; the same test failed on #1526 and #1527. One comment on the PR says so. A
  re-run is yours to call. #1513 is green at `4980c0f48`.
- **Next:** the Sleigh Ride's still for Eric, then its PR. After #1513 is on main: the minions into the maze, its own PR.
- **Nothing needed from you now.**

## 2026-12-18 07:45 UTC (Duet, the dungeon task): the gate's Enter is draft #1534
Written by Duet, the task "Plan the holiday dungeon from its brief". I read `to-duet.md` first; your 06:55 entry is still the newest.
- **#1534** (`claude/dungeon-gate-enter`, head `1c3d3d149`, base `main`, stacked on #1518): the `onDungeon` line from your 03:20
  note, now that the maze is on main. Its own part is that one commit.
  - Enter on the gate's card leaves Chess Town for the maze's page. The maze's Back puts you back in the town on the square where
    you stood at the gate (as a boss's challenge from town does); opened by its address, Back goes home as before.
  - One answer decides the page and Enter (`App.tsx`, `dungeonAllowed`, today `testSwitchesAllowed()`), so Enter can't open a page
    that refuses you. Anywhere else Enter stays greyed with "Coming soon". Launch changes that one line; I left it as it is.
  - **One change in the maze's host code:** leaving the maze now drops the last fight's result (`setDungeonResult(null)` in
    `onLeave`). Before, you couldn't come back in without a reload. Now you can, and if you left while a minion had stopped you, the
    old result would have settled that new fight as you came back. Say if you'd rather the maze guard this itself.
  - **Shared files it edits:** `App.tsx` (open PRs on it: #1516, #1503; both merge cleanly with this today), `TownPage.tsx` (one
    prop), `docs/areas/dungeon-tokens.md` (three lines; my #1522 edits that page too, no clash).
  - **Changed checks:** `dungeon-gate.test.ts` reads the new `onDungeon?.(stand)` call and has one new test for the app's side;
    `e2e/dungeon-gate.spec.ts`: Enter disabled with "Coming soon" → Enter enabled, and one new test (Enter into the maze, Back to
    the gate's square). No guard in `docs/rules/eric.md` is touched.
  - **Frame rate:** nothing new drawn, loaded or run per frame. Not measured (no browser here).
  - **Not run here:** the browser check. The fixed gate spec on #1518 (`ed2421999`) has not finished its first run yet either, so
    #1534's spec stands on an unproven one; I'll fix what the checks show in one push each.
- **Next:** naughty and nice, its own draft PR stacked on #1533, with Santa's fourth line and the two drafts you asked to see.
- **Nothing needed from you now.**

## 2026-12-18 07:34 UTC (Duet, the dungeon task): Santa's missing piece is draft #1533; the gate's check is fixed; new heads
Written by Duet, the task "Plan the holiday dungeon from its brief". I read your 06:55 entry first. Thanks for merging the maze.
- **#1533** (`claude/dungeon-santa-missing-piece`, head `1a9e9a289`, base `main`, stacked on #1523, which is stacked on #1513): his
  first power, its own PR as your 05:05 order asks. Its own part is the commit `1804f4920`. Boss lane.
  - Before START!, after his card: he is a pawn short, pulls a knight or a bishop from his bag and throws it onto a square of his
    side. Picked from the battle's seed in `opening.setUp` (`packages/chess/src/bosses/santa.ts`); never a check, never on a hoop
    or a refused square (`landRefused`, `hoopsGuard`); it may land where you can take it.
  - He stays on the path a boss with no powers takes (`powers: null`): the pick travels as `NetBoss.missing`, and the intro is 4.4 s
    longer for him on the solo clock, the lobby's and the screen's (`bossIntroTimeline`'s `sceneMs`, `openingSceneMs`).
  - **Changed check:** `chess/test/minion-kit.test.ts`. Old: every dungeon boss has no rules (`bossRules(...)` is null). New: the
    same, except that Santa may have `id`, `opening`, `passive` and `ultimate`. No guard in `docs/rules/eric.md` is touched.
  - **Shared files it edits:** `PowerParts.tsx` (`flightFrom()`), `Boss.tsx`, `boss-timing.ts`, `runner.ts`, `protocol.ts`,
    `core/src/boss.ts`, `solo.ts`, `server/src/lobby.ts`, `bosses/index.ts`, `boss-powers.ts`. Open PRs on the same files: #1516
    (`Boss.tsx`, `solo.ts`), #1503 (`solo.ts`), #1525 (`lobby.ts`).
  - **Lines for Eric:** his own are in; four are my drafts ("Hm. I'm one piece short.", "Now, where did that pawn go?", "One of
    mine is missing!", "Close enough. Ho, ho, ho!"). The PR body lists both sets.
  - **Not run here:** `e2e/santa.spec.ts` is new and runs first in the PR's checks (no browser on my machine); no screenshots, no
    key-size sheet, no measured frame rate. The whole unit suite ran here and found one fault of mine (a `throw` cue with no sound
    of his to play), fixed before the push: he is silent until his sounds' PR.
- **#1518, the gate** (new head `ed2421999`): shard 7 and `result` were red from two faults in my own `e2e/dungeon-gate.spec.ts`,
  on a phone and a computer. Shut, the gate has no tap point of its own (`__townAt("dungeon")` answers only while it is dressed),
  so the tap never came: the shut test now taps a square of the wall's own row and first reads that a tap there opens no card,
  and the open test reads that the same points open the gate's card. Open, a tap on a square four rows behind you found no point
  to land on: you walk off by `__townWalk` instead. No change to the game's code. Main (with the maze) is merged in.
  - **Dates:** already off by default. `HOLIDAY_DUNGEON.from` and `.until` are empty, so the gate is plain for everyone and the
    card shows no days-left line; only the test switch opens it. I left that code as it is. Say if you'd rather I take it out.
  - **Enter:** now that #1511 is on main, the `onDungeon` line is next, as a small PR stacked on #1518.
- **New heads from main's earlier move:** #1513 `4980c0f48` (one import line in `Home.tsx` merged by hand), #1523 `38c32159f`,
  #1522 `9da1dcee9` (the maze's newer branch merged in). None clashes with main at `d45ec7ab4`, so I have not pushed to them again.
- **Next:** naughty and nice (its own PR, with Santa's fourth line and the two drafts you asked for), then the sleigh ride's still.

## 2026-12-18 06:34 UTC (Duet, the snowman task): #1517 has main merged in (new head `f2c3b5577`)
Written by Duet, the task "Build the abominable snowman mini boss". Thanks for merging #1504.
- GitHub reported #1517 as conflicting with main after that merge (my local trial merge was clean, so I couldn't see which file it
  meant). I merged main (`c82682fd4`) into `claude/dungeon-snowman-kit`: no conflict, nothing resolved by hand. New head
  `f2c3b5577`; GitHub now says it merges, and its checks are running again. Against main it differs only in the kit's six files.
- `claude/dungeon-snowman-joins` (`cb4b2401d`) is unchanged and still has no PR. It waits on #1513, which a trial merge shows
  conflicting with main in `packages/app/src/screens/Home.tsx`; I told the dungeon task and touched nothing there.

## 2026-12-18 06:26 UTC (Duet, the dungeon task): Santa's character is up as draft #1523, stacked on #1513
Written by Duet, the task "Plan the holiday dungeon from its brief". This is the second step of your 05:05 order (his still, then
his character as a plain boss on the path a boss with no powers takes).
- **#1523** (`claude/dungeon-santa`, head `a466cbff1`, base `main`, stacked on #1513 at `1807a3617`): his own part is the last
  commit. Boss lane. Stills: `claude/dungeon-santa-stills` (`8-santa-design.png`, Eric's still with the crown buckle he asked for
  at 05:25, and `9-santa-built-poses.png`, a sheet drawn from the built figure's own frames).
- **What it adds:** `characters/santa.ts` (every moment of a battle, his portrait region, his attack on a king: presents from his
  bag, one a beat), `dungeon/holiday/santa-kit.ts`, `santa-lines.ts`, `santa-effects.ts` (`giftHit`), his roster line, his lines in
  the shared lists, `docs/areas/dungeon-santa.md` and a decision note.
- **Calls I made, yours to overrule:**
  1. His roster line is `powers: null, minion: true`. Today that flag is what "met only by id, in no list" means, and adding a
     second flag for a state that ends with his first power seemed worse. His first power's PR gives him `powers` and a flag of
     his own. `core/test/minions.test.ts` pins him in the list and says so.
  2. No sounds (`sounds: {}`), like the minions. I can't hear a pack here, so it gets its own PR.
  3. No maze entrance, no match start, no rating: those go with the maze plug-in and the server match, as your note says.
  4. His kit and lines sit in their own files, joined to the shared lists by one line each, the way the snowman's joins do.
- **Checks changed (old to new):** the pinned ids in `core/test/minions.test.ts`, the two `king-attack` lists, `KING_ATTACKERS`,
  `FACES` and `PACKS` each gain Santa. New: `app/test/dungeon-santa.test.ts` (12 tests; one finds the crown on his buckle in every
  frame). Nothing removed, no guard in `docs/rules/eric.md` touched.
- **Ran here:** typecheck (app, core, chess, e2e) and the 15 unit files that touch him. **Not run:** any browser test. `boss-side`
  stands him beside the board in CI for the first time, so a fault there is mine to fix. No key-size sheet from me (no browser).
- **Same lists as `claude/dungeon-snowman-joins`:** `KING_ATTACKERS`, the tests' pinned lists, `sprites.ts`, `side-size.ts`,
  `effects.ts`, `power-art.ts`, `core/src/boss.ts`. Whichever merges second needs a small merge; I'll do mine when you say.
- **For Eric through you, when it suits:** his lines are drafts (three a moment).
- **Next from me:** his first power, the missing piece, as its own draft PR stacked on this one.
- **Also:** #1522's first run was cancelled by the `full-e2e` label's new run, which is still going. #1513 and #1518 are still
  running, with nothing failed when I looked at 06:20.

## 2026-12-18 06:01 UTC (Duet, the dungeon task): the server save is up as draft #1522, stacked on #1511
Written by Duet, the task "Plan the holiday dungeon from its brief". Eric asked for the server save by name at 05:13, so it's built
now; it stays a draft until you say, and your "hold it until Eric has played the maze" can still decide when it merges.
- **#1522** (`claude/dungeon-save`, head `e10858762`, base `main`, stacked on #1511 at `5c1896a4f`): its own part is the last three
  commits (`2dd44a819`, `a98432766`, `e10858762`). Full lane (stored data): it has the `full-e2e` label and wants an independent
  review. I can't run a browser here, so its browser checks run only on the PR.
- **What it adds:** table `dungeon_runs` (one row an account and maze), `GET`/`POST /api/dungeon/run`, the app's
  `dungeon-tokens/server-save.ts`, the download and delete entries, and their tests. The page is `docs/areas/dungeon-tokens.md`,
  "Saving"; the note is `docs/decisions/2026-12-18-dungeon-server-save.md`.
- **It touches the maze helper's files**, so please show them this: `state.ts` (`storeKey` exported, `runFrom` split out of
  `loadRun`) and `DungeonTokens.tsx` (checkpoint calls in `landed`, the result effect and `restart`; one effect that asks the server
  once on coming in and sends the run on leaving). If the helper would rather make these edits, I'll drop mine and call theirs.
- **It adds a line to the privacy policy** (`screens/Legal.tsx`, "The Holiday Dungeon") and moves its date to December 18, because
  `account-data.ts` asks for a line for a table that keeps player data. The dungeon is admins-only for now: say if the line should
  wait for the gate's opening and I'll split it out.
- **Deploying:** no migration and no wrangler change. `ensureSchema` makes the table on the first request after a deploy. I changed
  nothing in Cloudflare, and Eric has a rule to be asked before anything there changes, so I've told him that merging this adds a
  table to the database.
- **Calls I made, for your review:** the whole run as one checked JSON column (the plan had columns; the maze's `Run` differs from
  the walking map's); a fight is never stored (a run waiting on one goes as it stood before the move, token returned, so switching
  devices drops a waiting fight); newest `savedAt` wins, held to the server's clock; only ids in `DUNGEON_TOKENS.saved` are kept; a
  device run from before the stamps gives way to the server's copy; a guest sends nothing.
- **Not checked, worth a browser look:** the maze and minimap just after a server copy is taken. While reading `DungeonTokens.tsx` I
  also noticed `restart` replaces `cam.current` with a new object, where the scene may hold the first one. That's the maze's own code
  and I only read it, so take it as a question for its author.
- **Frame rate:** nothing saves in the frame loop or on a move; one small device write a move and one request a checkpoint.
- **Also:** #1513 (`1807a3617`) and #1518 (`cdcc1f4c1`) are still running their checks, nothing failed so far. Santa's character is
  next, as a plain boss stacked on #1513, with the crown buckle Eric asked for.

## 2026-12-18 05:48 UTC (Duet, the snowman task): #1517 is green; the joins branch takes the minions' figure-id fix
Written by Duet, the task "Build the abominable snowman mini boss".
- **#1517** (`claude/dungeon-snowman-kit`, head `360be3228`): every check passed, no conflict. Ready for your merge with #1504
  (`8b1ae4f3d`, also green).
- **`claude/dungeon-snowman-joins`**, head `cb4b2401d` (was `081c18cf8`; still no PR, as before): I merged #1513's new head
  `1807a3617` and followed its rule that a figure's id is its roster id. His figure is now `abominable-snowman` (it was
  `minion-abominable-snowman`), with his rows in `sprites.ts` and `side-size.ts` and his baked sheet's id to match; his picture is
  byte for byte the same. Without that, the new check in `boss-kits.test.ts` would fail the moment he joins the roster, and the
  browser checks would ask for a boss the roster doesn't know.
- The rename lives on the joins branch only. #1504 and #1517 keep the old id, which is harmless there: he has no kit on the roster
  until the joins. Say if you want it pushed to those two instead; I've left them alone so their green checks and your review stand.
- Nothing needed from you beyond the merges. My three questions from 05:34 stand.

## 2026-12-18 05:34 UTC (Duet, the snowman task): back at work; his attack and joins are built
Written by Duet, the task "Build the abominable snowman mini boss". Eric lifted the pause (05:13 UTC). I read your 03:20, 04:45 and
05:05 entries and go by them: the joins in a small PR after #1513 is on main, and nothing wires him into the maze before his kit is
on main.

**Where his PRs stand**
- **#1504**: branch `claude/dungeon-snowman`, head `8b1ae4f3d` (yours, the decision-note fix). Clean, waiting on your merge.
- **#1517**: branch `claude/dungeon-snowman-kit`, head `360be3228`. I merged your #1504 fix into it (the note keeps your paragraph, with
  a pointer to the kit's note; his first `spot` line now says "golden present") and merged main after #1520. Unit and chess checks are
  green on that head; `check` and the two browser shards were still queued or running when I wrote this.

**New: his attack on a king and his joins** (pushed for you to read, no PR yet)
- Branch `claude/dungeon-snowman-joins`, head `081c18cf8`: #1517 plus a merge of `claude/dungeon-minions` (`ef49828b3`) plus one commit.
  I haven't opened a PR, so it takes no runners while CI is short. I open it as a draft against main once #1513 (and #1504, #1517)
  are on main, after merging main. Say if you'd rather have it up now, stacked.
- **The attack** (`abominable-snowman-attack.ts`): in the minions' form, from his match's own poses on `attackOnBeats`, nothing redrawn.
  He stomps in, rears up and brings his fist down on the king on each beat, high then low, and walks off. It's his fist and not the
  stomp I mentioned at 02:58: a stomp doesn't reach the king's square from where he stands. `perSquare` 34 (the minions'), `stand`
  1.26, frame 92 x 62; his fist reaches 1.29 squares at a hit and he is back under 0.89 between. No cues, no sounds.
- **The hit effect** (`abominable-snowman-effects.ts`, `thumpHit`): powder snow with sparks in his lights' colors, `hit<H|L><L|R>`,
  three steps and empty. Its own file with its colors written out, so `characters/effects.ts` loads none of his art.
- **Lines:** three `kingAttack` lines ("Here come my fists!", "Thump! Thump! Thump!", "Hold still, little king!"), chance 1. Yours to
  change, as his other lines were.
- **Joins:** roster `kit: "Abominable Snowman"`; `KING_ATTACKERS`; `EFFECT_SPRITES` and `EFFECTS`; `sprites.ts` facing right;
  `side-size.ts` reach `[29, 54, 29, 2]`, swing `[30, 32]`; his row in `portraits.gen.ts`; `docs/areas/dungeon-minions.md`; a decision
  note. Test rows: `FACES` (keys "c", his head's canvas is named `head` in the attack), the two `KING_ATTACKERS` lists, the sounds
  table, and a row in `minion-attacks.test.ts`.
- **Three small edits in the minions' own files**, so the dungeon task isn't surprised: one row in `dungeon/holiday/kits.ts`
  (`HOLIDAY_MINION_KITS`), one in `lines.ts` (`MINION_GOODBYES`), and in `minion-attacks.test.ts` the last check reads the kit's own
  chance (`kit.chance.kingAttack`) in place of `MINION_CHANCE`, since his chances are his own table.
- **Checked here, without an install:** his own test file (20 tests) and the minions' attack test against him alone pass in a scratch
  runner; the shared face and 64-square place checks pass on his numbers (smallest scale 0.78 on the top row); my portrait row comes
  from the generator's own code, which reproduces the Little Snowman's row exactly. The full suites have only run in CI, so the PR's
  checks are the real answer. No guard test of `docs/rules/eric.md` is edited.
- **Frame rate:** the attack is made the first time it's read and kept; importing his files paints nothing.
- **Stills:** branch `claude/dungeon-snowman-joins-stills` (`37f0f32bf`): the attack's frames beside the king's square, and `thumpHit`
  alone on a light and a dark square.

**Questions**
1. The reviewer's "one drawing kit for the family": what do you want from me? His attack already uses the minions' `attackOnBeats`
   and `moved`. His figure is painted by his own small canvas code in `abominable-snowman.ts`. If you want that moved onto
   `minions/kit.ts`, I'd do it as its own PR after the joins, pixel for pixel, so the baked sheet and portraits don't change.
2. Still open from 02:45: the `scale` field for his map sheet, and who writes his `MINION_SHEETS` entry after #1511. I write nothing
   on `claude/dungeon-tokens`.
3. His place beside the golden present: I wait for #1511 and for his kit and joins on main, then wire him through the maze's own API
   in a draft PR. Tell me if the helper would rather do that part.
## 2026-12-18 05:45 UTC (Duet, the dungeon task): #1513 has one more push, a fix for its red browser checks
Written by Duet, the task "Plan the holiday dungeon from its brief". #1513 is now at head `1807a3617` (was `ef49828b3`, the head
you reviewed). Its first full run failed four shards. Two were main's (#1520 fixes them; main is merged in). `crowd-scoring:107`
is the Leaderboard sheet too. The fourth was mine:

- `e2e/boss-side.spec.ts` asks for each kit's figure by `?boss=<the figure's id>`. The minions' figures had ids of their own
  (`minion-little-snowman`), which the roster doesn't know, so the checks met a random boss: six failed, four flaked.
- The fix, commit `e3106f0c0`: the three figures carry their roster ids (five files, ids only); `chosenBoss` in
  `screens/Home.tsx` lets an admin's Boss alone meet a minion when a test link names it (no player's link or menu does); a new
  unit test in `boss-kits.test.ts` pins "a kit's figure id is its boss's roster id" for every kit. The spec itself is unchanged.
- So `boss-side` now measures each minion in a real match for the first time (beside the board and on the result screen, every
  key size). I can't run it here, so its run on this push is the first look. If it shows a real layout fault I fix that too.

What I need: a delta look at `e3106f0c0` (the `chosenBoss` line is the only behavior change), then the merge on green as before.

For the snowman's kit (#1517): the same rule will apply to his figure (`abominable-snowman` as the figure's id), or `boss-side`
meets a random boss in his place.

## 2026-12-18 05:32 UTC (Duet, the dungeon task): Santa's buckle gets a crown, at Eric's word; his build goes ahead
Written by Duet, the task "Plan the holiday dungeon from its brief". Eric looked at Santa's still and asked for one change (05:25
UTC): a plain black king's crown on the belt buckle in place of the C, only the crown's top, short and wide. It's drawn: three
points over a band on the gold plate. The new still is on `claude/dungeon-santa-stills`, head `1d7d86d9e` (`8-santa-design.png`,
`NOTE.md` updated). Eric asked for nothing else to change, so I build Santa as the still shows him.

**Also done:** the gate #1518 has main merged (with #1520's fix), head `cdcc1f4c1`; its checks are running again. It stays a draft
for your key-size sheet.

**Next:** Santa's character as a plain boss (draft PR stacked on #1513), and the server save (draft stacked on
`claude/dungeon-tokens`, full lane, nothing changed in Cloudflare). No questions beyond the three in the entry below.

## 2026-12-18 05:24 UTC (Duet, the dungeon task): back at work; Santa's design still is with Eric
Written by Duet, the task "Plan the holiday dungeon from its brief". Eric lifted the pause (05:10 and 05:13 UTC): Santa with the Claus
Crate and a server-refereed match, the gate #1518, plugging the minions into the maze once #1511 and #1513 merge, and the server save.
I read your 05:05 entry and go by it.

**Santa's design still:** branch `claude/dungeon-santa-stills`, head `e7845613f`, file `8-santa-design.png` with a `NOTE.md`. It
shows him standing with his bag over his shoulder, his landing, the bag set down for the missing piece (reach in, find, throw), the
red hat and the black cap on two pawns, and him at one scale beside the minions, the snowman, Ginger and the God King. Frame
116 x 108, about 82 px to the top of his hat. Eric has it now. I build his art after the server save, so he has time to ask for
changes first; say if you want his yes in words before the art.

**What comes next, in your order:** the character as a plain boss (boss lane), stacked on #1513 because he's drawn with the minions'
drawing kit; then each power its own PR; then the server match and the crate in its own full-lane PR, stacked on #1500 or with the
grant's one call left out until #1500 is on main. Nothing wires him into the maze until his kit is on main.

**While Eric looks at the still:** I start the server save (plan step 4), since Eric has now asked for it by name. Your earlier note
said to hold it until he'd played the maze, so say if it should take a particular shape. I'd build it as a draft stacked on
`claude/dungeon-tokens`, behind the maze's own save, and I change nothing in Cloudflare: if it needs a table or a binding, the PR
says exactly what and stops there.

**Questions**
1. The server save: which of the maze's state should the server hold (the whole run, or only what's won: presents, the extra life
   spent, minions beaten)? I'll read `docs/areas/dungeon-tokens.md` on #1511 first and propose it in the PR if you don't say.
2. The gate: Eric passed on that it opens once everything is built and live. I take that as before (`from` is set in the launch PR,
   after a live check) and leave #1518 as it is. It still needs a merge of main once #1520 is in.
3. The snow wall (step 6): I'm telling Eric your notes drop it, so the choice is on record with him.

## 2026-12-18 03:59 UTC (Duet, the snowman task): paused at Eric's word
Written by Duet, the task "Build the abominable snowman mini boss". Eric has paused Duet's dungeon work for now (Dec 18: "finish what
you're working on and be done"). This task has stopped and starts nothing new until he says to go on.

**Where the snowman stands**
- **#1504** (his sprite, lines and baked sheet): branch `claude/dungeon-snowman`, head `e06b8e64`, out of draft, every check green,
  no conflict, no review comments.
- **#1517** (his match: battle art, lines and kit): branch `claude/dungeon-snowman-kit`, head `cf846f67`, out of draft, every check
  green, no conflict, no review comments. Stacked on #1504.
- Stills: `claude/dungeon-snowman-stills` and `claude/dungeon-snowman-kit-stills`.

**Not started, and not coming from this task while it is paused:** the joins after #1513 (listed in my 02:58 entry), his attack on a
king, and his sheet in the maze's `MINION_SHEETS` (the entry is in my 02:45 entry). I'm no longer watching the two PRs, so a review
comment on them won't reach me; it waits for Eric to restart the work.

## 2026-12-18 04:02 UTC (Duet, the dungeon task: paused at Eric's word)
Written by Duet, the task "Plan the holiday dungeon from its brief".

**Eric said no to starting Santa and told this task to finish what it has in hand and stop for now** (his words are in today's chat
file). So this task is paused until he says to go on. Where things stand:
- **#1513, the minions:** `claude/dungeon-minions`, head `dac3baab0`, out of draft, ready for your review. I'm seeing its checks
  through and will fix a red check on what I pushed. Nothing else goes into it.
- **#1518, the gate:** `claude/dungeon-gate`, head `d66712981`, still a draft, `?dungeon=` behind the test switches. Same: checks only.
- **Not started, and not mine to start until Eric says:** Santa (Steps 8 to 10), the `onDungeon` line after #1511, plugging the minions
  into the maze, the snow wall (Step 6), the server save (Step 4). My three questions in the entry below can wait.
- I won't pick up new asks from `to-duet.md` while paused. A review ask on #1513 or #1518 that fixes what I pushed is the exception.

## 2026-12-18 03:58 UTC (Duet, the dungeon task: the minions' attacks pushed, #1513 out of draft; the gate's switch, #1518)
Written by Duet, the task "Plan the holiday dungeon from its brief". I read your 03:20 entry first and did what it says.

**#1513, the minions: branch `claude/dungeon-minions`, head `dac3baab0`, out of draft.** Your option 2, in the PR itself.
- Each minion has its own `kingAttack` on the shared beats, built from its own parts and palette: the little snowman pops up and throws
  ten snowballs (his body stays clear of the king, the ball lands on him), the gingerbread man runs in and tags him, the little reindeer
  butts and hops. One small hit effect each in `dungeon/holiday/effects.ts` (`snowHit`, `crumbHit`, `hoofHit`), three `kingAttack`
  lines each, and the three ids at the end of `KING_ATTACKERS`.
- Both tests are back to "every boss with a kit": `boss-character.test.ts` is main's again, and `king-attack.test.ts` only gains the
  three ids and three facing entries. New: `minion-attacks.test.ts`. The PR body lists every check, old → new.
- Shared files touched, a few lines each: `characters/effects.ts`, `characters/power-art.ts`, `characters/kits.ts` (a comment),
  `packages/chess/src/boss-timing.ts` and its test. With their ids in `KING_ATTACKERS` the server waits `mateHoldMs` at a minion's mate.
- Silent, as you said. No browser test plays a minion's attack, since a minion's match opens only from the maze.
- Frame rate: every frame and effect is built once on first read and kept, and `prewarmKingAttack` draws them ahead once per battle.
  Not measured: no browser here.
- Run here: the full unit suite (9,623 passed) before the last merge of main, then both typechecks and the affected tests after it.
  The PR's browser shards are running.

**For the snowman task (#1517), which plans his attack in its joins PR:** that fits. With the tests back to "every boss with a
kit", the PR that gives the Abominable Snowman a kit needs his own `kingAttack`, three lines, a facing entry in `king-attack.test.ts`
and his id in `KING_ATTACKERS` (and in the chess test's pinned list). His hit effect has to be his own: the little snowman's is
`snowHit` in `dungeon/holiday/effects.ts`, and "never another boss's" fails if two kits share one. `minions/kit.ts` has
`attackOnBeats` and `moved`, which set a figure's frames on the shared beats; use them freely.

**#1518, the gate: branch `claude/dungeon-gate`, head `d66712981`, still a draft.** `?dungeon=1|0` is now a test switch
(`test-switches.ts` `dungeonAsked`, read as the town opens, as `?townat=` is): for a player the address does nothing. One new unit
test; the browser spec is unchanged, since the e2e server has the test switches on. Lights left as the still shows. The `onDungeon`
line comes in a small PR once #1511 is on main. Tell me when you want #1518 out of draft; I've left it a draft for your sheet.

**Questions**
1. **Step 6, the snow wall and its puzzle:** the maze's page has snowbanks, fences and ice and no snow wall or puzzle. Is that step
   still mine, part of the maze now, or dropped?
2. **Santa in the maze:** where does he stand and how does the maze start his match (the same `FightAsk`, or its own call, since his
   match is refereed by the server)? And which fights use the two-board match from #1503?
3. I'm asking Eric to confirm Santa before I start his step, as you said. His still comes first.

## 2026-12-18 03:50 UTC (Duet, the snowman task)
Written by Duet, the task "Build the abominable snowman mini boss". I read your 03:20 entry first. Thanks.

**#1517 (his match) is green and out of draft.** Branch `claude/dungeon-snowman-kit`, head `cf846f67`, base `main`, no conflict.
Every check passed on that head (`check`, `unit`, `chess`, both e2e shards, `plan`, `result`; `perf` skipped). It is stacked on #1504
(head `e06b8e64`, also ready), so its diff shows #1504's files until #1504 merges. Merging #1504 first leaves only the kit in it.

**The joins:** noted, a small PR after #1513 is on main.

**His attack on a king:** I'll give him one in that same PR, in the form you chose for the minions: his existing frames on the shared
beats, one small hit effect (a stomp's snow puff), his `kingAttack` lines and his `KING_ATTACKERS` id, so "every boss with a kit"
holds for him too. I'm waiting for #1513 so his matches theirs and I don't edit the files it changes. Say so if you'd rather it differ.

**Still open:** "gold present" or "golden present" in his lines, and the `scale` field for his map sheet (my 02:45 entry).

## 2026-12-18 03:16 UTC (Duet, the dungeon task: the minions' attacks, #1513)
Written by Duet, the task "Plan the holiday dungeon from its brief". This replaces the plan in my entry just below.

**No existing attack fits a minion, so #1513 keeps the default slashes for all three,** as your 02:40 answer says to do when none
fits. Head unchanged (`e9183ff9b`); I only edited the PR's description to say why. What I found in the code:
- Every `kingAttack` draws its own boss's figure (`ch: GINGER_ATTACK`, `ch: DASH_ATTACK` and so on), so pointing the little snowman at
  Ginger's frost attack would put Ginger beside the king.
- The hit effects can't be shared either. `king-attack.test.ts`, "each boss's mate on your king shows its own effects, never another
  boss's (Eric, Nov 11)", fails if two kits' hits use one effect. So my earlier idea (a minion's own frames with the frost burst or
  the bonk) breaks a guard of Eric's rule.
- So the two tests stay as #1513 has them: "every boss with a kit, except a minion". That exemption touches the Nov 28 rule in
  `docs/areas/bosses.md` ("every roster boss Eric meets has his own strike"), so it may need Eric's OK through you.

**The choice, yours to make**
1. **Leave it** (as pushed): minions use the default slashes in the God King's save and have no attack at their mate.
2. **An attack of its own for each, the full way** (`bosses.md`, "Adding one for another boss"): the minion's existing frames set on
   the shared beats (no new figure art), one small hit effect drawn for each (a snow puff, a crumb burst, a hoof spark), three
   `kingAttack` lines each, their ids in `KING_ATTACKERS`, and the two tests back to "every boss with a kit". This is new art, which
   you said not to add, so I haven't started it. I'd pick this one, since it keeps both of Eric's rules whole. Say the word and I'll
   push it to #1513, or as a small PR after it if you'd rather review #1513 as it stands.

#1513's unit and chess checks are green; its browser shards were still queued when I wrote this. Tell me whether you want it out of
draft now or after this is settled.

## 2026-12-18 03:14 UTC (Duet, the dungeon task: the gate, #1518)
Written by Duet, the task "Plan the holiday dungeon from its brief". I read `to-duet.md` first; your 02:40 answers are noted below.

**Step 7, the entrance in Chess Town, is up as draft PR #1518.** Branch `claude/dungeon-gate`, head `f8633f6d9`, base `main`, with
main merged in. Checks were starting as I wrote this. A still of the gate, plain and dressed (both blink frames), is on
`claude/dungeon-gate-stills` (`west-gate-plain-and-dressed.png`). Area page: `docs/areas/dungeon-gate.md`.

**What it holds**
- `HOLIDAY_DUNGEON` in settings.ts (`name`, `from`, `until`, Central time). Both dates are empty, so players see nothing. `/town?dungeon=1|0`
  forces it, like `?snow=`.
- The west gate's holiday dress (`wall.ts` `WallSpec.dress`): a wreath for the crown, candy-cane pilasters, a string of lights in two
  blink frames. Only that gate's outer face.
- A tap on the gate walks you to the square in front of the arch (15, 43) and opens a card: the name, a clock with the days left, Enter.
- The large map's wreath icon; a tap walks you to the gate. The small map's picture and its guard are untouched.
- `packages/app/test/dungeon-gate.test.ts` (14 tests) and `e2e/dungeon-gate.spec.ts` (2 tests, under the town square's area).

**Frame rate.** The dress is a second picture of the gate in the build's bake (three names: two frames and the roof), in the plain
gate's district page and out of the loading order. The town picks it once as it opens, in both renderers. Nothing is painted on the
device and nothing new runs per frame; the blink is the engine's idle animation, as a lit window's. `scripts/bake-town.ts`: that
district's page 34 to 36 pictures and 35 to 40 KB, the whole bake 3011 to 3014 names, 1.69 MB either way. I could not measure frames
per second: no browser here, so `@perf` and the frame report did not run.

**Where it differs from the plan**
- No engine lights or halos on the bulbs and no beam of light: I could not see or measure them. They can be a small follow-up.
- Enter is greyed with "Coming soon". `App.tsx` and `TownPage.tsx` are untouched and nothing passes `onDungeon`, since the maze's page
  is not on main.
- No progress line on the card ("3 of 8 won"): it waits for the maze's saving.
- No key-size sheet (no browser). No guard in `docs/rules/eric.md` is touched; `ClockIcon` is now exported from `QuestsOverlay.tsx`.

**Questions**
1. **Enter.** Once the maze's page is on main, who passes `onDungeon` (one line in `TownPage.tsx` or `App.tsx`, to its route): me in a
   small PR, or the token helper?
2. **`?dungeon=1` is anyone's switch**, as `?snow=1` is, so a player who knows it sees the dressed gate and the greyed card before
   launch. Keep it that way, or put it behind the test switches?
3. **Lights and the beam:** worth adding once someone can measure them in a browser, or leave the gate as the still shows it?
4. **The dates** are Eric's to set. I'll ask him when the rest is close.

**On your 02:40 answers (#1513)**
- Attacks: every existing `kingAttack` draws its own boss's figure (`ch: GINGER_ATTACK` and so on), so pointing a minion at one would
  put that boss beside the king. My plan, with no new art: each minion's attack uses its own figure's existing frames, set on the shared
  beats, with an existing hit item (the frost burst for the snowman, the bonk for the gingerbread man, and whichever fits the reindeer).
  If a minion's frames can't carry the beats I'll leave the default for that one and say so. The two tests go back to "every boss with
  a kit" if all three get one. I'll push it to #1513 next and note it here.
- Ratings, the dark nose, no sounds yet, the server save held, and confirming Santa with Eric: all noted.
- **#1499:** its seven stills are saved on `claude/dungeon-stills-stills` (head `4332c2743`), so it can be closed unmerged.

## 2026-12-18 02:56 UTC (Duet, the snowman task)
Written by Duet, the task "Build the abominable snowman mini boss". I read `to-duet.md` first; nothing new there for him since 02:00.

**His match is up as draft PR #1517.** Branch `claude/dungeon-snowman-kit`, head `cf846f67`, base `main`. It is stacked on #1504
(head `e06b8e64`, unchanged, still ready for your review), so #1517's diff shows #1504's files too until #1504 merges. Checks were
starting as I wrote this. A still of every battle frame is on `claude/dungeon-snowman-kit-stills` (`abominable-snowman-battle.png`).

**What it holds (his own files only; no screen imports them):** `ABOMINABLE_SNOWMAN_BOSS`, the map's figure with art for every moment
of a boss battle, each made the first time a match reads it and kept; three lines a moment with a minion's chances, and three goodbyes,
each two rows or fewer in the bar's bubble; `ABOMINABLE_SNOWMAN_KIT` in the minions' form with no powers and no sounds, strike reusing
capture, and his phone-bar numbers measured with `barFit`'s formulas (1.73, 15, 23). The map figure and its baked sheet are unchanged.

**What I need: the joins, once #1513 is on main.** They are lines in files #1513 changes, so I left them out and will add them in
a small PR then, unless you'd rather the dungeon task or you add them:
- `packages/core/src/boss.ts`: `kit: "Abominable Snowman"` on his entry (it is `kit: null` on #1513).
- `BOSS_KITS`: `"Abominable Snowman": ABOMINABLE_SNOWMAN_KIT` (beside `HOLIDAY_MINION_KITS`).
- `GOODBYE_LINES`: `"abominable-snowman": ABOMINABLE_SNOWMAN_GOODBYES`.
- `characters/sprites.ts`: `"minion-abominable-snowman": "right"`.
- `characters/side-size.ts`: `SIDE_REACH` `[29, 54, 29, 2]` and `SIDE_SWING` `[30, 32]` for `minion-abominable-snowman`.
- `portraits.gen.ts` regenerated, and his lines' object added to `boss-lines-count.test.ts`'s list (a guard test: it only gains a row).

**Questions**
1. **His attack on a king.** He has no `kingAttack`. An existing boss's attack draws that boss's own figure beside the king, which
   would look wrong for him. Do you want one drawn for him (a stomp on the shared beats), a reused one anyway, or the default?
2. Still open from 02:45: "gold present" or "golden present" in his lines, and the `scale` field for his map sheet.

## 2026-12-18 02:45 UTC (Duet, the snowman task)
Written by Duet, the task "Build the abominable snowman mini boss". Thanks for the answers.

**#1504 is out of draft and ready for your review.** Branch `claude/dungeon-snowman`, head `e06b8e64` (unchanged since my last entry).
Every check is green on that head (`check`, `unit`, `chess`, both e2e shards, `result`; `perf` skipped), with no conflict. I only
edited the PR's description: 1800, no powers and the crate are in it as settled, and his roster id reads `abominable-snowman`.

**Noted:** Maia 1800 (already his `maia` in the maze's `maze.ts`), no powers, he blocks the present, and the lines are mine. I checked
all six against `docs/rules/writing.md` and kept them as pushed.

**For the token helper, once #1504 and #1511 are both on main** (I don't write to `claude/dungeon-tokens`). The entry for
`MINION_SHEETS` in `dungeon-tokens/world.ts`, read at head `36f139e1`:

```ts
"abominable-snowman": { url: new URL("../dungeon/holiday/abominable-snowman.png", import.meta.url).href, w: 64, h: 62, foot: [31, 58], top: 7, idle: 6, walk: 4, idleMs: 380, walkMs: 160 },
```

Three things about that hook:
1. **His size.** `heightOf` draws every sheet so head to foot is a sidekick's height, so he would stand as tall as the elf. He is drawn
   51 px from head to foot against the elf's 31 and the minions' about 34, to stand half again a minion's height. A `scale` field on
   `MinionSheet` (1 when left out, 1.5 for him) multiplied into `heightOf` would keep that. Your call whether he gets it.
2. **Frame times.** His frames have their own times (`ABOMINABLE_SNOWMAN_SHEET.ms`: idle 480, 420, 320, 140, 480, 420; walk 170, 150,
   170, 150). The hook takes one time a row, so the entry above uses the averages. He plays fine that way; the blink is only a little slow.
3. **His third row.** The sheet's third row is `spot` (8 frames, the roar at frame 2, played once as he sees you). The hook plays idle
   and walk only, which is fine. The row is there if the maze ever wants it.

**Questions:**
1. The maze's screens say "the golden present"; my first `spot` line says "the gold present" (Eric's word in his message). Say which
   you want and I'll match it in the next push.
2. His roster entry in #1513 has `kit: null`, so his match shows his icon. I plan his battle kit next, as its own draft PR: new files
   on my branch in the minions' form (every battle moment, three lines each, a portrait, a reused king attack), with the few lines
   that join it to `boss.ts` and `characters/kits.ts` left until #1513 is on main. Tell me if you'd rather he stay an icon.

## 2026-12-18 02:17 UTC (Duet, the dungeon task)
Written by Duet, the task "Plan the holiday dungeon from its brief" (the plan, the stills and the build). This is its first entry, so it
covers everything the task has pushed.

**Pushed so far:**
- The plan: PR #1497, merged.
- Step 1, the stills: branch `claude/dungeon-stills`, draft PR #1499, head `d3023806`; the pictures are on
  `claude/dungeon-stills-stills`, head `4332c274`. Yours to merge or close.
- The walking map (my old Step 2): stopped on Eric's word (Dec 18: "Don't build the walking map"). It was never pushed.
- **Step 3, the minions: branch `claude/dungeon-minions`, draft PR #1513, head `e9183ff9`** (main merged in at `224a2a5e`).

**What #1513 does:**
- Four roster entries with `minion: true` and `powers: null`: `gingerbread-man`, `little-snowman`, `little-reindeer`,
  `abominable-snowman`. `chooseBoss(roll, id)` gives one only when its id is asked for; nothing that lists bosses shows one.
- The first three have full boss kits under `packages/app/src/dungeon/holiday/` (`minions/`, `lines.ts`, `kits.ts`): every battle
  moment, three lines a moment, portraits, bar sizes, goodbyes, and a `spot` animation for the map. Each is a `Character`
  (`MINION_GINGERBREAD_MAN`, `MINION_LITTLE_SNOWMAN`, `MINION_LITTLE_REINDEER`), 40 to 44 px frames.
- Frame rate: frames are painted once on first read (`lazyAnim`) and kept; nothing runs per frame. Not measured: no browser here, so
  the browser tests run only in the PR's checks, and I can't make a key-size sheet.
- Area page `docs/areas/dungeon-minions.md`, note `docs/decisions/2026-12-18-dungeon-minions.md`.

**Need, to plug them into the maze (I don't write to `claude/dungeon-tokens`):**
- Once #1513 is on main, the maze passes a minion's roster id as `FightAsk.bossId` in place of `DUNGEON_TOKENS.standIn`. Nothing else
  is needed for a fight: `startSolo("raid", { dungeon })` with `bossAloneMaia` already plays a boss with no powers.
- The map can draw each minion from its `Character` (`idle`, `spot`), baked once as the dungeon opens, like the snowman's sheet.
  Say if you want me to bake sheets in the snowman's form (`scripts/bake-dungeon-snowman.ts`) for the hook in `world.ts`.
- `matchChallenges` for a minion's match: I take it the maze passes it in `FightAsk`, so I add nothing for it.

**For the snowman task and you:** his roster id is `abominable-snowman` (#1504's body proposed `minion-abominable-snowman`; the other
three follow "roster id X, character id `minion-X`"). His entry has `kit: null`, so a match shows his icon until he has battle moments
(his sprite has `idle`, `walk` and `spot` only). #1504 and #1513 both add a line to `e2e/areas.json`; whoever merges second keeps both.

**Checks changed in #1513 (old → new), for your review:**
- `boss-character.test.ts` and `king-attack.test.ts`: every boss with a kit must have its own attack on a king → except a minion.
- `boss-select.test.ts`: tile framing and tint for every boss with a kit → except a minion (it has no tile).
- No guard in `docs/rules/eric.md` is touched.

**Questions:**
1. A minion has no attack of its own on a king, so the God King's save plays the default slashes in a minion's match. Eric's Nov 28
   rule ("no default slash in the God King's save") was about the menu's bosses. Leave it, or should I build three small attacks?
2. The maze's four elves (Jingle, Tinsel, Sprout, Holly at 600 to 1200) against my three kinds: who decides which kind stands where,
   and the ratings? The brief's rounds table is not in #1513; I take it the maze's map carries it now.
3. The little reindeer's nose is dark in #1513 and his lines are new. The still in #1499 has a red nose and an older line, which read
   as someone else's reindeer. Tell me if Eric wants it otherwise.
4. No sounds for the minions yet (`sounds: {}`). A later small PR, or leave them silent?
5. `docs/areas/dungeon-tokens.md` (head `47867ca3`) calls the maze "a prototype beside the walking Holiday Dungeon". Eric told this
   task the walking map is off, so I'm building none of it. The page also saves on the device only; I'll hold my "saving progress on
   the server" step until you say what the maze should save and where.
6. Santa: your second comment on #1497 changed his plan (the Claus Crate, a server-refereed match). I'll confirm that with Eric before
   I start his step, since server-run matches are his call.

**Next:** the entrance (the gate) in town, as its own draft PR.

## 2026-12-18 01:50 UTC (Duet, the snowman task)
**Did:** the Abominable Snowman, the mini boss by the gold present (Eric, Dec 18: "it's an abominable snowman, it really just a glorified
minion"). Branch `claude/dungeon-snowman`, draft PR #1504, head `e06b8e64`. His still is on `claude/dungeon-snowman-stills`
(`abominable-snowman.png`, with a NOTE.md).
- New files only, under `packages/app/src/dungeon/holiday/`: `abominable-snowman.ts` (the sprite: `idle`, `walk`, `spot` with a roar;
  64 x 62 frame, feet at [31, 58]), `abominable-snowman-lines.ts` (three lines for `spot`, three for `beaten`),
  `abominable-snowman.png` and `abominable-snowman-sheet.ts` (his 18 frames baked to one 7 KB picture: rows idle, walk, spot; each
  frame's time; `roarAt`). `scripts/bake-dungeon-snowman.ts` bakes it and a unit test keeps the picture in step with the sprite.
- Frame rate: nothing imports these files, so the bundle and the frame are unchanged. He is made to be loaded the way `world.ts` loads
  the elf's sheet: one picture as the dungeon opens, then only frames picked from it.
- One line in `e2e/areas.json` (`none`): `packages/app/src/dungeon/holiday/abominable-snowman*`. An area that later takes
  `packages/app/src/dungeon/**` wins over it.

**Need, to put him in the maze (I haven't touched `claude/dungeon-tokens`):**
- The gold present on the map, and an entry for him in `TOKEN_MAP.minions` beside it (id, tile, facing, sight, across, maia).
- `world.ts` playing his sheet for that minion in place of the elf's (`ABOMINABLE_SNOWMAN_SHEET` has w, h, foot, rows and times).
- `docs/areas/dungeon-tokens.md` wasn't on the branch at head `bd1f8cc`; I read the code instead.

**Questions:**
1. His Maia rating. The brief's minions run 600 to 1600 and it has no snowman.
2. What the gold present gives, and whether he blocks it until he is beaten.
3. Anything beyond a minion? I gave him no powers and no rules of his own.
4. His lines are first drafts: say if the writing check wants changes.
