# Review: the Stranger's Cyclone (PR #1401, branch `claude/stranger-cyclone` at 6b3168df)

One quick read-only pass in the boss lane (Dec 13). Brief: `notes/briefs/review-stranger-cyclone.md`. I pushed nothing to the branch under review.

The rules, the hold, the vanish, the quiet window, the judge, fair play, the Last Stand and the lines all hold up. Hidden information
doesn't hold yet: as built, which of the three pieces is real leaks in three ways. Two of the leaks reach every screen and one reaches
the host and the checking devices. There are also two on-screen fixes.

## Blockers

### B1. The order of `landed` (and of the event's `squares`) tells everyone a fake, and usually the real one
- `packages/chess/src/bosses/stranger.ts:238` (`pickCyclone` returns `squares: [from, ...two]`, best first), stored as is at `:546`
  (`CycloneState.squares`), sent at `:548` (the `cyclone` event's `squares`) and at `:470` (the view's `landed: [...st.cyclone.squares]`).
- The real piece is always `landed[0]` or `landed[1]` and never `landed[2]`. It is `landed[1]` whenever that square scored above
  staying put. The unit test shows it at `packages/chess/test/stranger-cyclone.test.ts:123-126`: `["d8","f6","g5"]` → f6, and
  `["d8","f6","e7"]` → d8.
- Anyone who opens dev tools (the WebSocket frames, or `boss.powers.stranger.cyclone.landed`) knows that the last square is a fake. In
  practice they know the real one is the second square most of the time, because some square within a pawn nearly always scores at
  least as well as staying put.
- The scene shows the same order on screen, in solo too: `flungStyle` (`packages/app/src/components/Stranger.tsx:1474`) flings piece
  `i` `i * 70` ms after the first. The last piece to land (140 ms after the first) is never the real one, which a slowed-down screen
  recording shows.
- **Fix:** have `pickCyclone` return `squares: [from, ...two.map((x) => x.sq).sort()]`, so every later copy (state, event, view,
  scene) carries no order. Update the two `toEqual` expectations at lines 123 and 125 of the test. Add one line to the test: the two
  squares after `from` are sorted.

### B2. The host's own scores decide the real one exactly
- `pickCyclone` is a pure function of the scores that the host sends (`stranger.ts:226-239`: the real piece goes on the engine-best of
  the three, and a tie keeps it home). The host computed those scores, so the host (or any device that reruns the ask) knows the real
  one with certainty, not with a guess.
- The decision's "Known limit" undersells this: it's an exact answer for the host, and a strong hint to anyone who runs an engine.
  Online, the Cyclone plays on Battle Tower party floors (up to 4 players), so the host is a teammate who can call out the real one.
- **Fix (about 3 lines):** keep the scores for choosing the two fake squares, but let the server roll the real one with the battle's
  seed, which never leaves the server (`protocol.ts:441`). Roll over those of the three whose `over(g) <= 0`. In the common case that's
  all three, so the chance is 1 in 3. Example: `powerRoll(p.seed, "cyclone-real", boss.crowdMoves)`, passed into `pickCyclone` from
  `applyCyclone` (`:538`). Keep `stay` for the test switch.
- This still fits Eric's words: the real one "may or may not have moved", and every candidate square is within `cycloneGain` ("slightly
  better"). Update the decision note's "The pick" and "Known limit" paragraphs.

### B3. The host's `allowed` list shows the real one whenever it's in danger, or once the hold is over
- `cycloneHeld` (`stranger.ts:293-299`) releases only the real square when `cycloneExposure(real) >= cycloneDanger`, or when he has no
  other move. It also releases only the real square once the hold is over but `cycloneVanish` refused the vanish, because then
  `cycloneHolds` is false and it returns `fakes`.
- `bossStops` (`:1231`) → `bossAllowed` → the boss request's `allowed` (`packages/server/src/lobby.ts:2913` and `:2958`), which goes to
  the host and to every checking device. From then on, the moves from one of the three squares are in `allowed` and the moves from the
  other two are not. Danger is common: any pawn or minor piece that attacks the real queen, rook or bishop triggers it. The boss's
  engine doesn't always move the piece away, so the crowd can learn the real one and still have a turn to take it.
- **Fix (keep the danger rule, make it blind):** decide holds from public facts only.
  1. Hold all three squares alike until the hold is over.
  2. Release any of the three (fake or real) whose exposure, counted as if it were the real one (the other two as non-defenders), is at
     least `cycloneDanger`.
  3. Release all three when he has no other move.
  4. After the hold, keep all three held until they can vanish (instead of only the two fakes).
- A released fake that moves stays a fake. `cycloneAfterHis` already handles that, and the crowd learns nothing until his move shows it.
- Least code, if Eric's "unless in danger" can go: drop the danger exception and keep all three held for the whole hold (and until the
  vanish).
