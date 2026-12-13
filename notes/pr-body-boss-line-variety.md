# Every boss moment has several lines (Eric, Dec 13)

Branch `claude/boss-line-variety`. Step 2 of `notes/briefs/boss-line-variety.md`.

## What changed
- New lines in each boss's voice (American English, every line within the 48-character bubble) so that every boss moment that speaks
  has at least 4 lines for an ultimate's announce and a power's announce, and at least 3 for every other moment. God King: his
  announces (Last Stand, blizzard, funhouse, full moon, fire tile, thaw) have 4, every other cue 3.
- Single-line shapes became lists: `GOODBYE_LINES` (per boss, picked by `goodbyeLine`), Hollow's `HOLLOW_BULB_LINES`, Dash's
  `DASH_HANG_ON_LINES`, and Hollow's `darkFirst` is picked by its moment.
- Rule added: `docs/rules/eric.md`, "Boss lines (Eric, Dec 13)". Guard: `packages/app/test/boss-lines-count.test.ts`.
- Exempt, not counted: tower banter, the tower clerk, Zebra's opening, the Stranger's floor greeting and farewell pairs, and Recluse's
  chant (two sets of Eric's final lines).
- Decision: `docs/decisions/2026-12-13-boss-line-variety.md`. Area page: `docs/areas/bosses.md` (a short section).

## Not in this PR
- The repeat problem is not fixed. `pickLine` and the hash pickers pick by the moment's key and keep no memory of the line said last,
  so two moments in a row can draw the same line. Fixing it needs the previous moment's pick as input at each call site. Follow-up.

## Test checks changed (old → new)
- `gardener-wired.test.ts`: exact `toEqual(WRITTEN)` and length 48 → the director's lines as a prefix of each beat, same keys.
- `boss-result-lines.test.ts`: one goodbye string per boss → at least 3 goodbye lines, each within 60 characters and emoji-free.
- `hollow-bulbs.test.ts`: exact bulb strings → contains the draft line and at least 3 lines.
- `hollow.test.ts`: first cover exact → member of `darkFirst`, at least 3; ultimate's exact pick → member of `ultimate`.
- `dash-clock.test.ts`: exact hang-on lines → each picked line is in its beat's set.
- `dash-wired.test.ts`: "two or three a moment" → at least 3, 4 for power and ultimate.
- `boss-select.test.ts`: recluse's two select lines → three; the in-turn order now runs through all three, then quiet.
- `hopper.test.ts`: 69 → at least 69; `carrotsAll` and the spins: exact length → at least 2.
- `folio-wired.test.ts`: victory and defeat exact → the first two in order (`slice(0, 2)`).
- `moo-wired.test.ts`: per-beat counts and 44 → at least the draft's counts and 44; `dazed` exact → contains the draft pair.
- `smudgy-wired.test.ts`: 42 and per-beat counts → at least the draft's; `strike`, `camoStrike`, `rookTaken` exact → contain the draft pair.
- `pig.test.ts`: ready line exact → member of `ready`.
- `tower-item.test.ts`: the Crystal Ball line exact → either of its two lines.
- New: `boss-lines-count.test.ts` (the count guard).

## e2e changed (not run here)
- `e2e/hollow.spec.ts`: the forced line and the blackout aria-label accept any line of their set.
- `e2e/dash.spec.ts`: the rush's close line regex accepts the new close and far lines; the hang-on order and timing use the picked lines.

## Checks run
- `npx tsc -p packages/app --noEmit`: clean. `npx tsc -p e2e --noEmit`: clean.
- `npx vitest run packages/app packages/core`: 297 files, 4249 tests, all passing.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
