Eric, Dec 7: "the first time you go to the shop ... Here's an extra 100 tickets to get you started" and "it shouldn't be showing you anything
in the shop ... come back when you've started a run". Dec 8: "sell it for half of what you paid for it"; "a third of the shops show a dice block";
"The tickets are based on the run. When your run ends, your tickets go to 0."
Full lane (tickets are a wallet the server keeps): please add `full-e2e`. No schema change. Decisions: `docs/decisions/2026-12-08-tower-start-tickets.md`,
`docs/decisions/2026-12-08-tickets-last-one-climb.md`.

**Changed**
- `TOWER_SHOP.startTickets` 100. `POST /api/tower/shop/visit` (his page opening) pays it once per climb that has won a floor (op
  `tower-start:<run id>`, guarded in its own statement), then answers the card and `start: {earned, total}`. Solo climbs and each party
  member's own copy; a host's guests none. With `startTickets` 0 or not a whole number above 0, nothing is paid and his page still opens.
- Round 5: **tickets last for one climb.** However a climb ends (out by a loss or a counted leave, floor 99, started over, a party copy its
  member agreed to end for a new party climb, each member's copy in a party's room), the account's tickets go to 0 in the batch that ends it,
  once: op `tower-end:<run id>` (reason `tower-end`), one leg of minus the balance as the statement reads it (ledger.ts `zeroStatements`), so a
  buy or visit racing the end leaves no negative and no double. **The restart farm closes**: starting over holds one climb's 130 at a time.
  Starting over replaces only the climb it read (one begun meanwhile makes it lose the race, asked again; same for a party's new run).
- The card's `climbing`. With no climb open and no tower party, his page is the seal alone: "Come back once you've started a climb." The
  server refuses a buy or refresh outside a climb (409, nothing spent); a tower party's page sends `party: true`. Selling stays open.
- Dice Block: `chance: 1 / 3`: on a third of visits at every floor from its unlock. Selling pays half your latest buy's price (the ledger).
- Docs: `battle-tower.md`, `accounts.md`, the player Handbook (the 100, selling, the best-move cap, and "Tickets last for one climb. When it
  ends, they're gone.").

**What players see:** the seal's 100 on the first visit after a won floor; outside a climb, his line alone; Dice Blocks more often; Sell for
half of what they paid; the purse at 0 after a climb ends (a solo floor 99's result says "You have 0 tickets."). Stills: director-notes
`notes/assets/tower-start-tickets/`.

**For Eric (round 5):** a solo climb and a party copy open together share one purse, so either one's end takes it all (zeroing only when no climb
is left would keep the farm open through a parked party copy). Bought items keep: they carry into the next climb, and the seal buys them back
for half with no climb open too, so up to three items' worth carries over.

**Checks changed (old → new)**
- `e2e/battle-tower.spec.ts`: "the seal's shop" routes `…/shop/visit`; "v2" starts a climb first; new "the seal outside a climb, and a climb's start tickets".
- Core `tower-shop.test.ts`: new: the Dice Block's share; `startTickets` a whole number, 0 or more. Nothing removed.
- Server `tower-shop.test.ts`: 8 new (start tickets) and, round 5, 3 new in "tickets last for one climb": each end path takes them once (started
  over, out by a loss and by a counted leave, a party's room, a party's new run, a host's guest keeping theirs, the end sent again); a buy or a
  visit racing an end; two tabs ending or starting over at once; the next climb paid its own 100. Earlier changes: buys open a climb first, party
  tests send `party: true`. Nothing removed.
- Round 5, changed: `tower.test.ts` "floor 99 won": its answer's `total` 2970 → 0, plus the `tower-end` leg and Bo's tickets 0 after his top.
  `tower-dice.test.ts` "once a run; a new run hears it again": pays the new climb its own tickets (they carried before).
- Guard tests in `docs/rules/eric.md`: none touched.

**Checks run (round 5):** typecheck passes; the whole server suite, 2574 pass; core tower-shop and the app's Handbook tests pass. No e2e run
locally: no tower screen or e2e check changed (the Handbook gains one sentence).

Lane: full (tickets are a wallet; `full-e2e`).
