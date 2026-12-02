# Delta review: #1157's fix round (f712fdc..516ab5c, head 4da7da3f)

Read-only, full lane. At 4da7da3f `npm run typecheck` passes and the touched tests pass (anticheat, all of it; server
`fairplay-duel-detection`, `fairplay-duel`, `residents-human`: 187 tests). No sim run: the cases below are unit and server probes.

**Verdict: no must.** Every finding is closed by a test that fails without its fix, apart from S4's 350+ cut, which hasn't landed.
S2's anchoring holds for every player pooled with a 1 v 1 record: winning in the pool no longer moves their review level. Two things
remain. A player pooled before their first ranked 1 v 1 game is still anchored against the live rating (S1 below). The pool sim's
steep-improver numbers are counted right, but the decision reads them as more than they show (S2 below).

## Each finding, reverted alone

Each fix was reverted on its own and the named tests run.

| Finding | What was reverted | What fails |
| --- | --- | --- |
| S1 | The 400 for a deep read without `topPrices` (`fairplay-duel.ts:1025`) | "Fable's point 5" (detection) |
| S2 | `R` never stored (`fairplay-duel.ts:759`) | Both new pool tests (detection) |
| S2 | `readFrom` ignoring `record` (`duel-fairplay.ts:131`) | The anticheat S2 test and both pool tests |
| S3 | The live deviation in `duelReviewTop` (`duel-fairplay.ts:284`) | The S3 test |
| S5 | `humanWaitOf` without the top (`fairplay-duel.ts:567`) | "Fable's point 5" |
| S5 | Two in a row back to main's line, unanchored games only (`duel-fairplay.ts:883`) | The S5 test |
| N1 | `typeof g.top === "number"` dropped (`duel-fairplay.ts:1104`) | "a game anchored below who they are now" |
| N4 (R8) | `priced` ignoring the top's level (`fairplay-duel.ts:154`) | "Fable's point 5" |
| N4 (R9) | The hold ignoring the top's wait (`fairplay-duel.ts:1145`) | "Fable's point 5" |

N2's loop post has its test. N3 and N5 are text, and both read true to the code. S4: the steep kind is in the pool sim, the costs
are named and mixed speeds is an open item. The cut of the 103 real improvers by climb (350+ in 50 games) isn't on the branch at
4da7da3f; the PR body says it follows as a commit.

## The brief's questions

- **Can S2's anchoring be gamed (climb into the pool, win there, rating rises)?** Not with a record. A server probe pooled Ann after
  one game (record 1,662 ± 290, pool level 2,243) and raised her live rating 2,100 → 2,400 between pool games. Every game kept
  `R` = the record, was never anchored, and got no `T`. The anticheat test covers the other case: a game anchored at the pooling is
  read at the top of the pooled record whatever the live rating. Losing in the pool doesn't lower the top either. A climb before the
  pooling raises the top to the climbed record's; that is Fable's point 5's own call, and main's lock never read those games at all.
  Without a record it can still be gamed: S1 below.
- **Does it lock honest pooled players more?** Yes, by design, and the pool sim measured it. Every pool game is now read for the lock
  at the top of the pooled record. Main didn't read an anchored pool game for the lock at all, and f712fdc read it at the top of the
  live rating, which rose with their wins. The pool sim always read it this way, so its 0 of 15,888 honest players locked at 2 and
  1.5 times is the evidence. How far that reaches for steep climbers: S2 below.
- **Is "36.2 per 1,000 pooled, none locked" read right?** As a count, yes (19 of 525; the Wilson range checks out). As the steep
  kind's cost, no: S2 below.
- **Did anything new break?** Not found. Only `settleGame` sets `L`, `T` and `R`. `residentHuman` and `residentDeep` keep `R` through
  their spreads. An opponent's side gets no `R` (tested). The merge of main touched no fair-play file. The pool sim's new kind is drawn
  last and adds its own 525 players, so the other kinds keep theirs.

## Should

