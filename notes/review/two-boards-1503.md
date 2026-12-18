# Review: PR #1503, the two-board match (`claude/two-boards` at 7c9d0f06)

Boss lane, one quick read-only pass (Dec 18). Read: CLAUDE.md, LESSONS, docs/areas/two-boards.md, the decision note, the whole diff,
the key-size sheet on `claude/two-boards-stills`. Nothing run locally (CI covers the specs).

**Verdict: no blocker.** The coordinator's clock, pick and result logic hold up. The single-board Boss alone battle is unchanged
(`maiaFrom` defaults to null, so its paths are byte-for-byte the old ones). Two should-fix bugs are in the shared Maia's
failure paths, which the e2e never reaches because it runs on `brain=stockfish`. The other two should-fix bugs are a computer's side
menu doing nothing during a two-board match and the Strike command being judged from the top board only.

## Should-fix

1. **The shared Maia breaks Maia's second load try, and one board's failure closes it for both.**
   `packages/app/src/solo.ts:89` (`engine ??= startMaia(...)`) with `packages/app/src/maia-gate.ts:68-71`.
   The gate's retry calls `engine.close()` and then `deps.start()` again. `sharedMaia().from` hands back the *same closed* engine
   (`??=` only starts one when it's null), so `loaded()` resolves false at once and the retry ends "failed". The other board's gate
   holds the same engine and sees the same failure. Because its error is also retryable, it closes the engine again and "retries" into
   the same closed engine.
   Scenario: an iPhone short on memory (the exact case the retry exists for, "RangeError: Out of memory") loses Maia on both boards for
   the whole match, and both bosses play Stockfish. On a single-board battle the same phone would have got Maia on the second try.
   Fix: in `from`, start a fresh worker when the held one is closed or failed (`if (!engine || engine.status === "closed" || engine.status === "failed") engine = startMaia(...)`).
   A board that already holds the dead engine also needs to pick up the new one, so the gate's `start` should go through `from` each time it's called (it already does).

2. **The Stockfish revive ("Maia closed so Stockfish can start again") no longer frees memory.** `packages/app/src/solo.ts:1034`
   (`dropBrain` → `freeBrain`, which now skips `close()` when `maiaFrom` is set). `pauseEngines`' revive exists to close Maia when this
   device's Stockfish doesn't answer beside it. In a two-board match it only detaches that one board, and the shared worker stays loaded.
   Scenario: on a low-memory phone, Stockfish doesn't come back after the loading step. Board A "drops" Maia, but nothing is freed,
   Stockfish's restart fails again, and the engine pool hangs. The God King's move and the judge use the pool, so that board can stall.
   Fix: when a board on a shared Maia drops it, close the shared worker for every board (for example, give `sharedMaia` a `drop()`
   that closes the worker and tells each board to fall back), or have the match react to `dropBrain`.
   **Test gap for 1 and 2:** `e2e/two-boards.spec.ts:8` runs on `brain=stockfish` and the unit test uses stand-in boards, so nothing
   exercises `sharedMaia`. Add a small unit test of `sharedMaia` (close → `from` gives a fresh engine), plus a two-board e2e load without
   `brain=stockfish` if CI's runner loads Maia elsewhere.

3. **A computer's side menu does nothing during a two-board match.** `packages/app/src/App.tsx:2821-2829` wraps the screen in
   `GameFrame nav={matchNav}`, but `matchNav` (App.tsx:2547) is about `match`, which is null here. Every side-menu row calls
   `exit()` → null → `idle()` (a no-op) → `nav[k]()`. Meanwhile `twoBoards` stays set, so `if (twoBoards)` keeps rendering the match.
   Scenario: at 1366 x 768 the player clicks "Main menu" or "Chess Town" in the side menu, and nothing visibly happens. The match runs
   on with no result sent (`onResult` is never called), and a dungeon caller waiting on it never hears back.
   Fix: give the screen its own `sideNav("match", …)`. Its `exit` should return a leave confirm ("It counts as a loss.") whose `go`
   calls `tb.leave()`, and its `idle` should run `leaveTwoBoards`. The `sideNext` effect also needs to learn the two-board "out" state.

4. **Strike is judged from the top board only, and a board that can't take a strike still glows for it.**
   The dock's menu greys Strike from the proxied first board's `boss.staggerNext` (`BossDock.tsx:849`, `struck`). No `strike` prop is
   passed, so `strike.mine` is never seen. `TwoBoardMatch.canTakeKing` (`two-boards.ts:212`) checks only charges, `kingCalled` and
   `waiting`, not `staggerNext`, `phase.strike?.mine` or `kingHelpBlocked`.
   Scenario A: you strike the top boss. On your next turn there (his `staggerNext` still set), Strike is greyed "Already struck."
   for both boards, though the bottom boss could take one.
   Scenario B: you strike the bottom boss. On the next turn the menu offers Strike, and the bottom board glows. Tapping it reaches
   `runner.callStrike`, which refuses (`staggerNext`), and `SoloMatch` sets `strike: {mine: true}` with no charge spent. The pick
   ends with nothing visible happening and no explanation.
   Fix: let `canTakeKing(i, strike)` refuse a strike where that board's boss is `staggerNext`, where its `phase.strike?.mine` is set, or
   where `kingHelpBlocked`. Then make the menu's Strike row off only when no board can take one.

## Nits / for the director

5. **A Last Stand on one board empties the pool for both.** The runner sets that board's `kingCharges: 0`
   (`runner.ts:1671`), and the pool keeps the minimum (`two-boards.ts:254`). The area page says "One pool of charges; each board keeps
   its own Last Stand". That's true (the Last Stand works with 0 charges), but after the first Last Stand the God King can't be called on
   either board. That may well be right (he "falls"), but it's a rules call: write it into the area page and the decision note, or
   change it.
6. **You start at 10:20, not 10:00.** Each board's first move adds the +10 (`tick`, unit test "starts full with the increment for each
   board's first move"). The key-size sheet shows 10:19. This is consistent with "each move adds 10", but Eric said "10 min + 10 s a
   move". Mention it to him, or skip the first increment.
7. **A move made after the bank's deadline, before the timer fires, can bring the clock back.** `tick` (`two-boards.ts:281`) clamps
   `bankLeft` to 0 and then adds +10 for a new turn, without checking whether the run's deadline had already passed. A woken phone
   (timers late, the boss's reply queued first) could get 10 s instead of a loss on time. Fix: at the top of `update`, if
   `this.run && now >= this.run.deadline`, finish "time" first. `TwoBoards.tsx:185` also lets a board take a move while
   `bankLeft() === 0`, in the gap before the timer fires.
8. **Some things follow the top board only:** the dock's admin Engine move and Win buttons (proxied first board) and your pawn's hop
   (`hopAt` reads board 0's `scoring`). These are admin and cosmetic issues only.
9. **Dash's stall beat isn't counted as "not waiting".** `waiting()` excludes the God King's strike but not `phase.stall`, so your clock
   runs through Dash's skit on that board while a single board would hold its move clock. This only matters with `powers: true` and Dash
   on a board, so it's a nit for now.

## Checked and fine

- **Clock.** It runs at normal speed with both boards waiting (one run, not one per board). It stands still before `startsAt`, during
  a strike's `[at, until)` (the strike's `at` is set to now and emitted at once, so the pause starts on time), and while both bosses
  think. Timers cover a turn's start and a strike's end. The increment is added once per `board.id:ply`. A Last Stand's re-pick keeps
  the same ply, so it doesn't add the increment again, and the God King's strike doesn't add it either.
- **Pick.** A cancel keeps the charge. `pickBoard` re-checks `canTakeKing`. The pick drops itself when no board can take it. The
  capture-phase `pointerdown` skips `.tb-pick`, and the menu's own tap doesn't cancel the pick.
- **Results.** A lost or drawn board finishes the match at once and every board is disposed. Time-up goes through `timeUp`. A won board
  stops waiting. `finish` is guarded by `result`. Try again disposes the old boards, closes the old Maia (`onStop`) and builds fresh ones.
  A double `dispose` after `finish` is harmless (`halt` is idempotent).
- **Shared Maia answers.** `HumanUciEngine.candidates` is serialized and sets every option plus the FEN per call, so one board's
  answer can't land on the other.
- **Single-board Boss alone.** It's unchanged (`maiaFrom` is null, so `startMaia` and `close` run as before).
- **Key-size sheet.** Both boards are whole and nothing scrolls in all eight cells. The tablet-across cell's black bands are the
  sheet's frame, not the page.
