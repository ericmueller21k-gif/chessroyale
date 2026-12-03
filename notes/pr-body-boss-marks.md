## Beaten-boss marks and the best tower floor

The retention review's problem 7 (`review/fable-retention`): the bosses and the tower's best floor were stored but never shown as progress.

**What changed**
- **Each boss tile has a mark** (the Boss Battle select and Boss alone's menu): a small round check over the tile's bottom-left corner (on Boss alone's menu, the portrait's corner). It's filled with the difficulty's own color (the picker's) once you've beaten that boss alone on that difficulty, gold if you beat him another way, and a greyed ring until you beat him. The tile's title says it in words: "Beaten on Hard", "Beaten" or "Not beaten yet". The mark sits over the art, so nothing moves when it appears.
- **The public profile shows the best Battle Tower floor** in the header card's level row: "Level 7 · Battle Tower floor 12" (the higher of solo and party). It's left out for a banned or boss-flagged player, the same as on the tower's leaderboards.
- **Server:** GET /api/tower adds `beaten` (new `packages/server/src/boss-marks.ts`), and `publicProfile` adds `towerBest`. **No schema change.**
- **Where the difficulty comes from:** a `results` row has no difficulty. Boss alone's difficulty is its Maia rating, which fair play's boss rows keep (`fairplay_bosses.level`, kind 'alone', since Nov 30). So a boss beaten only in a raid, a party or the tower, or before Nov 30, gets the gold mark with no difficulty. The decision is in `docs/decisions/2026-12-03-boss-marks.md`.

**Player-visible changes:** the marks on the boss tiles and in Boss alone's menu, and the tower floor on profiles.

**Lane:** targeted. It reads stored progress but writes nothing new. **The e2e run will be the whole suite**, because changing `publicProfile` in `accounts.ts` traces through `api.ts` to `index.ts`, a shared foundation.

**Checks (none changed or removed; one updated)**
- New: `e2e/boss-select.spec.ts`, "each boss's tile shows whether you've beaten him…" (phone; real rows through the local database).
- New: `e2e/public-profile.spec.ts`, "the best Battle Tower floor (Dec 3)…" (phone; one line at 320 px).
- New: `packages/server/test/boss-marks.test.ts`; one new case in `packages/app/test/public-profile.test.ts`.
- Updated: `packages/server/test/tower.test.ts`, GET /api/tower's exact body now includes `beaten: []` (old → new: `{…, farewell: []}` → `{…, farewell: [], beaten: []}`).
- `e2e/areas.json`: `BossMark.tsx` and `unlocks.ts` added to the select's area, and `boss-marks.ts` to the tower saving area (which now also runs `boss-select.spec.ts`).

Local runs: typecheck passes; server and app unit tests 5475/5475; the two new e2e checks pass (phone).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsg1Dd4ktCHq7eYPUU
