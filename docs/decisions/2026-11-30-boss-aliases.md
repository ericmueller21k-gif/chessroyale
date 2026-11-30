# Bosses: the step aliases retired (Nov 30, 2026)

The follow-up from [2026-11-29-boss-steps-solo.md](2026-11-29-boss-steps-solo.md). Nothing a player sees changes.

- The rules, server and app tests and boss-sim reach every step through the step API (`nextStep`, `playStep`, `applyStep`,
  `startStep`): his sheet's order, `asBoss`, `stepDone`, the due check. `test/steps-lib.ts` fails a test when another kind is
  due. 31 runner methods deleted.
- Kept: Hollow's six (`lightsOutDue`, `startLightsOut`, `finishLightsOut`, `darkForced…`). Every test in `hollow-bulbs.test.ts`
  is a guard in `docs/rules/eric.md`, so that file waits for Eric's OK.
- A second answer to a landed step is dropped (`applyStep`: null), the state checked unchanged; the alias handed back the first verdict.
- maia-bosses: one loop over the sheet's steps, as the kit's; the hippo gardener's trigger once, at move 20.
- boss-sim logs the Slam's loss and the watering's gain from its pick, not from the state.
