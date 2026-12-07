# Review: PR #1322, the Hidden Boss's slow moves in phase 2 and his strength cap

Independent reviewer, read-only, effort xhigh, Dec 7. Head `abc763ee` (main `65ada89b` merged in). Brief:
`notes/briefs/review-recluse-slow-moves.md`.

**Verdict: MERGE AFTER FIXES.** The lost-try retry is sound: I found no way for a try to go out twice while one is still running, for
two answers to play, or for a stale answer to land. The `moveGroups` move changes nothing. The logs add no account ids or names, and the
second warm-up costs one ping. One major: in a position that is already decided, the 60 cp window can't tell moves apart, so he plays at
random (he gives away pieces when winning, and can walk into mate in one when lost). It needs a one-line fix in `hisChoices` plus a test.
Three wiring points of the PR pass every test when removed (minor m1): add those tests in the same round. m2 and m3 are small.

`check` passed on `abc763ee`. The e2e run (15 shards, the whole suite) was still running when I finished.

## How I checked
- Read the whole diff (19 files) and the code around it: `bosses/recluse.ts` (step, arm, queue, searchHis, searched, pick, lost,
  hisTryOut), `bosses/recluse-pick.ts`, `lobby.ts` (phase2Lobby, askHis, searchHis, armHis, hisStep, hisSearched, the alarm's
  dispatch), `lobby-do.ts` (constructor, core(), persist and the queue drain, servePhase2, alarm), `engine.ts` (serverAllMovesAt,
  warmEngine), `engine/server.mjs` (the answer's order and fields), `uci.ts` (scoreMovesAt, search), `cpFromExpected`.
- Ran `npm run typecheck` (passes) and the server's boss, fair-play, judge and engine tests: 17 files, 385 tests, all pass.
- **Mutation checks** (local only, never pushed): each fix removed in turn, `recluse-online.test.ts` run again. Results are in "The 8 new
  tests" below.
- **Decisive positions** (a throwaway script, not committed): his `capped` pick in four decided positions through `moveGroups`,
  `withMates` and `hisChoices`, each choice scored again at 1M nodes. I used the repo's full-network WebAssembly Stockfish; the engine
  server's native 17.1 saturates its win/draw/loss numbers the same way. Results are under M1.

## Major

### M1. The window can't tell moves apart once a position is decided: he plays at random, gives away pieces and can walk into mate
`packages/server/src/bosses/recluse-pick.ts:24-30` (`hisChoices`).

The engine server's numbers come from Stockfish's win/draw/loss odds (`engine/server.mjs` `expectedFromWdl`). Those odds saturate at
1000 wins (or 1000 losses) at about +3.5 to +4 pawns in a middlegame. `cpFromExpected` clamps at 0.9994 and 0.0006 (plus or minus 2,015
cp). So when the best scores 1.0, every move that still scores 1.0 is "0 cp from the best". When the best scores 0.0, every move is.
Measured on four decided positions (black to move, his side, 20k nodes, 60 cp):

| Position | Choices within 60 cp | What they include |
| --- | --- | --- |
| Up a queen, middlegame | 29 of 29 legal | every move, all scored 1.0 |
| K+R v K | 19 of 22 | a random walk; mate in one is his only steer, so a 50-move draw is likely |
| Down a queen, middlegame | 30 of 30 | every move |
| Back-rank, mated soon | 8 of 8 | Kh8 and Kf8, which allow mate in one. `full` plays h6 (mate in 10 at 1M nodes) |

- **The failing case:** a board he is winning by a piece or more. Each move is uniform over everything that still wins at 20k nodes, so
  he can hang a knight, shuffle a rook, or let a won ending run to the 50-move rule. A board he has lost: he may play a move that allows
  mate in one. The brief asked that "a move that hangs mate is never within 60 cp". That holds only while the best is off the clamp.
  The decision note's "a move that only still wins isn't counted as near one that wins more"
  (`docs/decisions/2026-12-07-recluse-strength-cap.md:15`) holds only below about 0.999.
- **Why it matters:** a 2,650 player never does this, and players would see it as a bug ("the boss hung his rook while winning"). Eric:
  "we don't want this boss to have these kind of bugs." Whether he is beaten doesn't change, since a draw is not a win for the players.
  A player's seat can read "drawn" instead of "lost", though. `full` doesn't do this: on equal numbers it plays the first of them, which
  is Stockfish's own order within that group.
- **Why the measurement didn't see it:** loss per move against a 2M-node search is about 0 for any move that keeps the win (and for any
  move once lost). The 300 positions are balanced openings and middlegames, 1 to 39 plies from a Chess960 start.
- **Fix:** where the curve is flat, play the best alone, as `full` does. In `hisChoices`:
  `if (windowCp <= 0 || best.expected >= 0.9994 || best.expected <= 0.0006) return [best];`. Better: export the clamp from settings beside
  `cpFromExpected` (a `cpCurveFlat(e)` or the two bounds) so the two can't drift. Add a test that all-1.0 and all-0.0 scores give one
  choice (the first), with the 0.6 case still giving the window. Fix the decision note's line. A re-run of the sim isn't needed: almost
  none of its positions are decided, so the 2,650 reading stands.

