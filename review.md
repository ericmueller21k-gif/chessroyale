# Delta review: PR #1127 after the review's fixes (read-only, `e18a186d..e74cd682`)

**Every finding is fixed, and each fix's test fails without it. This round adds two should-fixes and two nits.** I revert-probed M1 (the
`!priced` gate, and the re-post as failed), S1 (`disputeWatch` 2), S2 (the higher read in range, in code), S5 (no sweep) and N2 (the
press behind the engine server). Each probe fails its test, and all three files pass at the head (77/77). CI `check` is green.

## Should-fix

- **D1. The M1 refactor charges a side when an engine doesn't start.** The engines now start inside the per-side `try`
  (`scripts/residents/human.ts:140-147`, called at `:70` and `:101`). At `e18a186d` they started outside it (`:64`, `:98`), so a Maia that
  didn't load reached `humanLoop`'s catch and idled. Now every pass posts `failed`. Three failures, 10 minutes apart, end a deep side's
  wait for good, tier 0 included (`fairplay-duel.ts:900`), and every listed pricing side gets `hf`, which releases held levels. A network
  error (status 0) or a 5xx on the deep post does the same through `:113`: a finished read is thrown away and counted. *Fix:* start the
  engines before the `try` (a `ready` on `HumanWork` whose throw goes to `humanLoop`), and re-post as failed only on a 400. Add a test that
  a work whose start throws posts nothing.
- **D2. S5's sweep reads only the stored tier.** A report filed after its game settled leaves `t` at 2, because `reportPlayer` never
  touches the side. The deep list reads that side as tier 0, yet `endStaleWaits` ends its wait after 3 days. Probe: Bob reports Ann two
  hours after an agreed game; her side is listed first, and `want` is gone at 3 days and a minute. A case that a person or another mode
  puts at watch or review behaves the same way, because D2's bump to tier 1 runs only in `duelRelevel`. The decision says reported games
  wait until they're read. This matters when the host is down for 3 days or tier 0 outgrows one vCPU. *Fix:* leave out reported games and
  players at watch or review, using `residentsDeepList`'s two `EXISTS` clauses, or set `t` to 0 when a report is filed.

## Nits

- **N-a.** The body's S2 line says "every other row is the same", but three more engine-user rows drop: mistakes only goes from 93% to 90%
  within 5 games, 40% at 1500 from 2.5% to 2.0% within 5, and 30% at 1200 from 4.0% to 3.5% within 30. The sim's method text still says the
  higher read stands (`fairplay-duel-sim.ts:18`, `:875`).
- **N-b.** The sweep's third statement rewrites every waiting row older than 3 days on each 15-minute run, tier 0 and 1 rows included.
  With `server_wait > 2` it touches only the rows that changed.

## Checked and fine

- **Stored data:** this round has no schema change. `a` holds two version strings of at most 40 characters, escaped on the case page. The
  sweep only removes `want` and `t`, on the `server_wait` index, and a deep read posted after its wait ended is still taken.
- **S1:** nothing else acts on `disputes`. The about text, the reviewer's brief and the area page agree.
- **The pooled numbers:** the body matches the report row for row. That covers steady 6.0, the improvers at 24.2 and 48.3, returning
  players at 58.3, past the range 16.9, every engine-user row, both S2 columns, S4's points against main and S5's launch case (2,000
  sides, 84 vCPU-hours, US$6.06, about 570 a vCPU).
