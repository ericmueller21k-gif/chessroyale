# Review: #1131, 1 v 1 opening theory is never evidence (head bacb7c5a)

Read-only, full lane. **Verdict: no blocker.** Three low findings and two nits; 1 to 3 fit in this PR or a quick follow-up.

## Findings

1. **Low: a hash collision gives one free move past the book.** `packages/chess/src/theory.ts:18` (and `build-theory.ts` `pack`).
   I walked every position reachable from the start through set members: 502,594 lookups, 14,886 positions (every hash in the set
   but the start). Three positions outside theory hash into the set (1.7 expected). Two are inside the 8-ply book and change nothing.
   One doesn't: after 1.c4 c5 2.g3 Nc6 3.Nc3 g6 4.Bg2 Bg7 5.Nf3 e6 6.O-O Nge7 **7.Ne5**, the position collides with the named
   French line 1.d4 d5 2.e4 e6 3.Nc3 dxe4 4.Nxe4 Nd7 5.Nf3. Masters never play 7.Ne5 there (explorer: 1,572 games, d3 763, e3 382,
   none Ne5), yet `theoryPlies` returns 13, so White's 7th (ply 12) is never scored. That's one ply in one line, and anyone can find
   it in the public repo. It doesn't hide an engine. **Fix:** in `pack`, walk that same closure and change the FNV offset basis until no
   reached position outside the set hits, then store the basis in `THEORY_DATA` (the set stays 72 KB). Or widen the hashes to about 48 bits.
2. **Low: the masters part can't be rebuilt from the repo.** `packages/chess/scripts/build-theory.ts:52`, `.gitignore`. It
   comes only from the uncommitted cache, and the masters database grows every month with no `until` pinned. `pack` with no argument
   packs at 100, not the shipped 500. A rebuild later gives a different set, and nobody can check the shipped 10,187. The named part
   does rebuild exactly: I recomputed all 7,863 from the TSVs, and every one is in the set. **Fix:** add `&until=<year>` and record it, commit the
   10,187 masters keys (about 600 KB, or gzipped), and default `pack` to 500. Two nits: the header says about 3 requests a second and the
   note says 2, and the `.gitignore` comment names `data/theory.json`.
3. **Low: old sides waiting for missing numbers still count theory plies.** `packages/server/src/fairplay-duel.ts:449`. Take a side
   settled before the deploy whose `n.missing` includes theory plies. `missingOf` now lists only the plies outside theory. Once our
   program fills those, `n.missing - add.length` stays above 0, so `want` never clears and the side takes a deep read it doesn't need.
   It holds a slot in the 100-row late scan until then. This is pre-launch and passes once the deep check reads the side. **Fix:**
   `const missing = wanted.size - add.length;`. Related: stored levels aren't worked out again at the deploy. A player raised by
   theory plies stays raised until their next settled game, while the case page now hides those plies. One admin relevel pass
   (`admin.ts:645`) after the deploy covers it.
4. **Nit: the window can move past the old cap.** `packages/chess/src/duel/judge.ts:47`. The cap is a count (160) from a later start, so a
   game longer than about 168 plies now scores up to (theory − 8) late plies that weren't scored before. This is the only place an
   honest ply is newly counted. Decided endgames are skipped anyway. **Fix:** count the 160 from the book as before and leave the theory plies out of the list, or accept it.
5. **Nit: two pairs of sim streams overlap.** `packages/sim/scripts/fairplay-duel-sim.ts:86`. The seed is `seed + shapeIndex`, so at
   every index (1201, short) plays the same stream as (1202, long), and (1201, mix) the same as (1202, short). The short and mix
   tables are then correlated with other tables. Pairing is unaffected. **Fix:** `Math.imul(seed, K1) ^ Math.imul(shape + 1, K3) ^ Math.imul(idx + 1, K2)`.

## The brief's four questions

- **Hiding behind theory:** none beyond finding 1. A game is in theory only while every position from the start is in the set, and
  one step out ends it for good (tested, and the walk agrees). A different move order stays in theory only through known positions.
  The walk has 17,557 member edges among 14,886 positions, so about 2,670 edges are move-order variants. Each one leads into a
  position masters reach 500 or more times, or a named line. Either player leaving theory starts the count for both. Collision odds:
  one in 288,505 a lookup (the comment is right). Only the lookup where a game leaves theory matters, and with finding 1 fixed none
  hits. The deepest theory is 52 plies, a Najdorf English Attack forced draw: 531 master games, 505 of them drawn (checked on the
  explorer). A game that ends in theory gets no check, as a game that ended inside the book got none before.
- **Honest players:** everyone uses one list. Devices get the plies of the server's `judgeRequest` (the app imports only
  `duelJudgeJob`, `duelJudgeVersion` and `duelPositions`). Our program gets `residentsJudgeList`, the deep check `deepPlies` and
  late numbers `missingOf`, and all of them come from `duelJudgePlies`. Numbers that devices asked before the deploy send for
  theory plies are dropped by `takeNumbers`' `wanted`. Old sides' `m`, `dm` and legacy `moves` are filtered, and the lie counts
  (`x`) stay, which is right. Nothing honest is newly counted except in nit 4. The sim's paired 4.8 → 5.5 for held-out steady
  players comes from removing the bank's honest moves (the stand-in the PR names for engine users), not from new plies.
- **Sharding:** in a small run (4 players, 6 games, both draws), one box against 3 shards merged gave the same report: 0 lines
  differ and 0 scorings were redone. Each career has its own stream and scoring draws nothing. `countFrom` draws both values before
  `DUEL_NOTHEORY` or `DUEL_REPEATS` decide anything, and the theory skip comes after the picks, so the paired runs play the same
  moves. The engine users' 3 to 7 points lost past Maia's range within 5 games: I agree it's the bank positions standing in for
  theory, though the sim can't prove it.
- **Build and shipping:** the crawl keeps the explorer's limits: one request at a time, a 250 ms pause, and a full minute after a 429. The
  set is in the server bundle (esbuild of `packages/server/src/index.ts`) and missing from a vite build of the app. Our program
  never needs it. Reproducibility is finding 2.

**Ran:** `theory.test.ts` and `fairplay-duel-detection.test.ts`, 35 of 35 pass; the closure walk; the shard merge; two explorer queries.
