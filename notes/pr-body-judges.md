## What changed

The judges' side of keeping move scores right (`packages/server/src/lobby.ts`, `judges.ts`), in four steps:

- **A judging device that lets a whole window pass is remembered.** It's drawn again only when fewer than two others can judge, or once it answers in time. It never gets a strike or a note for it. [Decision](docs/decisions/2026-12-31-quiet-judges.md)
- **A check also looks at moves the devices didn't list.** They can score the job, and they never blame anybody.
- **A pair's audit that's due anyway is asked at the first answer.** The same share is audited for the same moves, with the same strikes. No device is sent anything new.
- **A dispute whose third device never answers gets an outcome.** The engine server's verdict decides it once that device's minute is over, as it does when there is no third device. [Decision for these three](docs/decisions/2026-12-31-judge-checks.md)

Players see no new text. Rounds in a small lobby with a slow phone score sooner.

## Measured

- Honest devices, 1,200 checked jobs (`judge-extra-moves.ts`): both devices gave the same answer every time, and the added moves changed no strike. They beat the devices' best move in 14 jobs. The strike line (`soloBlame`) is unchanged.
- Lobby sim (`judge-marks.ts`, 2 seeds, 6 to 60 phones and a mix with computers, four server conditions): the same as before in every row (players marked, matches that pay as solo, rounds the host scored, requests). A request takes 2.95 to 3.56 s on average (before: 2.64 to 3.05 s), the longest 4.78 s, and none passes the 12 s limit.
- Mean wait for scores on a test clock: two computers 3.7 → 4.4 s, two phones 4.2 → 4.9 s, a phone with a slow phone 9.2 → 5.1 s. A silent device in a lobby of three, first change alone: 4.1 → 3.6 s.
- The added search takes about 0.7 s of the engine server's time a check and counts as no extra request. `JUDGES.checkExtra: 0` turns it off.

## Tests

- On `046e358bf`: every app, server, core, chess and anticheat unit test (13,435 passed, 6 skipped) and the whole typecheck. No e2e run yet: this PR's run is the first.
- 17 rules broken on purpose, one at a time, on the last three changes: each fails a test.
- Lane: full, as this is fair play (label `full-e2e`), with an independent review.

**Checks changed (old → new), none guarding a rule in `docs/rules/eric.md`:**

- `judges-audit.test.ts` P1, P2, P3/P4: a padded move has no number on the scored board → no number, or the engine server's own.
- P6 (and its title): all of a check's nodes within 1.5 searches → the listed moves' within 1.5, the added search exactly `extraSearch`.
- The judging timer (Dec 18): three devices → two, as a silent third is no longer drawn.
- No check was removed.