## Minor

### m1. Three wiring points of the PR pass every test when removed
Mutation checks, each run on the whole `recluse-online.test.ts` (60 tests):
- **His window's wiring** (`recluse.ts:676`, `searched` passes `hisStrength().windowCp`): replaced with `0`, all 60 pass. "his move
  online: one within his window, never one past it" (`recluse-online.test.ts:1493`) accepts `legal[0]`, the best, so it passes at window
  0. The `hisChoices` unit test calls `pick` directly with the window. **Fix:** make the lobby test fail at window 0. For example, run
  it over a few seeds and require both moves to be seen, or drive `recluseLobby.searched` with a stub lobby whose `rng` returns 0.99 and
  expect the second choice.
- **His nodes on the engine server** (`lobby-do.ts:441`, `req.nodes ?? RECLUSE_ONLINE.groupNodes`): replaced with `groupNodes`, all
  pass. Without it, `capped` searches 120k nodes with a 60 cp window. The report measures that at about 3,010 (run 2, "120k, 60"),
  over Eric's ceiling, and nothing would notice. **Fix:** make the module mock's `serverAllMovesAt` a `vi.fn` and, in the DO restart
  test, assert a boss request's third argument is `hisStrength().nodes`.
- **The in-flight check** (`lobby-do.ts:184`, `phase2Searching`; `:435`, `phase2Flying.add`): replaced with `() => false`, or the
  `add` removed, all pass. This is the property that keeps a second try from going out while one is running on a live object, the
  brief's first question. The code is right today, but nothing guards it. With it broken, every phase 2 wake would send each of his open
  moves again: the answers would still be correct, but the engine server's single queue would fill up. **Fix:** in the DO test, keep
  `serverAllMovesAt` pending (a promise the test resolves), run `lobby.alarm()` twice past `pauseMs` and expect one try, then resolve it
  and expect his move.

### m2. The strength sim's boss sees mates the lobby's never sees
`packages/sim/scripts/recluse-strength.ts:73`. `UciEngine.scoreMovesAt` keeps Stockfish's `score mate N` as `mate: N`
(`packages/chess/src/uci.ts:68`). `hisChoices` then plays the quickest forced mate of any length. The engine server sends only
`{ move, expected }` (`engine/server.mjs:72`), so the lobby's boss knows mate in one alone (`withMates`). The sim measures the same pick
code on richer input, so its boss is a little stronger in mating positions than the real one. The effect on "about 2,650" is likely
small, because forced mates are rare in its balanced positions. **Fix:** in `hisScores`, map each score to `{ move, expected }` before
`withMates`. A re-run is optional.

Is "about 2,650" a fair reading of Eric's 2,500 to 2,750? Yes, for the positions measured. On run 2, `capped`'s loss per move (3.50)
sits between UCI_Elo 2500 (5.06) and 2650 (3.36), near 2650. The two runs read 2,577 and 2,688 on their own lines, and 2,668 to 2,735
on the app's curve. Treat it as about plus or minus 100: the rows aren't monotone in nodes (10k at window 0 reads 2,697, above 20k's
2,620), so neighboring settings are within the noise. Both ends are inside Eric's range, and the average is far under 3,000. `full` at
about 3,300 is read off the line past UCI_Elo's top level (3190): fair as "well over 3,000".

### m3. At `full`, his move now draws from the lobby's random numbers
`recluse.ts:806-807`. `pick` gives his move through `at(hisChoices(...))`, which calls `rng()` even when there is one choice. The old
code drew nothing for his move. His moves at `full` are the same as before. But every random draw after his move shifts (the bots'
slow thinks, their picks), so "`full` restores the old behavior" holds for him, not bit for bit for the rest of the fight. **Fix:**
`list.length === 1 ? list[0]!.move : …` in `at`. That keeps `full` exactly the old code and saves a draw at `capped` too.

## Nits
- n1. `fairplay-deep.ts:23-24`: nothing imports `ENGINE_MOVES_MAX` or `moveGroups` from `fairplay-deep` any more (grep over packages,
  e2e and scripts). The re-export can go, with `import { moveGroups } from "./judges.ts"` at the top beside the other imports.
- n2. A bot's server search lost with a restarted object still waits 20 s for the quick move (`recluse.ts:342`), and `hisTryOut`
  doesn't wake for it. After a deploy mid-fight, a bot's board can stall 20 s. The same `lost()` would serve it. This is a follow-up,
  not this PR's ask.

## Item by item (the brief's list)

### 1. The lost-try retry: correct
- **No try goes out twice while one runs.** `lost()` returns true only past `SERVER_LOST_MS` (as before) or when
  `searching(ask) === false`. On a live object, a try is in `phase2Queue` from the core's push until `persist` drains it. The drain calls
  `servePhase2` synchronously, and its first statement adds the id to `phase2Flying` before any await. The id stays there until after
  the answer is handled and persisted (`finally`). Between push and drain there are only storage awaits, behind the input gate. A core
  held across a D1 wait still sees the id in the queue. So `searching` is true for the whole life of a try, and the new path never fires
  on a live object.
