## Bosses: Hollow's last six step aliases gone

Follow-up to #1107. Boss lane, `god-king`. Nothing a player sees changes.

**Eric's OK (Nov 30: "All good to go"):** `packages/chess/test/hollow-bulbs.test.ts`, the "Solo against Hollow" guard, moves onto the step API. Recorded in `docs/rules/eric.md` and `docs/decisions/2026-11-30-hollow-aliases.md`.

**What changed**
- The runner loses `lightsOutDue`, `startLightsOut`, `finishLightsOut`, `darkForcedDue`, `playDarkForced`, `applyDarkForced` and their four private helpers (`stepOf`, `stepDueNow`, `ownStep`, `sideOwner`). No other caller in chess, app, server, sim or e2e.
- `boss-kit-lib.ts` `RUNNER_STEPS` drops `lightsOutDue`, `darkForcedDue` and `ownStep`. `steps-lib.ts` gains `asBossOf` (the runner's `asBoss`, like `battleOf`).
- Eric's "All good to go" added to `2026-11-30-mode-ranks-pr1b.md` and `2026-11-30-boss-turn-hold.md`.

**The guard test's setup lines, old → new (no expectation loosened)**
- `turn()`: `r.lightsOutDue()` / `r.startLightsOut()` / `r.finishLightsOut({})` → `dueKind(r) === "lightsout"` / `startLightsOut(r)` / `landDue(r, "lightsout", {})`
- `expect(r.darkForcedDue()).toBe(true)` → `expect(dueKind(r, "crowdPick")).toBe("dark")` (stronger: it must be the first step due)
- `expect(r.darkForcedDue()).toBe(false)` (x4) → `expect(dueKind(r, "crowdPick")).toBeNull()` (stronger: no crowd-pick step due at all; only Hollow has one)
- `await r.playDarkForced()` → `await playDue(r, "dark", undefined, "crowdPick")` (stronger: fails if another kind or none is due)
- On the floor of two: `r.playDarkForced(engine).catch(() => r.applyDarkForced(""))` → `playDue(r, "dark", [engine], "crowdPick")`. playStep catches a failing engine inside, so the `.catch` only hid a throw. Now a throw fails the test.
- `expect(r.applyDarkForced(x)).toBe(forced)` (x2) → `expect(r.applyStep(x, "dark", "crowdPick")).toBeNull()`, plus his own rule below the due check: `hollowBattle.applyDarkForced(battleOf(r), x)` alone, and `asBossOf(r, <Hollow's place>, …)` on the floor of two, both `toBe(forced)`. Also new: `crowdAllowed()` is still `[forced]` afterwards, and on the floor the focus is unchanged.

**Changed checks elsewhere:** `boss-kit.test.ts`, "the match runner has no step of its own": the expected list of the step API's own names drops `ownStep` (deleted).

**Proof**
- `npm run typecheck`: clean.
- packages/chess and packages/server unit tests, `KIT_PAIR_SHARE` unset, once: 183 files, 3,518 passed (the 2 skipped are `engine-container.test.ts`, which needs the engine container; untouched here), the kit, the side kit and parity included.
- `boss-steps-trace.ts` before (main) and after: identical (`cmp`, 9,675 lines).
- Without `asBossOf`, all four floor-of-two cases fail, so it is load-bearing.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsGEEVbC2MSiHvZg2W
