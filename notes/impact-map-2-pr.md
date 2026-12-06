# The impact map, round 2: less noise, readers and siblings

Branch `claude/impact-map-2`. Light lane (a dev script, its test and docs). From `notes/impact-report-1.md`, adjustments (a) to (f) and the doc fix.

## What changed
- **(a) Stars:** ★ is the changed unit tests, then the direct tests named for a changed module (by name words: `tower-item.test.ts` for `TowerItem.tsx`), at most 10. The other direct and one-hop tests are a count; `--all` lists them.
- **(b) `--diff`** leaves out untracked files identical to origin/main, and the map's own files (`impact.mjs`, `impact.d.mts`, `impact.test.ts`) when they aren't committed. Untracked files that are kept are marked "(untracked)".
- **(c) Auto-fetch:** the remote `claude/*` branches and main are fetched first when the last fetch (a stamp in the git folder) is over a day old, about 25 s. `--fetch` forces it, `--no-fetch` skips it.
- **(d) Readers** (new section 2, `--diff`/`--since` only): files in `packages/*/src` outside the diff that import an export the diff changes, or read a field changed inside an exported type (`.name`, `name:`, `{ name }`). Comments and strings don't count, nor a file with its own same-named thing. A name read in more than 12 files (a field in more than 4) is counted. On #1283's whole diff it names `fairplay-bosses.ts` and `squads-do.ts`.
- **(e) `--since [sha]`:** what changed since the branch's last push (origin/<branch>), or since a commit.
- **(f) Siblings** (section 2): the same folder's files sharing the name's first words, two words at least (TowerItemChip ↔ TowerItem), and the same two-word name in another package (core ↔ server `tower-shop.ts`).
- **Shorter output:** pages named only by tests, docs or scripts, the rules found by the area's section, area-only lessons and "Rules for this area" take one line each; at most 6 paths per page.
- **Doc fix:** `docs/areas/fairplay.md` now says `packages/anticheat/src/boss-guard.ts`.
- Docs: `docs/areas/ops.md` ("The impact map", rewritten as a numbered list), CLAUDE.md's line (mentions `--since`, readers and siblings, ★ at most 10), `docs/decisions/2026-12-06-impact-map-2.md`.

## Output size, before → after (`--diff`, line counts)
- `claude/tower-shop-pieces`, `--diff 62027af2` (the #1283 delta, 48 files): **249 → 183**. 11 of the 183 are other branches now found because it fetched. Before, that section said "none (1 recent of 2 known)". Stars 48 → 18 (10 shown). The one-hop list (397 tests) is now one count line.
- The epic-landing merge, `--diff 4cfd1974^1` (16 files): **121 → 89**.
- Run time unchanged (about 5 s; 8 s with the readers grep on 48 files).

## Checks changed
- `packages/server/test/impact.test.ts`: "the day streak" adds: ★ is at most `STAR_MAX`, all named for streak. New: "siblings by name" and "readers" (an in-memory diff). No check removed. Not a guard test.
- Typecheck green; `impact.test.ts` 7/7 locally.