- **No two answers play, and none lands stale or late.** `searched` takes only work with no move yet (`!x.move`), so a second answer to
  the same position is ignored. Work ids are per position (`w<seq>`), and `apply` deletes work whose board's FEN changed or whose board
  ended. A late answer finds no work. `done` clears all work. Phase 1: `hisSearched` checks `a.key === bossKey`, the phase and
  `!a.none`. An old try's empty answer (not `a.ask`) changes nothing.
- **A fresh object wakes only when a try is really lost.** `hisTryOut` needs a boss work with `since` set, no move and no `retryAt`
  (phase 2, playing, not done), or phase 1's `ask` with no `retryAt` and the current `bossKey`, and the timer kind to match. A try in
  flight keeps the object from hibernating (an awaited fetch). A deploy resets the old instance, and its in-flight requests fail. So a
  fresh object that sees a try out has lost it. Searching again is right, and before this PR it happened at 20 s.
- **Deploy mid-phase-1:** the timer becomes `bossTimeout` at now, then `alarm` → `bossTimeout` → `hisStep` → `lost` → `searchHis`
  (`again`). **Mid-phase-2:** `phase2` at now, then `step` → `lost` → `searchHis`. During the cutscene nothing is out (`playing` is
  false), so there is no wake. **A board already ended:** its work is gone, so nothing is retried for it. With every board decided,
  `done` means no wake. **The engine server gone after the deploy:** the quick move, as before, just sooner.
- **Memory versus storage:** only `phase2Flying` is in memory, by design (it is what "waiting here" means). The tries, `ask`, `at`,
  `retryAt` and `warmed` are in the record. The constructor's `timer.at = now` is in memory, and the alarm it sets reads it (and any
  `persist` before the alarm re-arms to it).

### 2. The strength cap: correct on balanced positions; see M1 for decided ones
- `capped` = 20k nodes, 60 cp; `full` = 120k, 0. `full` gives `hisChoices` → `[best]` (mate in one first), the old code's move with the
  old nodes, except m3's random draw.
- A mate in one is always played: `withMates` marks it from the rules, and `hisChoices` returns the quickest mate alone.
- Never an illegal or stale move: `searched` keeps only legal moves of `w.fen` with a finite expected score; work is per position.
- A move that hangs mate stays out of the window unless the best is already at the clamp (M1).
- The solo boss is unchanged (no app code in the diff besides the internal handbook's text). The bots' server fallback is unchanged
  (`groupNodes`, `botLoss`, the same draw of random numbers). Fair play is unchanged (`fair` still searches `groupNodes` on `fairplay-1`).
  His phase 1 server move is unchanged (no `nodes`, so `groupNodes`).

### 3. `moveGroups` moved to `judges.ts`: no behavior change
The function is byte-identical (diffed against main). `ENGINE_MOVES_MAX` is the same `ENGINE_SERVER.movesMax`. `engine.ts` now imports
from `judges.ts`, so it no longer pulls in `fairplay-deep` (accounts, fairplay). `fairplay-deep` imports it for its own use, and its
tests pass (in the 385).

### 4. The measurement
It runs the lobby's own `hisChoices` and `withMates` (`bosses/recluse-pick.ts`) and the engine server's own grouping
(`judges.ts` `moveGroups`). The engine setup matches the container: `ucinewgame` before each search, MultiPV the group's size,
`searchmoves`, 1 thread, 128 MB hash. Two gaps: its input carries `mate N` (m2), and it has no decided positions (M1). The reading is
fair, with about plus or minus 100 of noise (m2's last paragraph).

### 5. The second warm-up and the log lines
- **Engine cost:** `warmEngine` is one `GET /ping` to `engine-1` (no search), plus one extra alarm at `p.at`. The container is about
  to search anyway, so there is no added uptime. A fight in progress when this deploys (its record has no `warmed`) pings once more:
  harmless.
- **Player data:** the new lines carry seat ids (`p1`…), lobby codes, board numbers, move numbers and times, the same kind as today's
  `… left the match` line. There are no account ids, names or tokens (the reconnect secret is `token`, separate from the id). The added
  volume is one line per person's phase 2 move: about 160 a fight at most.

### 6. The 8 new tests
Each mutation and the tests it fails:
- `lost()` back to time only: the phase 1 lost-try test, the phase 2 lost-try test and the DO restart test fail.
- The constructor's wake removed: the DO restart test fails.
- The second warm removed: the warm test fails.
- His pick at window 0: the `hisChoices`/`pick` unit test fails.
- `nodes` left out of his request: the nodes test fails.
- The "capped by default" test fails whenever the settings change, by construction.

"His move online: one within his window" fails under none of these: it passes with the window's wiring removed (m1). The DO's `nodes`
and in-flight tracking are unguarded too (m1).
No existing test changed: the diff only adds tests, plus an optional `searching` on the `roomFight` helper. No guard test of Eric's
rules is touched.
