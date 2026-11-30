**What changed** (boss lane; decision `docs/decisions/2026-11-30-boss-aliases.md`)
- Every caller of the runner's step aliases (21 test files in chess, server and app, plus boss-sim) now reaches its step through the
  step API (`nextStep`, `playStep`, `applyStep`, `startStep`): his sheet's order, `asBoss`, `stepDone`, the due check. New
  `packages/chess/test/steps-lib.ts` (`dueKind`, `playDue`, `landDue`, `startLightsOut`, `momentOf`): a test fails if another kind is due.
- 31 aliases deleted, with `playKind`/`applyKind`. **Hollow's six stay** (`lightsOutDue`, `startLightsOut`, `finishLightsOut`, `darkForcedDue`,
  `playDarkForced`, `applyDarkForced`): every test in `hollow-bulbs.test.ts` is a guard in `docs/rules/eric.md` ("Solo against Hollow"),
  which calls them. Moving that file needs Eric's OK, so it isn't touched here.
- boss-sim lands its measured steps with `applyStep`; it logs the Slam's loss and the watering's gain from its own pick, not the state.

**Player-visible:** none.
**Tests whose setup changed (old → new); no expectation loosened, the count kept or raised in every file:**
- Every file: `x.fooDue()` → `dueKind(x)` is `"foo"` (true) or null (false), so it also proves the step is first due on his sheet;
  `playFoo` / `applyFoo` / `finishFoo` → `playDue` / `landDue`.
- carrots, "the usual meter and warning": `hopDue()` false with the cast due → the cast lands, his turn ends, no hop.
- carrots "the admins' trigger", hopper "a push it can't bounce", dash "N of 6 back": `carrotDue()`/`rushDue()` false while
  another step is due → the step due isn't the cast or the Rush. Both are first on their sheet, so this is the same check.
- A second answer to a landed step (dash's Rush, Lights out's verdict, Hollow's extra move, hopper ×3, carrots in check): the alias
  handed back the first verdict or null → `applyStep` returns null, and the stored verdict is checked unchanged.
- turf, Double hop: `extraMoveKind()` before landing → the landed step's moment (`momentOf`): `"doubleHop"`.
- maia-bosses: 7 hand-written step branches → one loop over his sheet, as the kit's: every step is checked "Maia not asked", even ones
  the old loop skipped. The hippo gardener's trigger once, at move 20, as Chub & Chirp's (pulled every turn, he waters every turn).
- chandy (2 loops): `.catch(() => applyQueenLock(null))` dropped, since `playStep` lands the step's fallback itself, as in solo.
- No test needed a test-only helper for an out-of-order step. Changed checks: `boss-kit-lib.ts` `RUNNER_STEPS` (13 alias names → 2).
  No check in `docs/rules/eric.md` changed; `hollow-bulbs.test.ts` is untouched.

**Proof**
- Typecheck; unit tests for chess and server, plus the two app tests touched: 3,575 passed (2 skipped), including the kit (56),
  `boss-kit-side` (204) and parity (40), with `KIT_PAIR_SHARE` unset.
- `boss-steps-trace.ts`, main vs this branch: 9,675 lines each, identical (sha256 `cf67f2c3ccc33514…`, the same as #1081's).
- boss-sim (`raid alfil,hopper,smudgy,gardener 1 7 4`) runs, but **main run twice already differs**, so the same numbers can't be shown.
  It still differs with Stockfish's clock-seeded Elo draw and `performance.now` pinned, though Stockfish repeats at fixed nodes (worth
  its own look). Instead, on main, every measured landing in the kit's battles of those four, alias vs `applyStep` (same position, same
  answer): all 157 identical in result and whole snapshot (21 Slams, 12 casts/fusions, 4 Carrot Patches, 38 hops, 6 Repaints, 76 waterings).

**Lane:** boss lane (targeted + the kit), xhigh.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrjGQ5tdH6sJgCr5gD
