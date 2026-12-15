# Boss timing checks on the page's clock (slow-runner stalls)

**Lane:** targeted (e2e checks, plus one test-hook field). Branch `claude/boss-beat-clocks`. Areas: zebra-home, smudgy, boss-side.

**What changed (no player-visible change, no new text).** Of the study's 12 stalled checks, 7 were already fixed one by one (stranger's
fade #1379/Dec 11, pig and bigboy #1407, claw #1380, chandy #1394 and alfil 35f93b93 were rules issues, boss-select 1e6d165f a rejoin).
The pattern is now in one place in `e2e/helpers.ts`: `watchFrames().within(ms, from, to)` (stalls inside a window, as #1407's pig did
by hand) and `stepsDrawn` (a moment's steps drawn per frame, with a missing step excused only when the frames on either side of it are
at least its length apart). Three tests moved onto it:
- **zebra-home, Rolling Dough** (CI twice, Dec 11): each beat step logged with its first and last frame; step lengths come from the
  scene through `__shopZebra().steps` (new `BackScene.stepLengths()`).
- **smudgy, hidden rook taken** (CI Dec 14): the drip is checked after he moves, no longer by a 2 s wall-clock poll; excused only by a
  stall of at least 1050 ms (drip to the moment's end).
- **boss-side, words at his head** (CI Dec 10, desktop 8 px for 10): read once the bubble's pop-in (`gk-bubble-in`, 160 ms from 6 px
  low) has finished by its own animations, not after a fixed 600 ms.

**Changed checks (old → new):**
- zebra-home.spec "Rolling Dough": `zb.steps` toEqual 7 steps → `stepsDrawn(zb.steps, lengths)` toEqual the same 7 ("done" never excused).
- smudgy.spec "hidden rook taken": `expect.poll(heard, 2 s).toContain("smudgyDrip")` before yourMove → after yourMove, `heard` includes
  smudgyDrip unless `within(1050)` finds a stall.
- boss-side.spec "words ... at his head": `waitForTimeout(600)` → poll until the bubble's animations finish. Assertions unchanged.
No check guarding a rule in docs/rules/eric.md was changed. opening-animations.spec (the guard for "the opening always plays out")
was left as it is.

**Tests (4 CPUs, 4 busy loops, both projects):** main's versions: smudgy failed as on CI; zebra desktop failed (crew carrier row 6.17,
see below); boss-side passed. This branch: boss-side 4/4 and zebra phone pass; smudgy still fails (a real bug, below). Typecheck clean;
zebra unit tests 36/36; `stepsDrawn` checked on six made-up sequences.

**Found, not fixed (follow-ups):**
1. Smudgy's rook-taken drip under load: `.pm-taken` was on screen 1.1 s, no frame gap over 0.4 s, yet no paint and no drip sound. Looks
   like the moment's `now` vs `at` (app bug, not the test's clock). The check stays strict, so it fails until that's fixed.
2. zebra-home "front room, nobody pops in" (`frontFirst` < row 6) fails under load on desktop, on main too: another per-frame check.
3. recluse.spec:592 (music order at the split): the phase-3 theme's decode landing late. That's a loading question, not a beat clock.
4. To look at later: zebra-home:258 (a 600 ms wait then a ≥500 ms span on the page clock) and dash.spec:346 (a 2 s poll for a shake).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRt2cCi2NGHQag6LUoZ
