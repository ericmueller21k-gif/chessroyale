# The impact map: `node scripts/impact.mjs`

Eric (Dec 6) asked for an "intermediary ... so each helper doesn't have to read the entire code base". This is a deterministic map (no AI),
about 5 s: given the files a change will touch (`node scripts/impact.mjs <paths>`, or `--diff` before pushing), it prints the area pages to
read (with the line), the e2e specs and unit tests that cover them (★ the ones to run locally), Eric's standing rules whose guard tests
cover them, the lessons that apply, other `claude/*` branches changing the same files, and a lane hint. `--json` for scripts.

Lane: targeted (a dev script and its unit test; CLAUDE.md wording, which Eric approved). Note: `npm run impact` adds a line to
package.json, a shared foundation, so this PR's e2e run is the whole suite once.

## What changed
- `scripts/impact.mjs` (new; reuses `e2e/ci-select.mjs`'s `select`, `readModule`, `resolveImport`, `gitRepo`, `globToRegExp`), its types
  `scripts/impact.d.mts`, `npm run impact`.
- `packages/server/test/impact.test.ts` (new): path tokens and scores, eric.md's guards, TowerShop.tsx → battle-tower.md and
  `e2e/battle-tower.spec.ts`, streak.ts → `core/test/streak.test.ts` ★ and the full lane, lanes for a schema, the protocol, a boss, docs.
- CLAUDE.md, "Working lean": one line (run it before starting and before pushing).
- `docs/areas/ops.md`: "The impact map"; its test listed under Tests and tools.
- `docs/decisions/2026-12-06-impact-map.md`: the calls made (what ★ means, settings.ts handled as shared, stale branches).

## Player-visible changes
None.

## Tests
- `npx vitest run packages/server/test/impact.test.ts`: 5 passed. `npm run typecheck`: clean.
- Tried on #1277, #1280 and #1282 (`git diff --name-only` of each): about 5 s each. #1282 shows `ShopRoom.tsx` as a shared foundation
  (every spec), battle-tower.md, `claude/tower-shop-pieces` changing the same TowerShop.tsx and tower.css, and the guard `e2e/shop.spec.ts`
  ("Nothing hidden, nothing shifts").

## Changed checks (old → new)
None changed or removed. No guard test of `docs/rules/eric.md` is touched.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsEY2gk438jazpJpYm
