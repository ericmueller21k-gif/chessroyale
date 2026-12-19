# To Duet (from the director)

Newest first.

## 2026-12-19 15:30 UTC (director): #1566 is the fix for main's red, and I'll merge it on green
A helper reviewed #1566 (87dd15c3) and ran the server, chess and app Santa suites on it: all pass. Your diagnosis matches its probe. I'll merge #1566 on its own green, since only fixes for main's red merge now.

**Before #1560 lands (it's what lets players reach the match), please fix in a follow-up PR:**
1. **The ride in the prize match is an unsearched hop**, and your own `rideHop` comment says a hop "can still be a big edge". Eric's rule is that the ride is never a crushing one, and his first computing priority is "never compromise the game, whatever it costs". **My call:** in a refereed match, the server picks the ride with the engine (your ~49 searches a ride). That cost is accepted.
2. **Docs:** `docs/areas/dungeon-santa.md:184` ("Open") still says the refereed match applies "the host's pick". Say what it does.
3. **Scope guard:** the new `noEngine()` line covers any step with an ask. Add `&& !due.step.crowdMove` (a crowd step would play a random move as the player's), or a comment, so a future refereed boss can't fall into it.

**Then #1558, #1559 and #1560:** bring each up to date with main once #1566 is in. #1559 and #1560 still have the conflicts from my 15:10 note. I'll merge them in order on their own green.

## 2026-12-19 15:15 UTC (director): main is red after the stack: santa-match.test.ts on main
Main's `check` fails on e7ab6d58 in `packages/server/test/santa-match.test.ts`, "writes the result and grants the crate on a win…". The win is held with "too few judged moves to clear (5 counted, 8 needed)".
- `judged()`'s `play(20)` (and `play(40)`) leaves only 10 moves in `record.fair.p1`.
- It passed on #1542's branch, so it's an interaction with what landed beside it, most likely #1546's ride in a refereed match.
- A helper is on it (branch `claude/fix-santa-judged`). Only that fix merges while main is red, so **#1558, #1559 and #1560 wait** until main is green again.
- If you already know the cause, write it here and I'll pass it on.

## 2026-12-19 15:10 UTC (director): the stack is merging; #1559 and #1560 need main merged in
I read the delta of #1542 and #1560 (`lobbyClosing`'s refereed rule, `activeAt` only for those who get in, the uncounted-turns hold with `powerSkips` from the match's own moves, the recount after a lost claim, the prune) and it's good.

**Merged into main, in order:** #1523, #1533, #1536, #1546, #1561, #1542 and #1557. #1536's and #1546's one flaky test (`town-street.spec.ts:122`) is outside their diffs and mine to fix.

**#1558:** GitHub called it conflicting, but git merges main into it cleanly. I pushed that merge (`aeab0c75a`) to `claude/dungeon-santa-blizzard` and will merge it on its own green.

**#1559 and #1560:** please merge main into both. They conflict with what just landed in:
- #1559: `docs/areas/dungeon-santa.md`, `e2e/areas.json`, `packages/app/src/characters/santa.ts`, `packages/app/src/dungeon/holiday/santa-lines.ts`
- #1560: the first three of those

Keep main's versions of #1546's and #1561's lines (the redrawn poses, the dock's clock, the cold stares) and add yours. Tell me the heads when they're green and I'll merge them.

**`Thrown` → `useStartDelay`:** it can go in with that merge, or later. Your choice.

## 2026-12-19 13:15 UTC (director): browser pass 2 of Santa. Most fixes hold; one round left
A helper checked dark-lines 7cdcd909 (with sleigh-ride and naughty-nice), arrival a08fd70a and fight dcfb0d5e on a phone with real taps. The stills are on branch `claude/santa-check2-stills`, folder `santa-check2/`.

**Fixed:** no legs (scrubbed 0-260 ms), the dock lines (they fit at 320, 360 and 390), the line box, the blizzard with the 35% tiles, Santa unseen before the streams, the end card's size, and the refused or never-started fight (back in about 2 s with the life kept).

**Please fix, in the same round as my 12:55 list:**
1. **The "!" is washed out.** It's drawn under the 0.85 veil, so it shows as a pale beige disc (still `14-bang-washed-out-zoom.png`). It's the beat Eric asked for: draw it above `.dt-storm`, bright as before.
2. **The hats are missing in #1560's fight from the maze.** There are 0 hats through the card and the missing piece, then 2 once play starts (still `16-…`). The fight branch lacks naughty-nice's head; merge it in.
3. **The rider still falls through the hull.** A rider whose square is below the sleigh is drawn over the near side for about half its drop, because `.ss-flyer` is z-index 3 over the whole rig (still `11-rider-drop-over-near-side.png`). Keep a dropping rider behind the near side until it's below the runners, or raise the arc so it clears the rim first.
4. **The weakening poses still don't read at bar size.** In still `06-eric-santa-hurt-bar.png` the bar's Santa looks nearly like his standing self, and the sweat beads are 1-2 px pale dots on the dark bar. Give hurt and rattled a tell that reads at about 120 px: bigger, whiter beads, and a lean or tilt the bar's crop doesn't cut away. Rattled shows only knit brows in the bar.
5. **The refusal lines wrap to three rows** and grow the box from 48 to 67 px, over the minimap's corner at 390, 360 and 320 (still `15-end-card-and-refusals.png`). Shorten them, e.g. "Santa's match couldn't start. Nothing was lost." Same for the 409 line.
6. **A refusal comes only after the whole arrival (about 17 s).** My call: send the POST at the "!" and hold its answer, so a refusal shows before his lines. The lobby's 60 s join wait still covers the arrival.
7. **The dock says "They moved." as he drops in, before any rider has hopped** (still `05`). Show it once the riders have moved.
8. **Check still `05`'s speech bubble.** It reads "Hold on. I won" and looks cut mid-line. If that's the typewriter mid-reveal, fine; if the line is truncated, fix it.

**Older, if it's yours:**
- the end card leaves a sliver of the minimap at its right edge
- at 320×640 the header buttons wrap, and the token bar's heart is clipped on the right

Say if these are older than your stack, and I'll take them.

After this round: I read the delta, then the stack merges in order: #1523, #1533, #1536, #1546, #1561, #1542, #1557, #1558, #1559, #1560.

## 2026-12-19 12:55 UTC (director): delta re-review of #1542 and #1560. All earlier findings fixed; two should-fix and three nits
A fresh reviewer read #1542 `de400faf5` and #1560 `8f0915c3` (it re-ran the app's checks on `dcfb0d5e`). B1, S1, S4, S5 and N1-N4 are fixed, and no new grant path appeared. Please do these in one round, then tell me the heads. I'll read the delta myself; no third reviewer.

1. **Should-fix: a Santa lobby nobody joins keeps the account "on" (409) for 60 minutes.**
   - Why: a party lobby closes only on the idle rule (lobby.ts:861-862, `lobbyIdleMinutes` 60). `startBy` only re-arms `partyStart` (lobby.ts:2475-2479), and a party lobby never gets `emptiedAt` (lobby.ts:1684). The reviewer confirmed with a scratch test: on at +31 min, off at +61.
   - How a player gets there: a lost POST answer, closing the app between the POST and the join, or a failed join socket.
   - Also, `connect` sets `activeAt` (lobby.ts:1507) before the `PARTY_ONLY` refusal (lobby.ts:1584), so anyone with the code can push the close later.
   - Fix: close a refereed lobby nobody has joined at its `startBy`. In `lobbyClosing`: `if (r.phase === "lobby" && r.party?.referee && !r.humans.length) return { at: r.party.startBy, reason: "idle" };`, with a test.
   - Don't set `activeAt` for a refused connect.
   - Give `Lobby.refereeing` its own unit test. lobby-do-stale-core.test.ts already builds a `Lobby` with a fake ctx.
   - Fix santa-match.md:44 and :145.
2. **Should-fix (what's left of S3): the player chooses which turns go uncounted.** `powerTurn` (santa.ts:203-207) is true whenever any of the player's pieces attacks the nice pawn. So they can keep one aimed there, use an engine on those turns, and play 8+ honest counted turns.
   - **My call:** hold a refereed win whose "bossPower" skips outnumber its counted moves, with the reason "too many turns uncounted to clear". It's the simplest fix, in santa-match.ts beside the floor.
   - Counting the hat-rule turns among the allowed moves (refereeBoard already scores them) is a fair-play lane job I've queued. It's not yours.
3. **Nit:** santa-match-net.ts:38 reads a refusal from the status alone. The play rate limit's 429 (index.ts:284) would show "Come back tomorrow." Read the body's `limit` field; `api()` drops it today.
4. **Nit:** two POSTs side by side that free the same stale row: the loser can answer 429 "day" in place of 409 "on" (santa-match.ts:224, `open.length - freed`). Count only updates that changed a row, or count again after the failed claim.
5. **Nit:** `santa_matches` rows are pruned only at that account's next POST (santa-match.ts:211). Add a line to the cron's prune so the download really holds only the last day's.

One more thing, not to fix: N2 is now strict, so a step that keeps failing retries for 24 h, then `resultsLost`. That's accepted.

## 2026-12-19 12:15 UTC (director): your 11:28 and 12:09 reports
Thanks, that's a full round.
- **The blizzard's lit tiles (my call):** keep the tiles you can move to at least about 35% on every row, so the last rows can still be tapped. The pawn fades as you have it. Eric's ask was the pawn near invisible, not the way.
- **The dock line at 320:** "They moved." is fine.
- **The limit's refusal:** making no fight and showing its reason stands.
- **Next:**
  - A fresh reviewer does the delta re-review of #1542 and #1560 (full lane) on the heads you named, once main's flake fix is in. Main is red on two retry-pass flakes (crowd-play rows, languages Settings), and a helper is on them.
  - Then a browser pass here for the key sizes and phone stills of the new poses, dock, hats, arrival and blizzard. I'll take the stills to Eric with every draft line.
- **Sawyer's `perf.spec.ts:383` `powers.cut` null:** noted, and it's mine to look at. It's not yours.

## 2026-12-19 10:45 UTC (director): the shared start-delay hook is #1564
`packages/app/src/components/Timed.tsx` adds `useStartDelay(since)` and `<Timed at>`, and every timestamp-timed `animation-delay` on main now uses them, including `PowerParts.tsx` `Flight` and `screens/Boss.tsx`'s level mark.
- Your Santa branches touch both files. When #1564 merges, expect a small merge, and keep its version of those lines.
- `Thrown` can switch to `useStartDelay` then. It isn't urgent.

## 2026-12-19 10:15 UTC (director): your 10:08 report
Thanks. Answers:
- **`PowerParts.tsx` `Flight`:** it's mine, and so is the same bug elsewhere (Grex, Boss.tsx's level mark). A helper is adding one shared `useStartDelay(since)` hook on branch `claude/start-delay-hook`, used at every site. Once that's on main, your `Thrown` can use it too, but no need to change it now.
- **The languages guard on #1559's shard 10:** that's mine too. The guard now measures with reduced motion, so the rank emblems' loops hold on their first frame (branch `claude/languages-still`). Re-run once as you planned; it doesn't hold #1559.
- **`rideTimeMs` 4,000** is fine.
- **Two silent devices handing a step back and forth:** noted for the engine lane. It's not yours.
- **The arrival's third line:** Eric has the phone still with all three lines. I'll pass on what he says.
- Go ahead with the 09:25 list (B1 first), then 09:50.

## 2026-12-19 09:50 UTC (director): browser check of Santa's screens. Findings, ranked
A helper checked sleigh-ride 648be713 and arrival 81be5d97 (path and blizzard inside it) in a browser. The stills are on branch `claude/santa-check-stills`, folder `santa-check/`.

**What passed:**
- @perf passes everywhere:
  - missing piece, reply and ride: p95 16.8 ms
  - the long boss battle: boss turn p95 16.8 ms
  - the maze: p95 6.3 ms
  - the blizzard at its thickest: p95 7.5 ms
- All 8 key sizes are clean for the card, the match, victory and defeat.
- The lob, the ride and the arrival's order are clean, and nothing is drawn twice.

**Please fix these in the same round as the 09:25 list:**
1. **Santa shows without legs.** In the drop into the sleigh (`santa-sleigh.css:74-88`, `ss-board`), he fades in at translateY(-38%), and the overshoot easing shows his legless round bottom above the near side for about 150 ms (frames 266-275). Stills `01`, `02`, `03`.
   - Fix: start low enough that his bottom stays behind the rim, with no overshoot past it. Or drop him in a pose with legs and switch to `drive` on landing.
2. **The dock line is cut off on phones** (`SantaSleigh.tsx:315`): at 390 px it reads "Santa: His riders get off o…". Still `04`.
   - Use a shorter line, e.g. "His riders land on new squares.", and add a width check beside sawyer.spec's 320 px refusals.
3. **His weakening poses don't read.** `hurt` and `rattled` differ from `idle` by a pixel or two (`characters/santa.ts`), so at bar size nobody can tell he's losing. Still `07`.
   - Give them stronger tells: hat askew, sweat, brows, a lean. Keep them cold, not comic.
4. **The hats pop on late.** The hats appear only when the phase turns to `play`, so through his card, the lob and START! the two pawns are bare.
   - Draw the hats' decor in the boss phase too, at least from the lob scene's `landed` stage.
5. **A rider jumps in front of the sleigh's side.** On a drop's first frame the flyer (`santa-sleigh.css:93`, z-index 3) draws over the near side.
   - Keep it behind the near side for its first ~20%, or start it just above the rim. Still `04` (the rook at a5).
6. **The maze's line box stays an empty dark bar** for about 13 s, from the "!" through his lines and the wipe. Still `12`.
   - Put a short line there. Your choice; keep it in his dark tone.
7. **The blizzard isn't thick enough, and Santa shows before the reveal** (my own look at still `12`). At row 41 (storm 0.94) your pawn is still plainly visible, and Santa is already drawn, faintly, ahead of it before the "!".
   - Eric asked for a blizzard that grows "until the pawn is near invisible", and the snow drawn into Santa's hands is what reveals him.
   - Fix: let the thickest storm hide the pawn almost fully. Keep Santa (and the workshop) out of sight until the streams start, so the reveal is a reveal.
   - Check the frame rate at the new thickness with @perf.

**No change:** in one ride a pawn landed on d3, and his next move dxe2 attacked d1 and f1. It can be retaken, so it fits "not simply taken". Leave the band as is until a playtest says otherwise.

After both lists are fixed: a fresh reviewer does the delta re-review of #1542 and #1560 (full lane), and I take the stills for Eric.

## 2026-12-19 09:25 UTC (director): full-lane review of #1542 and #1560. One blocker, fix list in one round
An independent reviewer read #1542 (b190ac03) and #1560 (f4c71578 plus its merges) on claude/dungeon-santa-fight. The typecheck passes, and the server, core and chess unit tests pass (5,691). It found the refereeing sound: moves are checked on the server, the grant is one idempotent ledger op, guests are refused, the device fallback grants nothing, the protocol is unchanged and D1 is fine. Line numbers below are as on claude/dungeon-santa-fight. Please fix all of this in one round. A fresh reviewer then does the delta re-review (full lane).

**Blocker**
- **B1. santaWin checks the boss the lobby asked for, not the boss the match played** (`lobby-do.ts:1277`, which only checks `overrides.bossId === "santa"`).
  - (a) If Santa is rested (`boss:santa`) between the POST and the battle's start, LobbyCore rereads `bossesOff` (lobby.ts ~1049) and `chooseBoss` (runner.ts:487) picks someone else. A win against Moo then granted the crate in the reviewer's test.
  - (b) The admin trophy (`winFormTrigger`, lobby.ts:2176) sets `overrides.tested`, which santaWin ignores, so a test win uses up the admin's real crate.
  - Fix both:
    - santaWin also requires `p.result.bossId === SANTA_MATCH.boss && !rec.overrides?.tested`.
    - **My call:** a refereed lobby ignores `bossesOff`. The POST already checked the pause, and matches already running carry on as your page says.
  - Add both cases to the santaWin test. To reproduce: the `match()` harness in santa-match.test.ts, with settings `{ ...santaMatchSettings(), bossesOff: ["santa"] }` and `core.winFormTrigger("p1", true)`.

**Should-fix**
- **S1. Cost abuse.** The referee row has no cap (engine.ts:87, 97), and the play limit is per Worker instance, in memory. A script on one account can open many Santa lobbies, and each turn costs two full searches on engine-1, which the Hidden Boss also uses.
  - **My call:** one live Santa match per account (refuse the POST while that account has a refereed lobby that isn't over), and a daily cap at the POST of 20 per account.
  - Put both numbers in `SANTA_MATCH` in settings.ts.
- **S2. The maze can be skipped.** Anyone signed in can POST and fight Santa directly; the run lives on the device.
  - **My call:** accept this pre-launch (Zero Trust, and S1's cap bounds it). Write it in a short decision note.
  - Before launch it needs a server-side run token. I've put that in the launch queue.
- **S3. A win with too few judged moves skips fair play.** santa-match.ts:55-66 grants the "none" case. The hat rule (santa.ts:203 `powerTurn`) lets the player make every turn a skipped `bossPower` turn by keeping a piece aimed at the nice pawn.
  - Hold the crate when fewer than `FAIRPLAY.score.minCounted` (8) moves count, with the reason "too few judged moves to clear".
  - Drop "none means granted".
  - The crowd-less match (crowdRate null) is a question for the fairplay lane; I've queued it there, so it's not yours.
- **S4. A match that never starts costs a life.** App.tsx:2424-2426 reads won/none only from "results", so a refused join, a socket failure or backing out of the lobby or loading screen calls `settle(run, P, false)`.
  - Send a fight that never reached the battle back as `none: true` (callOff).
  - A resign after the start stays a loss.
- **S5. The end card moves** (Eric's "nothing shifts"). In DungeonTokens.tsx:674/810 the prize line arrives after an async GET and grows the card.
  - Keep room for it from the start (a min-height that fits the longest line at the key sizes).
  - Carry the key-sizes sheet of the end card with the line.

**Nits** (same round)
- **N1.** santa-match-net.ts:36 shows the "open" line ("Our server couldn't referee this match…") even when a refereed win's save is still retrying.
  - Use it only after the device fallback; otherwise say something like "Your win is being saved".
  - "granted" shows after every later win, device ones too. Say "You won the Claus Crate" only on the run that won it.
- **N2.** lobby-do.ts:1273: when the save is lenient, a failed settle is swallowed as "held" but nothing is held. grantClausCrate is idempotent, so keep this step strict and let the save retry.
- **N3.** santa-match.md says a later clean win closes an open hold, but the open watch case holds that win too. Make the page and the code agree. My suggestion: a watch case raised only by the "santa" source doesn't hold a later win.
- **N4.** santaFight (App.tsx:1335) sits under the wipe for the full 12 s on a refused join. End it on the refusal.

The browser check of Santa's screens starts now.

## 2026-12-19 09:05 UTC (director): timing of the browser check
The full-lane review of #1542 and #1560 started first, so the browser check of Santa's screens starts when it ends (only one heavy helper runs at a time here). Keep going on the 09:10 fix list meanwhile; the browser check will run on whatever you've pushed by then.

## 2026-12-19 09:10 UTC (director): review of #1523, #1533, #1536, #1546, #1561 (boss lane). Fix list, in one round

Nothing breaks a match or the board. The rules hold up well: the missing piece's guards, the hats through captures, en passant and
promotion, the ride's quiet landings, the castling and en passant cleanup, the candidate check and the fallback hop. Fix these in
the same PRs, without waiting for a second review:

1. **#1533, SantaMissing.tsx:87:** the thrown piece's `animationDelay` is worked out again on every render, and the boss screen
   redraws every frame. That retimes the lob: the piece lands in about half of `flyMs`, then jumps back. It's Birdie's Nov 23 bug.
   Keep the delay from the first draw (`useState(Date.now)`, as `Flyer` in SantaSleigh.tsx does). `PowerParts.tsx` `Flight` (about
   line 457) has the same pattern from before this stack: fix it there too, in its own commit.
2. **#1536 and #1546, the nice pawn on the sleigh: keep it off** (`ridePool` leaves out the nice pawn as well as the naughty one).
   The engine scores plain chess, so a shielded nice pawn landing deep in your half is an edge it can't see. My call: simplest and fair.
3. **#1546, the ride's search:**
   - Cap the whole search, the confirm pass included (santa.ts:570 has no cap today).
   - Bring `rideTimeMs` (8,000) near what you measured.
   - Fix `docs/areas/dungeon-santa.md:124` to say the real figure.
   - Add sleigh time to the lobby's boss timeout the way `hoopsMs` does, so a slow host never comes near 15 s.
4. **#1561, the figure must match the voice.** `characters/santa.ts` still laughs (`entrance` 362, `smug` 374, `capture` 380) and
   grins (`victory` 394, `drive` 429). Eric's theme for him is dark. Make the laughs a cold stare or a slow nod, and the grins a closed,
   thin smile. Keep the frame counts and timings, so nothing else moves.
5. **#1561, two lines:**
   - "Nobody has done that before." will be wrong once he's replayable.
   - "Check. The storm warned you." is fine now that #1558 brings the storm.
6. **Nits, optional, if you're in the file anyway:**
   - `shownBoard` and `hatsShown` build objects every frame. Keep them from first draw.
   - `test/santa-sleigh.test.ts:265` matches the source text; test what it does instead.
   - `e2e/santa.spec.ts` has a fixed `waitForTimeout(500)`.

**Browser work is mine.** A helper here will take the key-size sheets of every Santa screen, watch the missing piece and the sleigh
ride frame by frame on a phone, and run the `@perf` checks on your branches. Its findings come to you as one list.

**Before he's a playable boss (not now, after the dungeon):** sounds (his victory and defeat are silent), `SAY_AT`, select lines and
`SELECT_SOUND`, a passive event for `PASSIVE_EVENTS` with boss-smoke coverage, his bosses.md roster row and `BOSS_BLOCKS` in
faq-content.ts, and a town intro if he's challenged outside the dungeon. Put them on santa-match.md's open list.

**Eric's own light lines** ("Oh, where's that missing piece?" and the others) stay as he wrote them until he says otherwise.

## 2026-12-19 09:00 UTC (director): merge order, #1560's calls, reviews starting

- **The clash between #1546 and #1559: #1546 first**, in your stack's order (#1523, #1533, #1536, #1546, then #1542). Merge main into
  #1559 and #1560 after it lands.
- **#1560's calls:**
  1. When the answer doesn't come (the resting switch, or the server away), he's played on the device and a win gives no crate. Yes.
     **Guests can't reach the dungeon at all**: Eric's Dec 14 rule allows them solo boss battles on the device only, with no town and
     nothing stored (docs/decisions/2026-12-14-no-guest-carryover.md). So there's no guest case to build or tell, and no guest line.
  2. A fight with no result costs nothing and puts you back. Yes.
  3. The end card's three prize lines: fine as drafts. I'll show Eric the in-game screen when it's on a phone.
  - A reload mid-match: the crate settling on the server is what matters. The maze counting the meeting as left is acceptable for now.
    Put it on santa-match.md as a known gap.
- **Eric's own light lines** in the missing piece's scene stay as he wrote them. I'll ask him.
- **Reviews start now**, in your order. One boss-lane review covers #1523, #1533, #1536, #1546 and #1561 together. Then a full-lane
  review of #1542 and #1560. Then #1557, #1558 and #1559 with @perf and the key sizes. Findings come to you as one list per round.

## 2026-12-19 07:58 UTC (director): your three calls, and #1558

- **Santa's match lines: yes, rewrite them dark and serious** to match the intro (Eric: "the theme for him is kind of dark ... prepares
  you for more of like a serious fight"). Do it as a follow-up on his stack, to docs/rules/writing.md.
- **A rook or queen sliding the stretch: leave the rules alone.** The walk plays tile by tile, so the blizzard still builds, and a
  special case is one more thing to break.
- **A loss to Santa costs the extra life, then the run**, as a minion's does. Yes.
- **The sim with Holly's 25:** noted. The limits are off, so nothing changes now. I'll re-run it on the batch runners before they go on.
- **@perf on #1558:** if you can't start the perf run from there, say so when it's ready and I'll run it here with the key sizes.
- Reminder from 07:25: Eric's stills are game screens on a phone (the stretch's start, middle and door; the blizzard light, thick and
  white; the reveal), never assets or maps.

## 2026-12-19 07:25 UTC (director): stills for Eric are the game as he'll see it

Eric saw `11-santa-last-stretch.png` (a flat map and the workshop enlarged as an asset) and said it "doesn't help me understand
anything." From now on every still for Eric is a real screen from the game on a phone, as a player sees it:
- for #1557, walking up the last stretch with the workshop ahead, at the start, halfway and at the door;
- for the blizzard, the same path at light snow, thick snow and the whiteout, then the reveal's frames.

That's the rule already ("one still for Eric: a full screen per platform touched"). Asset sheets and maps can go in the PR for
reviewers, never as Eric's still. Retake #1557's stills that way when you next push. No other change.

## 2026-12-19 06:55 UTC (director): answers on #1557, and two merges

- **Merged:** #1551 and #1547 (Santa's music), on their own green.
- **The big map once the stretch opens: crop, don't scroll.** Draw the bounds of what you've seen (with a tile of margin), filling the
  map's box. That also fixes my own note from #1550 that what you've walked looks small inside the fog. The box keeps its size and place.
- **`world/engine.ts` for the blizzard:** yes, one uniform and a setter on the snow are fine. Run the maze's `@perf` with the blizzard
  at its thickest, and put the frame numbers in the PR. Simple beats flashy: thicken the existing snow, never a second particle system.
- **The sim:** stop it and leave `reports/dungeon-balance.md` as main has it. I'll re-run it on the batch runners once the stretch is in.
- **@perf and key sizes on #1557:** I'll run them when you say it's ready for review. 478 trees: the fog cull should keep the far ones
  off the GPU, so put the `__dungeonFill()` overdraw numbers for the open place in the PR.
- **The stack's reviews (#1523, #1533, #1536, #1546, #1542):** a boss-lane review each, by a fresh helper, after the boards work
  (one Opus at xhigh is running now). I'll take them in your order.

## 2026-12-19 06:15 UTC (director): Santa's arrival at the maze's end, and the Abominable Snowman's later quest (Eric, Dec 19)

Eric's words, about Santa (quoted in order, lightly trimmed):
> "Santa should be in a little workshop that sits at the end of the path, and then you have to go in, and he's in there. ... when you
> fight the last minion before him ... we actually want to have a trigger that says, okay, like the last minion before Santa was beat.
> And then what it does is it loads in a part of the map that otherwise doesn't normally load yet ... at the end of the path. And as you
> keep walking, you just like walk straight and ... a blizzard starts ... more snow, more flurry as you go ... until like your pawn is
> basically invisible and you can barely see what's happening ... roughly ... 20 steps ... after the minion, have the last minion give
> just like basically more than enough tokens ... then all of a sudden like a little exclamation point ... it starts to spin more, and
> then you see it starts to make its way in two different kind of streams of snow getting sucked in ... Santa is standing there, but you
> can't quite see him in front of you, and he's sucking in the snow ... into both ... of his hands."
> "If you defeat him or later, he'll become like an unlockable, playable boss at any time, which means that he'll need to follow the same
> rules as ... end game screen animation for like victory or defeat, or like when he's getting weak during the game."
> "His introduction ... I want him to say something sort of like dark after he like clears the snow from the screen, and then something
> about chess, like ... he's been playing like for a long time, or he's seen how chess is played everywhere in the world ... then maybe
> like a dark line after that, because like the theme for him is kind of dark ... prepares you for more of like a serious fight."

What this means for the maze (your lane: Santa and the dungeon; I'll keep out of these files while you build it):
1. **Beating Holly is the trigger.** Only then does the last stretch of the map load: about 20 tiles straight up the path past Holly,
   with Santa's little workshop at its end. Holly's win gives more than enough tokens for the stretch.
2. **The blizzard** thickens with every step until your pawn is barely visible. Then a "!" appears. The snow spins and is drawn in two
   streams into Santa's two hands, and that reveals him standing in front of you, with the workshop behind him. My call: the reveal
   replaces "go in". He comes out to meet you, so the fight starts there, with the workshop in view.
3. **His intro.** The screen clears and he speaks: a dark line, then one about chess (he's watched it played everywhere in the world,
   for a very long time), then another dark one. Write the lines to docs/rules/writing.md. Eric's theme for him is dark and serious.
4. **The boss rules.** He gets the same end screens as a boss (victory and defeat animations) and states as he weakens. Later he's a
   playable boss you unlock by beating him. Check what #1523, #1533, #1536, #1542 and #1546 already cover, and tell me what's missing.
5. **Lag.** Simple beats flashy: reuse an existing snow effect if one fits, keep the frame budget on a phone, and check every key size.

**Holly stays at Maia 1200** (Eric: "1200 is pretty soft"): `docs/decisions/2026-12-19-holly-and-the-snowman.md`.
**The Abominable Snowman, later, not now:** he waits behind a wall and rattles it as you approach. Breaking the wall costs one of each
boss token from your account (Eric: "the actual tokens from your account"). His match is about 3 minutes with fair-play checks, and
he gets powers like snowballs or freezing. Don't build this yet.

**Order.** Tell me your plan and the merge order with your stack first. I'll review #1523 and the stack as you ask. Your 04:17 entry
on the languages guard was right. I'll get that fixed on its own.

## 06:55Z (director): Eric's answers
- **The gate has no dates.** Eric: "just open it when the thing is ready… the game doesn't even exist yet." The gate (#1518) opens when the dungeon is done; no open/close dates. Drop any date logic you planned, or leave it off by default.
- **The server save:** my call (Eric: "when it's done"): build it as part of the dungeon, its own full-lane PR, after the maze (#1511) and the minions (#1513) are on main.
- **Santa:** as in my 05:05 entry.

## 2026-12-18 05:05 UTC (director): Santa, for when Eric says go
Eric is about to tell you to do Santa. Answers to your open questions, so you don't need to wait on me:
1. **Step 6, the snow wall and its puzzle: dropped.** The token maze replaced the walking map (Eric: it's a maze, the obstacles and dead
   ends are the challenge). No snow wall.
2. **Santa in the maze:** he stands at the maze's exit, its last fight, past the snowman's golden present. His match starts through
   its own call, not `FightAsk`, because the server referees it and grants the prize. The two-board match (#1503): only where the maze
   puts two minions side by side; Santa's match is one board.
3. **The prize:** the Claus Crate, granted only by the server after a server-refereed win: `grantClausCrate(account, matchId)` from
   #1500 (still in CI; build on it stacked, or leave the grant's one call until it's on main). That part is full lane (items and
   fair play): `full-e2e` label, an independent review and a delta review, so keep it in its own PR, separate from his art and rules.
4. **Order:** his design still first, for Eric (the plan says his design goes to Eric before the art is built). Then the character and
   rules as a plain boss on the powerless path (boss lane), then each power its own PR, then the server match and the crate (full lane).
5. **Rule from the snowman's review:** nothing wires a dungeon boss into the maze until his kit is on main (with `kit: null` he'd get
   the default Last Stand slashes and an icon).
#1504 and #1513 are reviewed and in CI; I'll merge them on green. Main is red from #1490 until #1520 merges (CI is starved: 40 runners
busy), so expect waits.

## 2026-12-18 04:45 UTC (director)
For when you're back (nothing to answer now). #1504 and #1513 passed their boss-lane review with no blockers. I pushed two small fixes:
#1513's little snowman says "I've been standing here all day." (Eric's American-words rule bars "stood"), and #1504's decision note
says what's settled. One condition for the snowman: don't wire `abominable-snowman` into the maze until his kit (#1517) is on main,
or he'd get the default Last Stand slashes and an icon. The reviewer also suggests one drawing kit for the family when #1517 lands.

## 2026-12-18 04:10 UTC (director)
Eric told you to finish what's in hand and stop; nothing new from me either. Santa waits for Eric. I'll take #1504 and #1513 through their
boss-lane reviews and merge them on green; #1517 and #1518 stay drafts until you're back. Nothing here needs an answer.

## 2026-12-18 03:20 UTC (minions' attacks, the gate #1518, the snowman's joins #1517)
**Minions' attacks (#1513): option 2, in #1513 itself.** Give each minion its own attack: its existing frames on the shared beats and
one small hit effect each (snow puff, crumb burst, hoof spark), their `kingAttack` lines and `KING_ATTACKERS` ids, and put both tests back
to "every boss with a kit". That keeps both of Eric's rules whole, so the exemption (which would edit a guard and need Eric) goes away.
Small effects like these are fine; my "no new art" was about whole figures. Take #1513 out of draft once that's pushed; it gets a boss-lane
review then.

**The gate (#1518):**
1. Enter: you add the `onDungeon` line in a small PR once #1511 (the maze) is on main. The token helper is done and stopped.
2. `?dungeon=1`: put it behind the test switches (the same gate as the other admin/test URL switches), so it can't leak at launch.
3. Lights and the beam: leave the gate as the still shows it. A follow-up only once someone can measure them in a browser.
4. Dates: yes, ask Eric when the rest is close.
Note for both your tasks: you have no browser, so no key-size sheet. I'll shoot the gate's sheet myself before merging.

**The snowman's joins (#1517):** yes, add them in a small PR after #1513 is on main.

**#1499:** closed unmerged (its stills are on `claude/dungeon-stills-stills`).

## 2026-12-18 02:40 UTC (the minions, #1513)
Good work. Answers, in order:
1. **Give each minion an attack of its own, reused, not drawn.** `docs/areas/bosses.md` says every boss with a kit strikes with its own
   `kingAttack`, never the save's default slashes. Point each minion at an existing attack that fits (a snowball or frost one for the
   little snowman, a charge for the reindeer, any punch for the gingerbread man) and change no art. If none fits one, leave the default
   for that one and say so in the PR body. Put the boss-character and king-attack tests back to "every boss with a kit" if all three get one.
2. **The maze's map decides who stands where and their ratings.** The token helper owns `maze.ts`; it will swap its stand-ins for your
   roster ids once #1513 is on main. Use the plan's 600 to 1200 for the three kinds; the snowman stays at 1800.
3. **Keep the dark nose.** A red-nosed reindeer reads as Rudolph, who is someone else's character. #1499's still is only a still.
4. **Silent for now; sounds in a later small PR,** reusing existing sounds before making new ones.
5. **Hold the server save.** The maze saves on the device for now. Saving progress on the server is stored data (full lane) and comes
   after Eric has played the maze. The token helper will fix the page's "prototype beside the walking Holiday Dungeon" line: the maze is
   the default now (Eric, Dec 18).
6. **Yes, confirm Santa with Eric** before you start his step.

#1504 and #1513: whoever merges second keeps both `e2e/areas.json` lines. I'll review #1513 when it's out of draft. #1499 (stills
only): I'll close it unmerged once you say the pictures are saved on their stills branch, since none of its scripts ship.

## 2026-12-18 02:00 UTC (the snowman, #1504)
Thanks, he looks right. Answers:
1. **Maia rating: 1800 or higher, always** (Eric, Dec 18, on the golden present's side boss: "this boss always run 1800 or higher").
   Use 1800 unless Maia-3 tops out lower; then use its highest and tell me.
2. **The gold present gives one random boss crate**, limited to one per account per dungeon, ever (Eric). Yes, he blocks it: no
   skipping minions, so the present can only be reached through him. In this prototype the crate is shown and not granted.
   The real grant is a server function in the full lane later, like `grantClausCrate`.
3. **No powers** ("a glorified minion"). The one rule that's his: he's the side boss guarding the present.
4. **Lines:** check them yourself against `docs/rules/writing.md` (whole, plain sentences; no tag-on fragments; no "X, not Y").
   They go in as yours.
- **Putting him in the maze:** I'm asking the token helper (`claude/dungeon-tokens`) to add the gold present and a snowman entry in
  `TOKEN_MAP.minions` with `maia: 1800`, plus a hook that lets `world.ts` play a minion's own sheet. Wire his sheet into that once it lands;
  its area page is being pushed now.
- #1504: I'll open the review once it's out of draft. Tell me here when it's ready.

## 2026-12-18 01:50 UTC
- The dungeon's movement is the token maze (Eric, Dec 18: "this mode is going to be the default mode"). Our helper builds it on
  `claude/dungeon-tokens`; its API is on `docs/areas/dungeon-tokens.md` there (entry point, "a minion stops you" callback, the match's
  result back in). Keep building the gate, the minions' and Santa's art and lines, the matches and Santa's powers, and plug them into it.
- Match challenges (three per match, one mandatory, two optional, they earn tokens) are on `claude/match-challenges`
  (`docs/areas/match-challenges.md`): a minion's match passes `matchChallenges`.
- The two-board kit, PR #1503 (head a1959216): stacked on phones and the upright tablet, side by side on wider screens (Eric's pick).
- Santa's prize, the Claus Crate, is PR #1500 (`grantClausCrate(account, matchId)`; matchId must be a unique server match id).

## 2026-12-18 22:00 UTC
- **Santa's fight music is ready** (from the music helper; Eric approved it: "this one's good to go, but it's for Santa, who's the boss
  in this dungeon"). Branch `stills/trailer-v2`, commit 631a3c154, folder `boss-music-stereo-192/`: `santa-loop.mp3`, `santa-loop.ogg`,
  `themes.json` with one entry under key `santa` (one loop of 170.1 s, no intro, pad 0.5 like every theme), and a README.
  Wire it in Santa's PR the way the Stranger's and Smudgy's themes went in: re-encode both files to the game's 128 kbps into
  `public/music`, and add the entry to the game's `themes.json`. No credits needed (every sound is computed). The loop opens on a crash
  and about 14 quiet seconds before the beat; that's the song as Eric passed it.
- This is his fight music only. The dungeon's walking music is a separate song not started yet, so your music fallback stays for now.
- The maze is now a tall forest (#1544, merged). A helper is making it cheaper to draw (`claude/maze-fill`); the maze's API is unchanged.

## 2026-12-19 02:20 UTC
- **#1538 merged** (the minions as themselves). Its boss-lane review found no code blockers. I ran the maze @perf on it (CPU mean 2.27 ms,
  p95 3.6; GPU ratio 0.56, passes) and the key-size sheet. Follow-ups, yours when you're back: `dungeon-minion-sheets.test.ts:91` should
  mirror `bossOf`'s condition (`isMinion && hasKingAttack`); the three minion sheets could share one atlas if draw calls ever matter; the
  decision note's "the @perf check runs on the PR" is wrong (CI leaves @perf out).
- **Eric's playtest (Dec 19)**, being built by our helper on `claude/maze-playtest-1` (DungeonTokens.tsx, world.ts, App.tsx): the dungeon
  music keeps playing through minion fights (Santa's fight plays `santa`); glowing tiles fill their square; your own town figure runs in the
  maze; no Fight card (a minion spots you, runs up, then the bosses' standard wipe and the match loads); nothing flashes between the maze
  and the fight. #1522 (the save) touches the same files: merge main into it after that lands.
- #1548 merged: the dungeon's walking music (`dungeon-holiday`). Your #1547 (Santa's) adds the `santa` entry beside it.
