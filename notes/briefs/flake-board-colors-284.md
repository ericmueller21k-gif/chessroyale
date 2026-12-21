# Brief: the board-colors.spec.ts:284 flake, at its cause (Dec 21)

Fresh helper. Opus, effort high (a shop pick racing a save; may be a real app bug). Targeted lane. New branch `claude/board-colors-flake`
from main. `notes/briefs/rules-common.md` holds.

Seen once, phone, on #1522's run (35b05903), not in that diff: `e2e/board-colors.spec.ts:348` polls `/api/shop` `.board` for null
after `pick(page, "Classic")` and still reads the Santa's Board copy after 5 s. Suspects: #1592 (merged today, 273def547) made the
locker open before the account loads (free boards shown at once); a pick that lands before the account answers may not save, may be
overwritten by the account's load, or may be saved and then rewritten by an equip still in flight. Or the test polls before the save.

Do: find the real cause (read the locker's pick path and #1592's diff; reproduce with `--repeat-each` under load if you can, CPU
throttle helps). If the app can lose or reorder a player's pick, fix the app (a pick always wins over an older load; one save in flight,
the latest pick last) with a unit or e2e check that fails before. If only the test is early, make it wait on what a player waits on (the
picked state the screen shows), never a longer timeout. Not a guard test; list any changed check old → new.

Prove: typecheck, touched unit tests, the spec's test with `--repeat-each 10` locally, `node scripts/impact.mjs --diff`. Push; write
the PR body to `notes/pr-body-board-colors-flake.md` on claude/director-notes; wait for CI green. Report to the director
(session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message: the cause and the fix. About 45 minutes.
