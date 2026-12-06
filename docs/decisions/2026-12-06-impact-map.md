# The impact map: `node scripts/impact.mjs` (Dec 6, 2026)

Eric (Dec 6) asked for an "intermediary ... so each helper doesn't have to read the entire code base", one that says "which ones might be
of concern ... and which changes won't mess up the code base". The director measured first: the seal shop helper's time went to running
things and its cost to re-reading its own history, and the code, tests and docs (about 35 MB) are more than any one agent can hold. So the
answer is a deterministic map, not an AI: `scripts/impact.mjs`, about 5 seconds. Eric approved wiring it into CLAUDE.md ("Working lean").
How it works: docs/areas/ops.md, "The impact map".

Calls made:
- **★ (run locally)** is the changed tests, the unit tests that import a changed module directly, and a test named for a changed module
  (`server/test/streak.test.ts` for `core/src/streak.ts`). A module more than 20 tests import (settings.ts) sends its direct tests to CI.
  e2e area specs are listed for CI; one is run locally only for checks being added or changed (CLAUDE.md, "Locally, run only the tests
  being written or changed").
- **Planning a traced core module** counts every export as changed, so its users are found, but one exporting more than 40 names
  (settings.ts, crates.ts) is left to `--diff`: following every name took 45 s.
- **A file named on more than 5 pages** (settings.ts) is shared: no one page is its. With `--diff`, the pages naming the exports its diff
  changes are listed.
- **Rules by guard** count only the tests that cover this change in particular: a one-hop list longer than 40 (through settings.ts) is left
  out. Section matches (an area's rules in eric.md) come only from pages that name the change's game code, not its tests or docs.
- **Lessons by area** match the area's words in a lesson's title and first line only (their bodies mention everything).
- **Other branches**: a shared file counts only if the branch's version differs from main's and was never main's within 30 days (work that
  landed through another PR). A branch more than 40 commits ahead of main is marked "maybe old history" (delta reviews built on a PR's
  history that main took squashed).
- **Lanes**: stored data, money and odds (coins, crates, rewards, the streak), sign-in and security, fair play and the protocol's core are
  full; boss rules and art boss; docs, CSS, art and sound files, the Handbook's copy and settings' numbers light (settings in `--diff` is
  full when a changed export is a price, odds or reward); a server file holding tables is full only when its diff changes their SQL. A hint:
  the director decides.
- No `npm run impact` alias (the director, Dec 6): a line in package.json, a shared foundation, would make this PR run every e2e spec once, and `node scripts/impact.mjs` is as short.
