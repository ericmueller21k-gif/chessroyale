1 v 1 fair play: opening theory is never evidence (brief `notes/briefs/duel-detection-theory.md`). FULL lane, on top of #1127.

**Numbers pending:** the sim numbers below were run before #1127's review fixes were merged in (S2's in-range deep read changes the prep rows). The pooled, paired rerun on the merged code replaces them.

**Honest players, held out** (per 1,000 reviewed within 30 games, 95% range; one run, seed 1201, paired with the same run counting from the book, `DUEL_NOTHEORY=1`, in brackets):
- Engine-checked preparation (8 moves after the book: masters' lines while the game is in theory, then the engine's): **1500 783 (749 to 814) [885]; 2100 580 (540 to 619) [795]; 2600 31.7 (20.4 to 48.9) [90.0]**.
- Steady 1500 to 2100, settled and new: **10.3 (7.3 to 14.6) [9.7]**. Improving 1300 to 1800: 35.0 [33.3]; 1500 to 1800: 60.0 [60.0]; returning 1800 on 1400: 95.0 [93.3]; seeded 2000 at 2100: 10.0 [10.0].
- Past Maia's range, 2400 to 2900: 1.7 to 5.0 [3.3 to 6.7]; new accounts seeded high: 13.3 to 15.0 [8.3 to 15.0]. Every other honest row is within its range of the paired run.
- The prep rows stay high because real online games leave theory early: of 337,000 rated Lichess games, at 2100 only 22% are still in theory past the book and 7.6% at 12 plies, and the prep kind's walks down masters' lines lose theory 1.4 of its 8 moves in. Its other moves are engine-perfect in positions few people reach, which no opening set can tell from an engine's.

**Engine users** (paired): in range unchanged (after game 1: 1200 60%, 1500 43%, 1800 42% [43%], 2100 18% [21%]; within 5, 98 to 100%). Past the range within 5: 2400 73% [74%], 2500 61% [68%], 2600 51% [57%], 2700 43% [50%]; within 10: 100, 96, 89, 85% [100, 97, 92, 88%]. The sim skips the bank's own positions as theory, and those carry evidence that real theory moves wouldn't, so this is likely smaller in real games.

**What changed**
1. The theory set (`chess/src/theory-data.ts`, read by `theory.ts`): every Lichess masters position reached by moves of 500+ games (10,187; crawled best-first from the explorer by `scripts/build-theory.ts`, about 2 requests a second, cached and not committed) and every position along our named openings (7,863), 14,887 in all, as sorted 32-bit hashes, 72 KB. The bar comes from the data: from 3,000 games down to 500, the share of 2100 games in theory at 12 plies goes only from 5% to 8%.
2. A move counts as theory when it moves into a known position and every move before it did too. The move that leaves the set counts (a novelty is where prep starts), and so does everything after it, even a move back into a known position. The 8-ply book is still never counted.
3. `duelJudgePlies` starts at `duelCountFrom` (the later of the book and theory's end), so devices, our residents' program and the deep check never score a theory ply. Sides stored before this change are read without theory plies.
4. Repeats (a player's own position-and-move again) aren't built. On real players, their own earlier games carry a game past theory 0.01 to 0.21 moves, and 0.1% to 3.8% of their 8 moves after the book repeat. Paired in the sim, prep moves only 803 → 793, 590 → 568 and 37 → 35.
5. Positions Lichess's rated players reach often: their explorer needs a token (401). From the open database, they took held-out 2100 games only 0.2 plies further, so they aren't shipped.
6. Sim: each game's theory exit is drawn from real games near the rating (`theory-real.ts` → `packages/sim/data/theory-real.json`, counts only). The prep kind walks masters' lines against real opponents and a 1500 prep kind is added. Every ply's picks are drawn either way, so `DUEL_NOTHEORY=1` pairs exactly. `DUEL_ROWS=1` prints a grouped run's rows.

**Player-visible:** nothing. **Stored data:** no schema change; old sides are read without theory plies.
**Checks changed:** new chess `theory.test.ts` (set, a game scored from the move leaving theory, no way back in, book still skipped); server `fairplay-duel-detection.test.ts` + one test (theory plies never asked for nor read back); e2e `fairplay.spec.ts`: the two-engines game now leaves theory with White's 5th move (Ke2), so 2 plies a side are still scored (the old Giuoco Pianissimo was all theory); `e2e/areas.json` + an opening-theory area (fairplay, ranked-1v1 specs). No check removed.
**Proved:** typecheck; chess, core and server duel tests; `e2e/fairplay.spec.ts` (8 passed, 3 skipped); one full sim run plus its paired theory-off run (about 30 min each) and a paired repeats pair on the prep groups. The worker bundle is 3.08 MB (822 KB gzipped) with the set; the app's bundle leaves it out.
**Eric:** nothing needed. The open question is the director's: the prep stress row (8 engine moves past the book in every game) may overstate real preparation.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvRbcncHqbkVok99SF
