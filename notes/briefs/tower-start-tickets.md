# Battle Tower: 100 tickets to start a climb; the seal outside a climb (Opus, effort xhigh)

Effort xhigh: it moves tickets (the tower's currency, written only by the server through the ledger) and may touch stored data.

**Eric, Dec 7:** "make it a rule when you start that you get 100 tickets. ... after your first round, you still get your 30 tickets for
clearing a floor ... then the first time you go to the shop [in that run] ... he says like, oh, it's your first time. Here's an extra 100
tickets to get you started. Or the clerk could just give you 100 tickets when you start your run, whatever. I don't care which way." And:
"if it sees that you're not currently in a run ... it shouldn't be showing you anything in the shop ... He can just say like, come back
when you've started a run." (Ticket pay is already 30 a floor won, up to 40, and the Crystal Ball 10: PR #1327.)

**Do (server first, then the seal):**
1. **The 100:** once per climb (run), paid by the server through the ledger as one op keyed by the run (so a retry or a second visit
   never pays twice), on the **first visit to the seal's shop in a climb that has won at least one floor** (it matches Eric's order and
   means starting and dropping climbs can't farm it for free). Put the amount in `TOWER_SHOP` (`startTickets: 100`) and the rule in its
   comment. The seal says it as it's paid (a new line in his voice, e.g. "First time at my counter this climb? Here's 100 tickets to get
   you started."), and the purse shows the new total. Party climbs: say what you chose (each member once per climb) and why.
2. **Outside a climb:** with no climb under way, the seal's page shows no shelves, prices or Buy; he says a line like "Come back once
   you've started a climb." (Eric's own exception to "nothing hidden"; name it in the decision note.) Check what the shop does today
   in this case first and keep whatever already works.
3. If this needs a new column or table (the run's "paid" mark), it's a D1 migration: follow `docs/areas/accounts.md` and the migration
   checks; prefer reusing the ledger's op key so no schema change is needed, and say which you did.

**Checks:** server unit tests (paid once per climb, never twice on a retry or second visit, never before a floor is won, never outside a
climb, a party's members), one focused e2e check in `e2e/battle-tower.spec.ts` (the seal outside a climb shows no shelf; the first visit
after a won floor shows +100). Typecheck and the unit tests of the packages you touch. `node scripts/impact.mjs` first, `--diff` before the
last push.

**Lane:** full (tickets; the director adds `full-e2e` and an independent review). Branch `claude/tower-start-tickets` from origin/main.
A decision note under 250 words with Eric's words; `docs/areas/battle-tower.md` updated. Push at each real step. PR body (40 lines at
most; checks old -> new) in `notes/pr-body.md` ON YOUR BRANCH, push, stop. Don't open a PR. Commits end with only
`Claude-Session: <your session URL>`. American English.
