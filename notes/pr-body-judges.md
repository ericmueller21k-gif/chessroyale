## What changed

The judges' side of keeping move scores right (`packages/server/src/lobby.ts`, `judges.ts`), in five steps:

- **A judging device that lets a whole window pass is remembered.** It's drawn again only when fewer than two others can judge, or once it answers in time. It never gets a strike or a note for it. [Decision](docs/decisions/2026-12-31-quiet-judges.md)
- **A check also looks at moves the devices didn't list.** They can score the job, and they never blame anybody. That search goes once the listed moves are in and waits at most 2 s, so it never holds up another lobby's check.
- **A pair's audit that's due anyway is asked at the first answer.** The same share is audited for the same moves, and no device is sent anything new. Strikes aren't exactly as before: both devices behind failed numbers get one.
- **A dispute whose third device never answers gets an outcome.** A strike needs the same margin with two answers as with one. [Decision for these three](docs/decisions/2026-12-31-judge-checks.md)
- **In a match these judges score, numbers alone put nothing on an account**, be they far from the engine server's or unlike two other devices'. Our own host first runs the job again on the devices' build at their node count. The same numbers mean no strike. A device names its page's build with its speed check (optional `build` on `speed`), and only numbers of the same build are compared. New column: `judge_replays.own`. [Decision](docs/decisions/2027-01-01-own-build-before-a-strike.md)

Players see no new text. Rounds in a small lobby with a slow phone score sooner.

## Measured

- Lobby sim (`judge-marks.ts`, 2 seeds, four server conditions): players marked, matches that pay as solo and rounds the host scored are as before. A request takes 2.95 to 3.56 s on average (before: 2.64 to 3.05 s), the longest 4.78 s, and none passes the 12 s limit.
- Mean wait for scores on a test clock: two computers 3.7 → 4.4 s, two phones 4.2 → 4.9 s, a phone with a slow phone 9.2 → 5.1 s.
- The added search takes about 0.7 s of the engine server's time a check. `JUDGES.checkExtra: 0` turns it off. An own run takes the host about a second.

## Tests

- On `2b5688717`: every app, server, core, chess and anticheat unit test (13,462 passed, 6 skipped) and the whole typecheck. `e2e/judges.spec.ts` passes locally; the rest of e2e hasn't run.
- Rules broken on purpose, one at a time: 17 on the first changes, 24 on the first review's fixes and the own run, 14 on the second's. Each fails a test but one: an owed audit keeping the agreed numbers in place of the sent ones, which were equal in every test.
- Lane: full, as this is fair play and stored data (label `full-e2e`). Two independent reviews and a look at the fixes: ship. Known and kept: when the day's checks are spent and every open tab is older than a judge-build change, a match can pay as a solo game's; such a change goes out just after UTC midnight.

**Checks changed (old → new), none guarding a rule in `docs/rules/eric.md`:**

- `judges-audit.test.ts` P1, P2, P3/P4: a padded move has no number on the scored board → no number, or the engine server's own. P6: all of a check's nodes within 1.5 searches → the listed moves' within 1.5, the added search exactly `extraSearch`. The judging timer (Dec 18): three devices → two.
- `engine-queue.test.ts`, added moves: each request's added search after its own listed moves → after every listed move waiting; the first of two goes without it.
- `judges-audit.test.ts`, a failed audit and a silent third device: a note for the account at once → none, and the job queued for our own run.
- `judge-replays.test.ts` (3) and `device-recheck.test.ts` (1): a failed replay strikes at once → only after our own run differs too.
- `judges.test.ts`, a cheater whose honest partner was late: each strike kept with why for the account → none kept until our own run.
- `e2e/judges.spec.ts`: each device's speed check names its build (added). `account-data.test.ts`: the pinned columns gain `own`. No check was removed.
