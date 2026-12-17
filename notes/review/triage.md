# Neon round 1: what gets fixed (Dec 17)

Eric, Dec 17: "we're just looking to fix like the biggest things, and that's about it."
Each helper fixes only its PR's lines below (after checking each is real). Every other finding gets one line in the
answer file, "Follow-up: real / not real, why", and is not built.

- #1448 trade reversal: done (round 1 fixed all; keep as is).
- #1449 throwaway emails: privacy relays never blocked (tests); no email-setting route skips the check.
- #1451 security headers: no app page (SPA fallback via env.ASSETS) ever gets API_CSP: no blank pages. Dashboard toggles: Eric's check.
- #1453 host faults: clients learn the new host on a silent handoff (hostId); a host that never answers scoreRequest
  can't stay host all match (scoreTimeout rotation).
- #1454 queue per account: matchmaker counts new holds, not the prefix count (no early "full"); one account can't hold
  many seats in a filling Squads lobby (in-memory uid map is fine).
- #1452 + #1455 (one helper, #1452 first): Squads checks get their own daily budget, apart from 50 v 50's audit pool;
  the crate hold outlasts the engine's timeout and the spot wait (fairHoldMs > requestMs, >= spotWaitMs + 3 s); a strike
  is recorded even if the device owner resigns early; fallbackTop's 3 extras always fit inside the 15-move cap; one job
  is checked once and strikes a device at most once (~lone and ~spot share). Not now: the soloBlame calibration run
  (follow-up before launch).
- #1447 runbook: the legal sign-off line follows the Nov 30 rule; payments.md:102 and the runbook agree on refunds
  (Eric approves money out); the launch checklist lists every launch switch and the 4 dashboard toggles, plus a short
  D1-overload entry.
- #1450 load test: merge as is. Its Tier 1 fixes are separate launch-blocker work.
