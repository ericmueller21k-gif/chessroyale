# A board pick always wins over the account's load (the board-colors.spec.ts:348 flake, a real bug)

Branch `claude/board-colors-flake`.

**Cause (an app bug).** Since #1592 the locker opens before your account loads. A free board (Classic) picked in that moment only
changed this device's colors: `boardOn()` was still null, so nothing was saved. When the account landed, it put Santa's Board back
on. The test's `pick()` saw Classic checked and moved on, and the poll then read the copy (#1522's run, 35b05903). Holding `/api/me`
back reproduces it every time on main, and the poll still reads the copy after 5 s.

**Fix (`account.ts`, mirroring the locker's `lookWanted`).** The latest board pick is kept (`boardWanted`) until its own save
answers, and `boardOn()` shows it. A pick made while the account loads is saved once it lands, so the load never puts the old board
back. Board saves go one at a time and the latest pick is sent last. An older answer is never shown over a newer pick, so two quick
taps can't reach the server out of order. A failed save shows the account's board again. Board saves use `keepalive`, like look
saves. The Boards tab's free pick now calls `putOnBoard(null)` while the account is still loading.

**Players:** a board picked in the locker right after opening it now sticks. Quick taps between boards always end on the last one.
No new text.

**Checks:** no check changed or removed. Added:
- `packages/app/test/board-pick.test.ts` (2 tests; both fail before the fix): a pick during the load is saved and the load doesn't
  undo it; four quick picks with one save out send two saves, the latest last, and the older answer is never shown.
- `e2e/board-colors.spec.ts` (one test): `/api/me` held back, Classic tapped, released; the shop's board is null and Classic stays
  checked. It fails on main exactly as the flake did.

**Tests:** typecheck; `account-load` + `board-pick` unit tests (35 passed); `board-colors.spec.ts:284` and the new test with
`--repeat-each 10` on phone, 20 of 20 passed. Docs: `docs/areas/shop.md` (one sentence), `docs/decisions/2026-12-21-board-pick-wins.md`.

**Lane:** the brief set targeted. `impact.mjs` hints full because `account.ts` is touched. The change is board saves only, with no
sign-in, money or stored data. Either way the PR runs every spec, since `account.ts` is a hub. The director decides.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn
