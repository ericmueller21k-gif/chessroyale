# Flake: e2e/claw.spec.ts:86 (phone), retry-pass on main 9f164192 (run 48941750694). Opus, high (timing). Test-or-cause fix.

Main is red until this is fixed (a test that passed only on its retry turns main's run red; the flake is fixed at its cause, never
hidden or skipped). Read notes/briefs/rules-common.md first, then docs/areas/ops.md "CI e2e" for how to fetch a run's traces.

What failed (first try, phone): `claw.spec.ts:136`, `machine.getByRole("button", { name: "STOP" }).click()` timed out after 15 s,
after the forced-win coin went in and the stage read "roam" (the test then waits 1.2 s and taps STOP). It passed on the retry, and
passed in PR #1379's own full run. The same test flaked before at :95 (Nov 19, "Open now" reveal card never visible; not reproduced
then). Recent merges touched the town's rooms (PR #1379: `RoomId = HomeId | "shop"`, Town.tsx, ShopRoom.tsx, a new room), so check
whether anything there changes the funhouse room's timing; it may well be older.

Steps: download the failed attempt's trace (and error-context) from run 48941750694's artifacts; find why STOP wasn't clickable (gone
because roam ended on its own? covered? detached by a re-render? not enabled?). Fix the cause: in the app if the app is wrong (e.g. a
real player could miss STOP the same way), else in the test (wait for what the app really shows, not a fixed sleep). Prove it: run
the test 30 times on phone under load (`--repeat-each 30 --workers 4`), all pass. Branch `claude/claw-flake-2` from origin/main,
PR body (at most 15 lines: cause, fix, the 30/30) to `notes/pr-body-claw-flake-2.md` on claude/director-notes, then report to the
director (session_01JuCWRsjucXVmvWfxQAC7Dn) by send_message. Commit messages end only with your Claude-Session line. American English.
