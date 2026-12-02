## Split e2e/town-street.spec.ts into three files (light lane, ops)

On the phone in CI, `e2e/town-street.spec.ts` took 8.6 to 9.9 minutes, over the 6-minute limit for one spec file, and it set the slowest shard (#1146's flake study). It is now three files by topic, so CI's shards can spread them:

| Old file | New file | Tests | Phone, local (wall, with server start) |
|---|---|---|---|
| `e2e/town-street.spec.ts` | `e2e/town-street.spec.ts`: the streets and places (opening, Ginger Igloo, Meadow Street, Smudgy's, the park table, Alfil's Pyramid, the Hidden Boss, the Battle Tower) | 8 | 1.8 min (107 s) |
| | `e2e/town-street-render.spec.ts`: the drawing (snow, only what's near, a boss's bubble, the pixel ratio, the WebGL context lost twice, `?report`) | 7 | 2.2 min (131 s) |
| | `e2e/town-street-load.spec.ts`: the loading (the loading screen, by district, the town doubled, home fetching the baked pictures, the baked pictures for a player and an admin, the music) | 7 | 2.8 min (171 s) |

All 22 phone tests passed locally, one run each.

- `e2e/areas.json`: each of the five places that listed `town-street.spec.ts` now lists all three files.
- `e2e/ci-timings.json`: the old entry is split across the three files from the local runs, until main's next run measures them.
- Pointers to moved tests updated: `.github/workflows/e2e.yml` (a comment), `e2e/perf.spec.ts` (a comment), `packages/app/src/town/frame-report.ts` and `packages/app/test/town-districts.test.ts` (comments), `docs/areas/town-square.md`, `docs/areas/bosses.md`, and `docs/rules/eric.md` (the guard for "the street town's WebGL context lost" now names `town-street-render.spec.ts`; the rule and the test are unchanged).
- Decision note: `docs/decisions/2026-12-02-split-town-street.md`.

**Player-visible changes:** none.

**Checks changed:** no check changed. Every test and every check moved as it was, with no new tests and no loosened waits. Only the shared helpers each file needs are copied into it.