- Either way, add one unit test: `bossAllowed` with the real piece on each of the three squares gives the same list.

## Should

### S1. The dock line is cut off on every phone and on the 900 × 700 window
- `packages/app/src/components/Stranger.tsx:304` ("One piece became three.", 23 characters) shows as "Stranger: One piece became t…" at
  360, 390 and 430 px, and as "…became th…" at 900 × 700 (stills `cyclone-key-sizes.png`, `cyclone-phone-4-twister.png`).
- "That one was a fake." (20) and "The fakes vanished." (19) are longer than the 18 that Gravity Well's guard allows.
- The app test lets these through because it checks `<= 24` (`packages/app/test/stranger.test.ts:540`), while Gravity Well's check
  uses 18 (`:446`).
- **Fix:** make all three 18 characters or shorter, for example "One became three." (17), "Only a fake." (12) and "The fakes vanish."
  (17). Tighten the test to 18, the same rule as `gravity` (LESSONS: the dock line is whole on a phone).

### S2. The twister covers the boss bar's name on phones (and the bar on every size)
- For a piece on his back rank, the twister rises out of the board into the boss bar. "The Stranger" is covered at 360, 390 and 430 px,
  and the twister pokes into the bar at every key size (sheet, beat 4).
- The cause: the "room measured above the board" includes the bar (decision, "The scene").
- **Fix (least code):** measure the room only up to the bar's bottom edge, the same measurement with a different top, and let the
  twister scale down within that, or stand it on the board for a top-rank piece. Nothing else moves. Check that the bar's name and the
  moves-left count are clear in every key size.

### S3. The Stockfish piece-count limit (brief item 3): not rare, but late
- **Positions:** I ran `cycloneOptions` over the repo's 10,187 master positions (`data/theory-masters.txt.gz`, side to move):
  - 0% with 31 or 32 pieces;
  - 0.3% with 30;
  - 35% with 28;
  - 69 to 78% with 26 or 27;
  - about 90% with 25 or fewer.
  - The pieces it took: queen 70%, bishop 28%, rook 2%.
- **Games:** I ran 24 engine games (Stockfish lite at 4k nodes, top-3 with some randomness, a random line from the opening library,
  boss as Black). Every game got a first fit:
  - median after crowd move 13 (range 8 to 30), against `cycloneFrom` 4;
  - from move 4 on, 60% of his turns fit.
- With a 60-move cap and `cycloneEvery` 12, both Cyclones come in a full-length battle. A short battle (a fast loss) may see one or none.
- **Proposal:** no code change. Add these numbers to the decision note in place of "a raid sim of how often it comes in real games is
  not done". If Eric wants it earlier, the least-code lever is to let a single copy count (the queen with one pawn gone).

### S4. The new lines and the lines guard (#1399, open)
- The count is fine: 4 announce lines (`STRANGER_CYCLONE_LINES`) and 4 poof lines (`STRANGER_POOF_LINES`). `cycloneGone` says nothing,
  so the rule doesn't apply to it.
- The guard in #1399 (`packages/app/test/boss-lines-count.test.ts`) lists each set by name, so neither of these sets is checked.
  Whichever PR merges second should add `STRANGER_CYCLONE` (at least 4: a power's announce) and `STRANGER_POOF` (at least 3) to its
  groups.

## Nits

- N1. `stranger.ts:94-95` has a double blank line after the section heading.
- N2. The decision note says the scene "pauses for a second" was read as the whole 4.7 s scene. Fine, but the PR body's "What players
  see" could say the game waits about 5 s.

## Checked and fine
- **The quiet window:** the runner's `dueStep` skips a step that isn't the ultimate while `calm` holds (`runner.ts:2225-2238`). The
  fakes vanish during the quiet window, as an ending.
- **At most 2:** `cyclones` and `cycloneMax` (`:517`). A new Cyclone needs room for its hold before the move cap (`:519`). It never
  comes while fakes stand.
- **The engine and the judge:** fakes are real pieces in the FEN (a base on the board). A capture of a fake scores like any capture, and
  the decision says why that's fair.
  - `queenSlain` and `dueQueenBanner` skip it.
  - `strangerTurnMs` skips his block.
  - `material` adds the fakes on landing and takes them off as they go, so his meter doesn't move.
- **Fair play and the Last Stand:** `powerTurn` is true while fakes stand, and so is `bossStops` (non-null), which makes the Last Stand
  sit out (`boss-powers.ts:401`).
- **The vanish:** only into a legal position that Stockfish accepts; otherwise the fakes wait. Gravity Well never pulls any of the three
  (`wellList`).
- **No `real` anywhere in the view, events or requests:** confirmed. The leaks are only through order (B1), the scores (B2) and
  `allowed` (B3).
- **Solo:** the state is on the device, which is fine by the brief, but B1's fling order also shows in solo.
