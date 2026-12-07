# Delta review: PR #1322, the review's fixes (abc763ee..da9ccffa)

Independent delta reviewer, read-only, effort xhigh, Dec 7. Brief: `notes/briefs/delta-review-recluse-slow-moves.md`. Head
`da9ccffa` (two commits: `0d7ba7ad`, the fixes; `da9ccffa`, the fixes note dropped from the branch).

**Verdict: MERGE**, once `check` and the e2e run pass on `da9ccffa`. When I finished, neither had started on it: the last runs were on
`abc763ee` (`check` passed, e2e passed). Every finding is fixed at its cause, and each fix has a test that fails without it (mutation
table below). `full` now matches the old code exactly. I found no blocker and no major. One minor finding is older than this PR and is
also in `full`: in a decided position, "the best alone" is the top of the first group of 8 moves, not Stockfish's overall best. It is a
follow-up, not part of this round. Three nits follow.

## How I checked
- Read `git diff abc763ee da9ccffa` (9 files) and the code around it: `recluse-pick.ts`, `recluse.ts` (`pick`, `searched`),
  `lobby-do.ts` (`phase2Searching`, `servePhase2`), `engine.ts` (`serverAllMovesAt`), `judges.ts` (`moveGroups`), `engine/server.mjs`
  (`searchLines`, the answer's order), `uci.ts` (`parseInfo`), and `pick` on main (`65ada89b`).
- `npm run typecheck` passes. `recluse-online.test.ts` (63) and `fairplay-deep.test.ts` (15) pass. Two other files that read
  `cpFromExpected` also pass: `core/test/party-move.test.ts` and `chess/test/held-safe.test.ts` (27).
- **Mutation checks** (local, never pushed): 12 mutations, each run against the whole `recluse-online.test.ts`.
- **Decided positions** (a throwaway script, deleted): his `capped` pick, using the engine server's grouping and `{ move, expected }`
  only at 20k nodes, compared with one MultiPV search of every move at 1M nodes (WebAssembly Stockfish, full network, 1 thread).

## Mutation table

| Mutation | Fails |
| --- | --- |
| A. M1 removed (`windowCp <= 0` only) | "a decided position …", "one choice of his … without a random number" |
| B. Won bound only | "a decided position …" |
| C. Lost bound only | both of A's tests |
| D. `>=` changed to `>` on the won bound | **none** (nit n1) |
| E. m3 removed (`at(hisChoices(…))`) | "one choice of his …" |
| F. m3's shortcut moved into the shared `at` | "one choice of his …" (its bot draw) |
| G. His window's wiring changed to 0 (`recluse.ts:676`) | "his move online: one within his window …" |
| H. His window's wiring set huge | "his move online …" plus three others |
| I. The DO's nodes changed to `groupNodes` (`lobby-do.ts:441`) | "the lobby's object restarted …" |
| J. `phase2Searching: () => false` | "a try of his still out on this object …" |
| K. `phase2Flying.add` removed | "a try of his still out on this object …" |
| L. `phase2Searching`'s queue arm removed (`lobby-do.ts:184`) | **none** (nit n2) |

## The brief's questions

### 1. Each finding is fixed at its cause, with a test: yes
- **M1:** the bounds are now one shared constant (`EXPECTED_DECIDED`), and `hisChoices` reads it (mutations A to C).
- **m1:** all three wiring points named in the review now have tests (G, I, J, K).
- **m3:** E and F.
- **m2:** `hisScores` now passes only `{ move, expected }` to `withMates`, as the engine server sends. `parseInfo` computes `expected` from
  the WDL line, as `server.mjs` does, so dropping `mate` (and `reply`) leaves exactly the server's input. The script has no test;
  typecheck covers it.
- **n1:** the re-export is gone. Typecheck would fail if anything still imported it.
- **n2:** it is in the PR body's "Left".

### 2. M1: correct, and nothing else changes behavior
- `cpFromExpected` clamps with `EXPECTED_DECIDED.won` and `.lost`, which are the same numbers as before (0.9994 and 0.0006). So every
  other reader gets identical values: the party pick (`scoring.ts:270`), held-safe (`runner-tools.ts:736`) and `boss-sim.ts`. Their
  tests pass. Fair play and the judge don't call it. `as const` only narrows the type.
- `hisChoices` returns the best alone when the best is at or past either bound, and the window otherwise. The test covers all-1.0,
  all-0.0, both bounds, a 0.6 case and 0.9993 against 0.9992. That last pair guards against a bound set too wide. Mates still come
  first, so a mate in one is always played.
- The engine server's scores come in steps of 0.0005, so the only scores past the bounds are 0.9995 and 1.0, or 0.0005 and 0. Just
  below the top, 0.999 and 0.9985 are 110 cp apart, so only exact ties at 0.999 still mix, as the fixer's note says. These are moves the
  WDL model rates the same. A move that allows mate in one scores 0.0, so it stays out of any window whose best is off the clamp.

### 3. m3: the fixer's call is right, and `full` is now the old code exactly
- Main's `pick` drew a random number for a bot even when only one move was near the best
  (`near[Math.min(…, Math.floor(rng() * near.length))]`). A shortcut inside the shared `at` would skip that draw and shift every later
  draw in the fight. Mutation F shows the test catches that.
- At `full` (120k nodes, which equals `groupNodes`; window 0), `hisChoices` returns either the quickest mate or the best. Both use the
  same `reduce` as main's `pick`, with the strict `>` that keeps the first of equal scores, and neither draws a random number. `searched`
  passes `withMates(w.fen, ok)` as main did (`recluse.ts:642` on main). So at `full`, his move, his nodes and the lobby's later draws all
  match main's.

### 4. What the fixes could break, and the changed checks
- Nothing found. The new DO test sets its own mock answer and restores it in `finally` (`mockImplementation(engineMock.none)`).
  `mockClear` runs at the start of each test that reads the calls. `hisSearches` filters on pool `recluse`, and bots search on `match`.
- **Changed checks:** three old `expect`s were rewritten, and none was weakened:
  - "his move online": either of the two moves → exactly `legal[1]`, with the lobby's random numbers at 0.99. This works because
    `rng: () => lobby.rng()` reads the field each time (`lobby.ts:1075`).
  - The restart test's `alarmAt` and `tries ≥ 2` checks are unchanged; their setup moved into the `restarted` helper, and the test now
    also checks the nodes.
  - Three tests are new.
- No guard test of Eric's rules changed. `recluse-online.test.ts` is not among the 20 test files `docs/rules/eric.md` names.

## Minor

### m1. In a decided position, "the best alone" is the first group's best, not Stockfish's overall best (older than this PR, also in `full`)
`packages/server/src/bosses/recluse-pick.ts:22-24` (the comment says "Stockfish's own first"); `reports/recluse-strength.md:27` ("he
now plays the best move alone").

The engine server searches the legal moves in groups of 8 (`ENGINE_SERVER.movesMax`), in chess.js's order, and sends only expected
scores. When the top score is shared across groups, the strict `>` keeps the first group's MultiPV top. Measured with his capped pick:

| Position (black, his side) | Legal / groups | He plays | Overall best at 1M nodes |
| --- | --- | --- | --- |
| Up a queen, middlegame | 41 / 6 | c8e6, +980 cp (rank 8) | d5d4, +1056 cp (group 5) |
| Up a rook, endgame | 20 / 3 | a2a1, mate (withMates) | the same |
| K+R v K | 22 / 3 | e5f4, mate in 5 | the same distance (group 1) |
| K+Q v K | 30 / 4 | d5d6, mate in 6 (rank 23) | d5a2, mate in 4 (group 3) |
| Down a queen, middlegame | 40 / 5 | c8g4, −800 cp (rank 1) | the same |

- **The failing case:** a slower conversion, such as mate in 6 instead of 4. He hangs nothing and keeps mating, so M1's failure (a
  random move, pieces given away, a walk into mate) is gone. This is how `full` and the code before Dec 7 behave, so it is not a
  regression.
- **Fix (a follow-up, only if a playtest shows slow conversions):** the engine server sends `mate` or `cp` along with `expected` (a
  change to the protocol and the container). Or, in a decided position whose top score is shared across groups, run one more search over
  the tied moves when there are 8 or fewer. For now, reword the comment and the report: "the first group's best".

## Nits
- **n1.** Changing `>=` to `>` (or `<=` to `<`) at the bounds fails no test (mutation D). The server never sends exactly 0.9994 or
  0.0006, so behavior can't differ today. A test with the best at exactly `EXPECTED_DECIDED.won` and a second move at 0.9993 would pin
  it.
- **n2.** `phase2Searching`'s queue arm (`lobby-do.ts:184`, `this.phase2Queue.some(…)`) is still unguarded (mutation L). The review's
  m1 named the in-flight set and its `add`, and both are now tested. The queue arm matters only if a core runs between the push and the
  drain, which (per the review) has only storage awaits behind the input gate. An optional test.
- **n3.** `docs/areas/bosses.md:427` is hard to read: "in a decided position, the best at that curve's flat ends (`EXPECTED_DECIDED`),
  the best alone, as `full`". Suggested: "in a decided position (the best at that curve's flat ends, `EXPECTED_DECIDED`), the best
  alone, as `full`".
