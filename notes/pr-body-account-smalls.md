# Title: A coin item goes on only while you own it, and Santa's unlock is told once

Three leftovers from the reviews of #1597 (N1 to N3) and #1591 (N7).

**What changed**
- **Equipping a coin item** (`accounts.ts` `equipItem`): the statement that writes the row now checks `inventory` itself. Before, an item
  returned between the read and the write left a row naming it, back on if it was bought again. It answers "Get it first.", as for any
  item you don't own. Starters, and God King effects an admin wears, have no `inventory` row and go on as before.
- **`wearCopy`'s comment** says its caller checks an admin's copy first.
- **Santa's notice:** 1.5 s after the dungeon's end card says "You won the Claus Crate", the Stranger's blue window shows over it, once.

**What players see**
- New: "Santa is now available in Boss Battle", with his face and OK ("Santa" is his name on the boss list).
- It shows only on the run that won the crate. A held win released later, or a win whose earlier prize couldn't be read, shows none.
- If you tap Start over within the 1.5 s, that notice is skipped.

**Changed checks (old → new)**
- `trades.test.ts`, the board traded as it's put on: `toMatchObject({ ok: false })` →
  `toEqual({ ok: false, message: "That item isn't in the shop." })`.
- No check removed, and no guard test of `docs/rules/eric.md` touched.

**New checks**
- `refunds.test.ts`: an item returned as it's put on (it failed before the fix). A starter and an admin's effect still go on.
- `dungeon-santa-fight.test.ts`: the notice goes with the "You won" line only, once.
- `dungeon-santa-arrival.spec.ts`: the end card, then the notice inside the screen, then none after a reload.

**Lane:** full (`full-e2e` label, and a short independent review): it writes what an account wears.

**Sizes:** every key size, commit d2c103c84 on `stills/account-smalls` (`stills/account-smalls-key-sizes.png`).

**Tests** (with main merged in): typecheck and build clean; 381 unit tests and 6 browser checks (phone and computer) pass locally.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvkF3aByjWtixQyGmV
