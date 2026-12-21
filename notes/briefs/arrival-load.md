# Brief: 1,000 players arriving at once (Dec 21, the top launch blocker)

Full lane (`full-e2e`, an independent review after): accounts and sign-in. Branch `claude/arrival-load` from main. Read rules-common.md, wave-dec21.md (rules 4 to 8),
notes/launch-check-2026-12-21.md item 1, docs/areas/ops.md and accounts.md, reports/load/staging-1000-dec.md and its decision note, and #1505.

On Dec 17, 677 of 1,000 simulated players failed on arrival: "D1 DB is overloaded". An arrival costs about 62 database statements, 37 of them in `/api/me`.
One of that report's nine fixes is merged.

1. **Count first:** a test that counts the statements each arrival call makes (first visit, returning, signed in), so the number can't creep back up.
2. **`/api/me` reads each table once.** Batch, share and drop what the page doesn't use at arrival. Same answer, byte for byte, held by a test.
3. **An overload answers "busy":** the client waits and tries again by itself, spread out so retries don't make a second wave, and the player sees a plain waiting line in the
   place that exists for it, never an error or an empty account. Nothing is ever written on a guess after a failed read.
4. The report's other fixes, best first, as long as each is small. Say which you left and why.
5. **Measure locally** before and after with scripts/load (local only), players signed in too. **Don't run staging:** it costs Eric money, and the director is
   asking him. Leave the exact commands and expected cost.

account-smalls and champion-shop edit accounts.ts too: small, separate edits. PR body to notes/pr-body-arrival-load.md. About 3 hours.