- **S1. A player pooled before their first ranked 1 v 1 game is still anchored against the live rating**
  (`fairplay-duel.ts:759`).
  - A pooling by the crowd or by a person, before any ranked 1 v 1 game, finds no `ranked_1v1` row, so `snap` is null. `settleGame`
    then deletes `R`, and the anchor's test and the review level read the live rating. This is the S2 shape from the first review.
  - Failing case (a server probe, the test file's helpers): `setCase(…, "pool", …, "crowd")` before any game, then pool games with
    the live rating raised between them. The first game sets the pool level at 2,200 (a new account: 1,500 + 2 × 350, no trail).
    At live 2,100, 2,200, 2,300 and 2,400 (deviation 60), `T` is 2,220, 2,320, 2,420 and then 2,500 past Maia's range (`Thi`), where
    only the bars past the range read it. `R` stays absent throughout.
  - The risk is small. They must climb from about 1,500 past 2,080 in the pool without reaching the lock at 2,200 first, and an
    engine on every move is locked long before that. A strong player using an engine lightly could do it.
  - Ask: keep a record for them too, the one their pool level was set from. That means either a column on the pool row set with the
    level, or, with no schema change, `R = [level − rdTimes × minRd, minRd]`. That record's settled top is the pool level, so their
    pool games are never anchored and both reads take the pool level. (Their level is never anchored anyway, since they have no
    trail.) Add a server test: pooled by the crowd before any game, the live rating raised, `T` stays absent. Until then, the
    decision's "the sim's lock numbers are now the server's rule" (line 50) holds only for players pooled with a record. The sim has
    no other kind.
- **S2. The steep kind's pool numbers are a 21-day floor, and "none locked" rests on 19 players** (decision lines 60–63, the PR
  body's "Numbers").
  - **The horizon.** The pool sim runs 21 days at a median of 2 games a day. By the sim's games-a-day model, the median steep
    improver plays about 42 games there, and about 1 in 10 reaches 100. In the 1 v 1 sim the same kind is reviewed 16.3 per 1,000 within 10 games and 590 within 100, because
    its reviews come once the rating trails the climb.
  - **The comparison.** Against the 1 v 1 sim, the pool sim reads steady players 2.7 times lower (67 → 25.2; real games' length,
    theory skipped). It reads the 300-point improvers 13 times lower (454 for 300 over 100 games there, 33.8 for 300 over 60
    here) and the steep kind 16 times lower (590 → 36.2).
    The gap beyond the steady kind's is the horizon. So 36.2 is a floor. On the pool sim's play the kind's rate over a career is
    nearer 590 ÷ 2.7 ≈ 220 per 1,000, as a rough estimate (a 1 v 1 review pools them).
  - **"None locked."** It's 0 of 19 pooled, and 13 of them were still pooled at day 21. On its own that only bounds the lock below
    about 1 in 6 of those pooled (the rule of three). The lock's real evidence is the population's: 0 of 15,888 at 1.5 and 2 times.
    The closest honest kind is the returning players: 61 pooled, playing up to about 280 points above a fixed top, none locked.
  - **What S2 changes for them.** The top is now fixed at the pooled record, but a steep climber pooled mid-climb keeps improving
    in the pool (they scored 73% there). The release reads them at the anchored level below that top. Before the fix round the top
    followed their wins. So a pooled steep climber can stay pooled long past 21 days, the gap widening to the climb's end, and each
    new game reads the lock's window again. The sim doesn't see those stays.
  - Ask: the decision, the report and the PR body should call 36.2 a 21-day floor for that kind and give the 1 v 1 sim's 590 within
    100 games as its rate. They should rest "none locked" on the population's numbers, and drop the side-by-side with 33.8 and 25.2.
    The director's call: one pool-sim batch run long enough for the steep kind to reach 100 games (about 60 days) before leaning on
    "none locked" for them.
- **S3. S4's 350+ cut of the real improvers hasn't landed.** Whether to merge before it or with it as a follow-up is the director's
  call.

## Nits

- **N1** In the decision, the "Calls made here" paragraph (line 35) still says the server anchors a pool game against the live
  rating and leaves that as an open item. The fix round's S2, further down, says the opposite.
- **N2** The decision's line 67 says "1.5 times was not rerun". The fix round's run gives 0 of 15,888 at 1.5 times (the report's
  line 60, the PR body).
- **N3** On the case page (`admin.ts:999`, `fairplay-duel.ts:1343`), a pool game's review level is called "the top of their rating",
  but it is the top of their record when pooled, which can sit far below the rating the page shows. Say "when pooled" where the input
  has a `record`. Before the top's prices come, the page shows "engine share p 0% there over 0 moves priced", which reads as clean.
  Say "not priced there yet" when `rev.moves` is 0.

## The probe for S1

It goes in `fairplay-duel-detection.test.ts`'s pool `describe`, using its helpers. It wasn't committed.

```ts
it("pooled by the crowd before any ranked 1 v 1 game, then winning in the pool: never anchored by the live rating", async () => {
  const s = await setup();
  await setCase(s.sql, s.ann.id, "pool", "detection", "level ban: 50 v 50, a test", T0, null, "crowd");
  expect((await poolRow(s.sql, s.ann.id))?.snap).toBeNull();
  for (let k = 0; k < 5; k++) {
    const id = await poolGame(s, 60 + k, T0 + (k + 1) * 10 * MIN, "human");
    expect((await side(s.sql, id, "w")).T).toBeUndefined(); // fails at k = 1: T 2220, then 2320, 2420, 2500 (Thi)
    await s.sql.run("UPDATE ranked_1v1 SET rating = ?, rd = 60 WHERE user_id = ?", 2100 + 100 * k, s.ann.id);
  }
});
```
