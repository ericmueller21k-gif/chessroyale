1 v 1 fair play: opening theory is never evidence (brief `notes/briefs/duel-detection-theory.md`). FULL lane, on top of #1127 (merged in at its review's fixes, 5e0cd47a).

**Honest players, held out** (per 1,000 reviewed within 30 games, 95% range; two draws pooled, 1,200 held-out people a kind; paired against the same run counting from the book, `DUEL_NOTHEORY=1`, in brackets; both on GitHub's runners):
- Engine-checked preparation (8 moves after the book: masters' lines while the game is in theory, then the engine's): **1500 756 (731 to 779) [870]; 2100 445 (417 to 473) [697]; 2600 39.2 (29.6 to 51.7) [112.5]**.
- Steady 1500 to 2100, settled and new: **5.5 (3.9 to 7.7) [4.8]**. Improving 1300 to 1800: 27.5 [28.3]; 1500 to 1800: 41.7 [40.8]; returning 1800 on 1400: 45.8 [45.0]; seeded 2000 at 2100: 2.5 [2.5].
- Past Maia's range, 2400 to 2900: 0.8 to 7.5 [0.8 to 8.3]; new accounts seeded high: 9.2 to 16.7 [8.3 to 15.8]. Every other honest row is within its range of the paired run.
- The prep rows stay high because real online games leave theory early: of 337,000 rated Lichess games, at 2100 only 22% are still in theory past the book and 7.6% at 12 plies, and the prep kind's walks down masters' lines lose theory 1.4 of its 8 moves in. Its other moves are engine-perfect in positions few people reach, which no opening set can tell from an engine's.

**Engine users** (paired): in range unchanged (after game 1 within a point: 1200 57%, 1500 49%, 1800 35%, 2100 21%; within 5, 98 to 100%). Past the range within 5: 2400 76% [79%], 2500 72% [76%], 2600 58% [65%], 2700 43% [49%]; within 10: 99, 98, 95, 88% [100, 99, 97, 91%]. The sim skips the bank's own positions as theory, and those carry evidence that real theory moves wouldn't, so this is likely smaller in real games.

**What changed**
1. The theory set (`chess/src/theory-data.ts`, read by `theory.ts`): every Lichess masters position reached by moves of 500+ games (10,187; crawled best-first from the explorer by `scripts/build-theory.ts`, about 2 requests a second, cached and not committed) and every position along our named openings (7,863), 14,887 in all, as sorted 32-bit hashes, 72 KB. The bar comes from the data: from 3,000 games down to 500, the share of 2100 games in theory at 12 plies goes only from 5% to 8%.
2. A move counts as theory when it moves into a known position and every move before it did too. The move that leaves the set counts (a novelty is where prep starts), and so does everything after it, even a move back into a known position. The 8-ply book is still never counted.
3. `duelJudgePlies` starts at `duelCountFrom` (the later of the book and theory's end), so devices, our residents' program and the deep check never score a theory ply. Sides stored before this change are read without theory plies.
4. Repeats (a player's own position-and-move again) aren't built. On real players, their own earlier games carry a game past theory 0.01 to 0.21 moves, and 0.1% to 3.8% of their 8 moves after the book repeat. Paired in the sim, the prep kind moves only 756 → 748, 445 → 423 and 39 → 35.
5. Positions Lichess's rated players reach often: their explorer needs a token (401). From the open database, they took held-out 2100 games only 0.2 plies further, so they aren't shipped.
6. Sim: each game's theory exit is drawn from real games near the rating (`theory-real.ts` → `packages/sim/data/theory-real.json`, counts only). The prep kind walks masters' lines against real opponents, and a 1500 prep kind is added. Every career draws from its own stream, so `SHARD=i/N` plays any slice of the careers exactly as one box does and `DUEL_MERGE` joins the shards into the same report (checked locally: identical). The temporary workflow that ran it is removed.

**Player-visible:** nothing. **Stored data:** no schema change; old sides are read without theory plies.
**Checks changed:** new chess `theory.test.ts` (set, a game scored from the move leaving theory, no way back in, book still skipped); server `fairplay-duel-detection.test.ts` + one test (theory plies never asked for nor read back); e2e `fairplay.spec.ts`: the two-engines game now leaves theory with White's 5th move (Ke2), so 2 plies a side are still scored (the old Giuoco Pianissimo was all theory); `e2e/areas.json` + an opening-theory area (fairplay, ranked-1v1 specs). No check removed.
**Proved:** typecheck; chess, core and server duel tests (130); `e2e/fairplay.spec.ts` (8 passed, 3 skipped) on the merged code; the paired pooled runs and a repeats run on GitHub's runners (20 runners × 4 shards a run, a few minutes each). The worker bundle is 3.08 MB (822 KB gzipped) with the set; the app's bundle leaves it out.
**Eric:** nothing needed. The open question is the director's: the prep stress row (8 engine moves past the book in every game) may overstate real preparation.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvRbcncHqbkVok99SF
