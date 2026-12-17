# Review packets for Neon (Dec 17, 2026)

Repo: https://github.com/ericmueller21k-gif/chessroyale (public). Nine draft PRs, built and tested overnight, **none merged**. Each
packet stands alone: what Eric asked for, every file changed and why, the judgment calls, where a bug would hide (file:line), what the
tests prove and don't, how to try it. Please review each PR separately; findings go back to a fresh session to fix.

| # | Packet | PR | CI (full suite unless noted) |
|---|---|---|---|
| 1 | 1-trade-reversal.md: admin tool to reverse a trade | #1448 | 1440 passed, 1 flaky unrelated (e2e/xp.spec.ts:467) |
| 2 | 2-throwaway-emails.md: block throwaway email sign-ups | #1449 | 1442 passed, 0 flaky |
| 3 | 3-security-headers.md: CSP, HSTS, framing, permissions | #1451 | 1441 passed, 0 flaky (after a test fix) |
| 4 | 4-runbook.md: RUNBOOK.md + launch-day checklist (docs) | #1447 | smoke set green |
| 5 | 5-load-test.md: 1,000-player staging load test + report | #1450 | smoke set green |
| 6 | 6-fairplay-audit.md: the audit of five trust gaps | — | — |
| 6a | 6-fp-lone-word.md: Squads lone party, server sample | #1452 | 1441 passed, 0 flaky |
| 6b | 6-fp-host-faults.md: a host's bad scores are counted | #1453 | 1441 passed, 0 flaky (after a test fix) |
| 6c | 6-fp-queue-account.md: one seat per account | #1454 | 1441 passed, 0 flaky |
| 6d | 6-fp-squads-server-top.md: Squads server top moves + spot checks | #1455 | 1441 passed, 0 flaky |

Notes across PRs: #1452 and #1455 conflict in 3 files (the resolution is in both packets). #1450 is a report, not a fix: its 9
proposed fixes are Eric's to pick. Open questions for Eric: #1451's iOS 15 cost; #1451 needs a dashboard check (Bot Fight Mode / Web
Analytics script injection) before merge; #1447's legal sign-off line contradicts the Nov 30 rule.
