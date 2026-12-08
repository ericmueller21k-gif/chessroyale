# Tower start tickets, round 4: the review's findings (+ Eric's answer on restarts, when he gives it) (Opus, effort xhigh: wallet paths)

Branch `claude/tower-start-tickets` (#1335, full lane). Commit on it, no force. The independent review (Dec 8) found no important bug.
1. **startTickets 0 breaks the seal's page** (server/src/tower.ts ~489: the ledger refuses a leg of 0 or a fraction, so
   `payStartTickets` throws and /api/tower/shop/visit 500s for every due climber). Return null before the SELECT unless
   `Number.isInteger(n) && n > 0`; add a test with it at 0 (and a core settings check that it's a whole number >= 0).
2. **Sell price** (tower-shop.ts ~507-523, ~727): a sale pays half of your latest buy for every copy held. Director's call: keep it
   (no net profit unless a price rises over 4x), and say "half of your latest buy's price" on the area page and in the Handbook if it
   says "half of what you paid".
3. **Test** (server/test/tower-shop.test.ts ~925): "Two tabs opening his page at once" runs after the first pay. Move the Promise.all
   before it and expect exactly one {earned: 100}.
4. **Eric's restart rule:** ONLY if the director's message says so (it will quote Eric).
Prove: typecheck, server tower-shop tests, core settings tests. `node scripts/impact.mjs --since`. Update notes/pr-body.md's checks.
Push, send_message to session_01JuCWRuPpvjpkJLcU3sM3cR, stop. Commits end with only `Claude-Session: <your session URL>`.
