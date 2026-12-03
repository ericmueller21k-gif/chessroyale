# Brief: fix the money audit's findings (Fable, Dec 3)

Model Opus, effort xhigh (coins, rewards, payments: full lane). New branch `claude/money-audit-fixes` from main. Push at each real step;
don't open PRs or wait on CI. Read CLAUDE.md, docs/rules/eric.md, docs/rules/writing.md, .claude/LESSONS.md, docs/areas/payments.md,
shop.md, accounts.md, docs/decisions/2026-11-30-legal-calls.md. The audit: `git show origin/review/fable-money:review.md` and its probes
in `probes/probe-money.test.ts` (7 tests, all fail on main): each fix makes its probe pass (adapt a probe into a real test where the
probe's expectation is the right rule; say where you disagreed with one and why).

Fix, in this order, committing each:
1. **`PAYMENTS.live` is the server's switch** (the audit's "first change"): while off, `buyAnswer` refuses with its own line, no
   band question is asked or stored, `recordCheckout` and the stand-in checkout refuse, and the coin screen says packs aren't on sale
   (greyed, not hidden: eric.md). `TEST_SWITCHES` paths stay test-only.
2. **Solo pays nothing on the device's word alone** (issue 1, live today: `/api/xp/solo/start` + `/api/results` farms the daily cap;
   `/api/boss/solo/start` + `/finish` farms boss tokens). Make the server check what it can cheaply: the full move list replayed with
   the chess rules (legal, ends as claimed: mate, resign, flag, draw), its length and the claimed mode consistent with the start, the
   time plausible for that many moves. Then decide, with the reason in a decision note, whether a boss win also needs a server
   spot-check of a few of the boss's moves against its brain (CLAUDE.md's computing priorities: a check that must be beyond any
   player's reach may use our servers; size the cost), and do it if cheap. No device-only checks for money. Keep the solo screens
   unchanged for an honest player.
3. **Refund count, hold and chargebacks follow the identity** (issue 4): kept by hashed identity like `closed_identities`, so Delete
   account and sign in again doesn't reset them. Update the privacy page's retention line if what's kept changes.
4. **Buying below zero** (issue 3): Buy greyed with the reason while the balance is below zero (or the card shows what you'd really
   get; pick the simpler, record why), and the refund message never says "spent" when it isn't.
5. **A refund that fails after taking the coins** (issue 5): never leaves the purchase so that a later chargeback counts against the
   player or takes spent coins below zero; the terms' promise ("doesn't count against you") holds. A retry where there's somewhere
   to run it; otherwise mark it so the chargeback path knows.
6. **What's promised and not done** (section 2): the Handbook and shop card agree on the key price; the claw machine's odds shown
   where the terms promise every crate's odds; sales records erased after 7 years (or the page says what's true); the month's
   limit turns at midnight in the stated zone (or the text says UTC). Copy follows docs/rules/writing.md.
7. **One log line a day: coins minted by reason, coins spent** (section 3, "missing"), from the ledger. Skip the rest of section 3
   (Stripe, the coin sink, the order-number column) and list them in the PR body as follow-ups.

Tests: typecheck, the unit tests of the packages you touch, the probes turned into tests, the touched e2e only where a screen
changed (one focused check in an existing spec). Map new files in e2e/areas.json. Decision notes: one per call, about five lines,
in docs/decisions/. Update docs/areas/payments.md and shop.md. PR body to `notes/pr-body-money-audit.md` on branch
`claude/director-notes` (lane: full, label full-e2e; player-visible changes; checks changed old → new). Report in 5 lines.
