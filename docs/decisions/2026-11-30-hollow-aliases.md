# Bosses: Hollow's last six step aliases retired (Nov 30, 2026)

The follow-up from [2026-11-30-boss-aliases.md](2026-11-30-boss-aliases.md). Nothing a player sees changes.

- **Eric's OK, Nov 30, 2026: "All good to go"**: the guard test `packages/chess/test/hollow-bulbs.test.ts` ("Solo against Hollow" in
  `docs/rules/eric.md`) moves onto the step API, its checks the same. Recorded in that guard's entry too.
- The test reaches his steps as a match does (`dueKind`, `playDue`, `landDue`, `startLightsOut` in `test/steps-lib.ts`): another kind
  due fails it. No expectation loosened: the dark's "not due" is now "no crowd-pick step due" (only his is one); his second answer
  is checked dropped by `applyStep` and, below the due check, by his own rule (`hollowBattle.applyDarkForced(battleOf(r), …)`), with him
  in focus on a floor of two (`asBossOf`, new in steps-lib: the runner's `asBoss`); the floor's `.catch` on a failing engine is gone
  (playStep catches it inside, so a throw now fails the test).
- Gone: `lightsOutDue`, `startLightsOut`, `finishLightsOut`, `darkForcedDue`, `playDarkForced`, `applyDarkForced` and their four
  helpers (`stepOf`, `stepDueNow`, `ownStep`, `sideOwner`); their `RUNNER_STEPS` entries (and `ownStep`'s) in the kit.
- `boss-steps-trace.ts` before and after: identical.
