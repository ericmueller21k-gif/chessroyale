Boss tests play at Medium, so Very easy's loose play no longer makes them flaky

**Cause.** Since #1694 a new player starts at Very easy. Every spec that picked no difficulty moved there too, from Medium. Alfil could then
be losing after two moves: his meter filled at once (the danger line, Nov 26), and the quiet around his ultimate (Dec 13) held back the fusion
that `alfil.spec.ts:32` waits for. The pass guard and lost marks played no part in the four failures I traced.

**Change.** Tests only.
- `e2e/helpers.ts`: every context starts at Medium (`bossesAtMedium`) unless the test picks a difficulty. It covers every way in, `?boss=` with
  "Boss alone" (`boss-smoke.spec.ts`) included. A spec about the first difficulty sets `test.use({ firstDifficulty: true })`.
- `e2e/boss-select.spec.ts` sets it, and has a new test: a player's first battle is played at Very easy.
- Decision note, lesson, and the bosses page.
- Player-visible changes: none.

**Checks changed, old → new**
- `alfil.spec.ts:32`: `expect(fused.tusks).toBeNull()` came after the four signs → comes just before them, and prints his powers when it fails.
- No other check is changed, and none is removed.

**Runs under load, two at a time**
| Test | Before | After |
| --- | --- | --- |
| Alfil's Tusks | 17 of 20 | 20 of 20 |
| Wrangler's smoke | 20 of 20 | 20 of 20 |

`boss-select.spec.ts` passes on the phone, and the typecheck is clean. The change to `helpers.ts` runs the whole suite on the PR.
Wrangler, on #1707's code (looser moves): 10 of 30 failed at Very easy, 0 of 20 at Medium. The test only shuffles knights, so no drag there
cost you anything and he was right to throw none. In simulated real battles his lasso is as common as with Maia at Very easy.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuHmJdwVRQ2Mk8r19W
