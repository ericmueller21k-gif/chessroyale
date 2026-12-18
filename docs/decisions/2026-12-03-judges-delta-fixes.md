# The judges after #1194's delta review (Dec 3, 2026)

- **S1 (the director's call: the review's first option):** a job the engine server couldn't check fails closed for its judges only
  (`LobbyRecord.unaudited` by player, `unauditedFor`). Their results pay as a solo game and aren't ranked. Everyone else's stand, and
  draining the day's checks gains colluders nothing. (Corrected by the delta review 2: a blip marked every pair audited in the next 5
  minutes, about a third of a big lobby and all of a small one, not two players; a spent day about a third of a big lobby and all of a
  small one. Since round 4 a rest's audits are owed and made after it: `2026-12-03-judges-delta2-fixes.md`.) During a rest, a dispute with no third
  device still asks the server for a verdict. Per-player scoping was small (pay, the rank write, `rankedFor`, the results message).
- **M1:** where audits are due, an answer used alone fails closed like a missed audit. The helper's call: it fails closed for every device
  given the job (`tried`), the silent partner too, because the lie can favor the silent account's pick. With no engine server set up,
  nothing changes.
- **S2, measured and not taken:** counting each account's second agreed job would audit nearly every round of a big public 50 v 50, and
  every audited round waits 2 to 4 s on the one engine server. So the pair rule stays. A ring of 5 keeps about 3 to 5.3 unaudited jobs a
  match (5.3 among 25 phones). The follow-up that closes rings at no audit cost is the review's other option, a test of each pair's signed bias on its own picks
  (the `engine` or `fairplay` delegate). Ranks are off for 50 v 50, so this exposes placement and coins only. One run,
  `npx tsx packages/sim/scripts/judge-audits.ts 3` (the real lobby, honest devices, 3 seeds each), audits per 80 agreed jobs, with the
  ring's unaudited jobs in brackets:

  | Devices | By pair (kept) | Both accounts' second | Either account's second (S2) |
  | --- | --- | --- | --- |
  | 2 / 4 / 6 / 10 phones | 79 / 74 / 68 / 48 | 79 / 77 / 76 / 74 | 79 / 79 / 79 / 78 |
  | 30 / 60 phones | 19 / 14 | 61 / 48 | 75 / 70 |
  | 5 computers, 35 phones / 20 computers, 40 phones | 36 / 28 | 59 / 57 | 73 / 73 |
  | a ring of 3 / 5, alone | 77 (2.7) / 75 (4.7) | 78 (1.7) / 78 (2.3) | 79 (1.0) / 79 (1.0) |
  | a ring of 5 among 25 / 55 phones | 30 (5.3) / 21 (3.0) | 61 (1.3) / 51 (0.3) | 76 (0) / 73 (0) |

- **N2:** a D1 error while counting is a failure (the server rests). **N3:** a partner past its window is compared when its answer comes.
  **N1:** comment added. The `lobby.unaudited` counter now counts players, as their results are queued.
