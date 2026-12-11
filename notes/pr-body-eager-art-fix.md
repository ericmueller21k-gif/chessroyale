## Fix round (the review's three findings): addendum for PR #1369

Commits 7028eec8, 24df52b7, 78d7656d on claude/eager-art, plain commits on top of c11b13e5.

**1. One part a warm-up step.** `artSteps` now makes each animation in one step, which then hands back one step for each part it draws
that this character hasn't had yet (`sprite.ts partSteps`). `prewarmAnims` takes steps that return more steps (`WarmStep`), so its 4 ms
slices can split them. No step paints more than one part, and a part is what main painted in one go on first draw or in `prewarmSprite`.
Moo's drip is unchanged: his auras are now about 3-4 ms each on a fast core, each a step of its own, and the drip still draws his heavy
frames 200 ms apart. Longest step, fast core (Node, the battle's list: figure, bar, power effects):

| Boss | Before: step / >16 ms / >50 ms | After: step / >16 ms / >50 ms |
|---|---|---|
| Folio | entrance 187-271 ms / 8 / 7 | one wing part 27-36 ms / 26 / 0 |
| Ginger | superice.grow 118 ms / 2 / 1 | making his idle 20 ms (largest part 13-22) / 1 / 0 |
| Sawyer | idle 71-90 ms / 4-6 / 1-2 | one tail part 11-12 ms / 0 / 0 |
| Moo | flurry 49 ms / 11-14 / 0 | making his idle 25 ms (largest aura 4.3) / 1 / 0 |

(Making an animation is the same step main had. Hollow, Tiger, Big Boy: 20-26 ms before, 5 / 26 (his idle made) / 5.6 ms after.)

**2. The lazy-art test checks paint directly.** Besides the 2,000 steps, it now fails on any `paint.ts` pixel buffer made at import
(`canvas`, `fromGrid`, `flame`) and any loop that turns over 200 times in one call (a hand-painted part turns once per pixel; the
busiest table, Don Dough's timers, turns 155). Before the fixes it failed on SMOCK and on three paints the step count missed:
`effects/ginger.ts: paint.ts canvas x1` (the ice bolt's glow), `tower-shopkeeper.ts` and `sidekicks/towerclerk.ts` (their shadows),
`sidekicks/smudgykeeper.ts: a loop of its own turns 285 times`. All four are now made on first use.

**3. Paints no warm-up covered.** A new `BossUi.warm` hook adds a boss's other drawings to the warm-up, both in the battle and on the
Boss raid screen (`prewarmBoss`): Dash's is Tick's still and `dashRun()`, and Timber's is the foreman's still. The battle's warm-up also
makes the God King's animations and parts and `KING_TIP` (18 ms in all, longest step 4.7 ms). Caveat: Tick's and the foreman's stills
are drawn in the battle's first render, so the battle's own warm-up comes too late for them. They are warm only when the boss was
picked on the Boss raid screen. A raid or random pick still paints them on first render, under the solo loading step, as the review
expected.

**Checks:** pixel-identical (art-hash, c11b13e5 against now, forward and reverse: 2,270 animations unchanged; the only changed key is
the renamed `paintAnim` export, now `partSteps`). Typecheck; the 20 boss, lazy, Dash and Timber unit files (319 tests), dash-wired, the
boss kit, sprite-cues. CI on 78d7656d: `check` and the e2e run (all 15 shards) green, no flaky test. `frames:boss` Folio: the same six-frame timeline as the author's, no page errors. Changed checks:
`lazy-art-paint.test.ts`, under 2,000 steps → also no paint.ts canvas and no loop over 200 turns at import. Lane: boss.
