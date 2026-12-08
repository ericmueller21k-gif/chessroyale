# Flake on #1333: zebra-home "the bakery comes into view" (phone) (Opus, effort high: town load timing in the 3D engine)

Branch `claude/world-engine` (#1333, NOT merged until Eric's go). Commit on it, no force, no rebase. Fix the CAUSE; never loosen or retry-wrap.
- #1333's run 48114566095 on e885ab02 (the new piecewise load bar, town/load-steps.ts): `e2e/zebra-home.spec.ts:285` phone, "Rolling Dough:
  Challenge plays the beat ... and the battle against Don Dough", at :297: `the bakery comes into view · Received: null`; passed on retry.
- New since the load bar? Check the previous #1333 runs (472d28a6: 1395/0/0). Likely the spec reads something the load bar now reaches later
  or in another order (the town shown before its pieces finish, a hook set later, the camera's first frame). Decide game or test with
  evidence (`--repeat-each 20` on phone under the shared e2e lock, before and after); if a player could see the bakery missing or late,
  fix the game.
Prove: that test x20 phone and desktop, typecheck, touched unit tests. Decision note ~5 lines. Update notes/pr-body.md's checks.
Push, send_message session_01JuCWRuPpvjpkJLcU3sM3cR, stop. Commits end with only `Claude-Session: <URL>`.
