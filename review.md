# Review: PR #1215, "legalMoves from chess.js's internal generator" (Dec 3, 2026)

Branch `claude/duel-detection-cost` at `9a8a6542`. Read-only, high effort. The probe and its output are on this branch
(`probe-1215.ts`, `probe-output.txt`; run from `packages/chess` with `npx tsx probe-1215.ts`).

## Verdict: SHIP

The new `legalMoves` gives exactly the same moves in the same order as the old public-API expression. This holds by
construction, and the probe confirms it on 59,275 positions with no mismatch. Two nits below; neither blocks.

## 1. The same moves, in every case

**Why it holds by construction.** In chess.js 1.4.0, the public `moves({ verbose: true })` is
`this._moves({ square, piece }).map((move) => new Move(this, move))` (`node_modules/chess.js/dist/esm/chess.js:2346`).
With `square` and `piece` undefined, that is the same call as `_moves({ legal: true })` (`legal` defaults to true, line
2354). So the new path reads the same array the old path wrapped, one to one. `Move` never filters or reorders. Its
`from` and `to` come from `algebraic()`, which is `"abcdefgh"[sq & 15] + "87654321"[sq >> 4]` and matches `square()` in
`rules.ts:39`. Its `promotion` is the internal move's lowercase piece letter, the same letter `uciOf` appends. Both
paths build `new Chess(fen)`, so an invalid FEN throws the same error either way.

**Probe** (`probe-1215.ts`): for each position it compares `legalMoves(fen)` with
`new Chess(fen).moves({ verbose: true }).map(from+to+promotion)` as JSON (set and order):

| Source | Positions |
|---|---|
| Hand-made: castling both sides, empty back rank, through check (f1, d1), into check, while in check, b1 attacked (O-O-O still legal), rights claimed with the rook missing or a piece between, one side's rights only; en passant (simple, both sides, horizontal pin, diagonal pin, answering a check, a discovered-check pin, black, ep square set with no capture); promotions (both colors, all four pieces, with capture, with check, capture only, pinned promoter); check, double check (two kinds), mate, two stalemates; the six standard perft positions | 38 |
| Castling rights lost by play (rooks moved away and back; a rook captured on its home square) | 5 |
| 120 random games of up to 400 plies (seed 1215) | 40,944 |
| Every opening-book line in `data/openings.json`, every ply | 10,180 |
| 30 Squads boards played through `newSquadsBoard`/`playOnBoard`, `squadsLegalMoves` vs the old expression | 8,113 |
| **Total** | **59,275, 0 mismatches** |

Coverage counted across those positions: 1,345 with kingside castling available, 190 queenside, 77 with en passant,
1,391 with a promotion, 191 with a promotion by capture, 2,389 in check, 10 mates and 8 stalemates.

Perft through the new `legalMoves` and `applyMove` matches the published counts: start d3 8,902; Kiwipete d2 2,039;
position 3 d4 43,238; position 4 d3 9,467; position 5 d2 1,486; position 6 d2 2,079.

Chess960 still goes through `legalMoves960`, which this PR leaves alone. The Squads helpers moved from
`squads/board.ts` into `rules.ts` without changing a character of logic (`allowsMateInOne` still uses `internals`). The
PR's two changed test files pass here (63 tests).

**Speed** (2,000 random positions, this container): 88 ms new against 2,529 ms old, about 29 times faster. That fits
the PR's 285 → 30 ms post.

## 2. Leaning on chess.js internals

- **Version:** `"chess.js": "^1.4.0"` (root, `packages/chess`, `packages/maia-worker`). The lockfile pins 1.4.0, and
  CI installs with `npm ci`, so the version only changes through a lockfile change, and a lockfile change runs the
  unit tests.
- **What the guard catches:** `rules.test.ts:28` compares the fast path with the public API on 7 fixed positions and
  about 1,000 random ones. A bump that changed `_moves` behavior fails it. That covers a different default for
  `legal`, `from` and `to` no longer 0x88 numbers (they would turn into garbage UCI), promotion written another way,
  and a different order.
- **Bundling:** nothing in the repo mangles property names (no `mangleProps` or `mangle:` in any config), so the app
  build keeps `_moves`, `_makeMove` and `_undoMove` as they are.

**Nit A: losing the fast path would go unnoticed** (`rules.ts:35`, `rules.ts:46`, `rules.test.ts:28`). If a chess.js
release renamed `_moves` or made it an ES `#private` field, `internals()` would return null, and `movesOf` would quietly
use the public API. Correctness would hold, but the speed-up (the point of the PR) would vanish. The guard would still
pass, because it would compare the public API with itself. The comment at `rules.ts:23` says such a change "fails
loudly", which is only true for changed behavior, not for a removed method. The fix is one line in the guard test:
`expect(internals(new Chess())).not.toBeNull()`. The Squads guard never had this line either, so the gap is not new.

## 3. Move order

The order is the same because it is the same generator. The probe compares ordered arrays, so the bots' index-based
picks, `randomLegalMove`, the opening book (replayed ply by ply above) and replays all see the same list. The 56 fair-play
test databases coming out identical (from the PR body) agrees with this.

## Nits

- **A (above):** assert the fast path is live in `rules.test.ts`.
- **B:** `internals`, `Internals`, `InternalMove`, `movesOf` and `uciOf` are now exported from `@chessroyale/chess`
  through `export * from "./rules.ts"`. This is harmless, but they become part of the package's surface. A comment
  ("for squads/board.ts; not for app code") or a separate internal module would keep the rest of the app from reaching
  for them.

## Lane

The director's call stands: targeted, plus the full e2e run, because `rules.ts` is a shared foundation. When I looked,
CI on `9a8a6542` was still running (`chess (1)` in progress, e2e shards queued).
