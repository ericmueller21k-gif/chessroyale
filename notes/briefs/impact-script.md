# The impact map: `node scripts/impact.mjs` (Dec 6)

Model Opus, effort **high**: tooling that every helper will trust, so its map has to be right. Lane: targeted (a dev script and its
test, CLAUDE.md wording). Eric approved it as an exception to the two-Opus limit.

## Why (Eric, Dec 6)
Eric asked for an "intermediary ... so each helper doesn't have to read the entire code base", something that can say "which ones might
be of concern ... and which changes won't mess up the code base". The director measured first:
- The seal shop helper's 40-minute build spent 79% of its time running things (e2e, perf, screenshots, typecheck), 18% thinking and
  writing, and seconds reading.
- Its reading cost usage instead: 26 million tokens of its own history re-read, about $11.
- The code, tests and docs are about 35 MB (9 to 10 million tokens), so no single agent can hold them.

So the answer is a deterministic map, never an AI. Given the files a change will touch, it prints in a few seconds everything a helper
should know before touching them, and before pushing.

## What it prints, for `node scripts/impact.mjs <paths...>` (or `--diff [base]`: the files changed since origin/main)
1. **Area pages to read:** the `docs/areas/*.md` pages that name each path (they list "where the code is"). Parse the pages' backticked
   paths and match by file or folder, with a small fallback table in the script for paths no page names. Print the page and the line.
2. **Tests that cover it:**
   - e2e specs: reuse `e2e/ci-select.mjs` and `e2e/areas.json` (import their functions; don't copy the logic).
   - Unit tests: the `packages/*/test` files that import a changed module, directly or through one hop of local imports. A simple
     import scan is enough.
   - Mark which of them must be run locally: only those for the files being changed. CI runs the rest (CLAUDE.md, "Locally, run only the
     tests being written or changed").
3. **Eric's standing rules that guard it:** the entries of `docs/rules/eric.md` whose guard test is among the tests above, or whose text
   names the path or its area. Say plainly: "editing this guard test needs Eric's OK".
4. **Lessons:** the entries of `.claude/LESSONS.md` (and the area page's lessons) that name the path, its folder or its area.
5. **Other work touching the same files:** remote `claude/*` branches updated in the last 3 days and not merged into origin/main whose
   diff against origin/main touches any of these paths. Name the branch and the shared files. Tonight's example: `claude/seal-shop-look`
   and `claude/tower-shop-pieces` both change `TowerShop.tsx`. Use git only (no network but an optional `git fetch`), and keep it under
   10 seconds.
6. **The lane hint:** "full lane" when a path is stored data (migrations, schema), money and wallets, sign-in and security, fair play, or
   the protocol's core, per CLAUDE.md's "Test lanes". "Boss lane" for boss content. Otherwise "targeted or light". Give the reason and the
   path that set it. It's a hint; the director decides.

Output: short and grouped, readable in a terminal, with `--json` for scripts. Every line that names a file gives its path.

## Steps
1. Build `scripts/impact.mjs` (plain Node, no new dependency). Add it to `e2e/areas.json` if that's needed for `check`, and add a
   `npm run impact -- <paths>` alias.
2. Add a unit test (an existing tooling test file if one fits, else one small new file) on a few real paths:
   - `packages/app/src/town/TowerShop.tsx` → battle-tower.md, the tower specs.
   - `packages/core/src/streak.ts` → its unit test and the full-lane hint (rewards).
   - `packages/server/src/migrations` (or wherever the schema lives) → full lane.
   - A docs-only path → light.
3. Try it on three real past PRs (for example #1277, #1280 and #1282: `git diff --name-only` of each merge). Check that what it prints
   would have been useful. #1280's boss crate tests and #1282's shared ShopRoom are good checks. Fix what it misses. Put the three outputs
   in your report.
4. Wire it in:
   - CLAUDE.md, under "Working lean" (Eric approved wiring it in, Dec 6): one line telling a helper to run
     `node scripts/impact.mjs <the files it plans to change>` before starting and `node scripts/impact.mjs --diff` before pushing.
   - `docs/areas/ops.md`, under CI: what it does, where it is and its test.
   - A short decision note: `docs/decisions/2026-12-06-impact-map.md`.
5. Write a PR-body file to claude/director-notes at `notes/pr-body-impact-script.md` (light/targeted lane). Push the branch
   `claude/impact-script` and report. Don't open the PR.

Rules:
- Commit messages end only with `Claude-Session: <your session URL>`.
- Run only the tests you wrote or changed, plus `npm run typecheck`.
- Big output goes to a file; read its tail.
- Aim for about an hour.
