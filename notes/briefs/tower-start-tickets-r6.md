# Tower tickets, round 6: a fresh climb is a fresh climb (Opus, effort xhigh: the ticket wallet and items)

Branch `claude/tower-start-tickets` (#1335, full lane). Commit on it, no force, no rebase. Round 5 (28278a02) zeroes tickets at every
climb end (`tower-end:<run id>`, ledger.ts `zeroStatements`). Its report: bought items stay on the account, carry into the next climb,
and the seal buys them back for half even with no climb open.
Eric, Dec 8: "ticket, everything resets to 0. The tickets, the items, it's a fresh run is a fresh run ... So we don't need to save
anything in the server about ... what you have for the next one. It just gets wiped."
1. When a climb ends (every path round 5 covers, in the same batch, once), the climber's tower items go too: inventory empty, no
   sale value kept. Reuse round 5's guards; a sale racing the end can't pay after it.
2. No climb open: nothing to sell (refuse a sale with 409 "Start a climb to shop.", as buy and refresh). The closed page stays the
   seal alone.
3. Remove what only existed to carry things between climbs (sell price from older buys, etc.), if anything. Keep the ledger history.
4. Items in use mid-climb (Extra Life, Dice Block...) work as today within the climb.
5. Words: Handbook and area pages: "Tickets and items last for one climb. When it ends, they're gone." Decision note (~5 lines).
6. **A bought item's spot refills** (Eric, Dec 8: "I just bought an extra pawn and it didn't refresh. So when you buy an item, it
   refreshes the item that you just bought and puts a new one in its place."): on a buy, the server deals one new item into that
   same shelf spot (core `shopStock`'s rules for this floor: unlocks, the Dice Block's 1/3, no repeats it already avoids), stored like
   the rest of the shelf so a reload or a second tab shows the same; the page shows it in that spot (no shift; the refresh button and
   its count unchanged). A quick swap is fine (reuse an existing pop/fade if there is one). Test it (server) and add it to the seal e2e.
Tests: each end path empties items once; a sale racing an end; no sale outside a climb; the next climb starts empty with its 100.
Prove: typecheck, server and core tower tests, `e2e/battle-tower.spec.ts --grep seal` on phone if a screen line changes.
`node scripts/impact.mjs --diff`. Update notes/pr-body.md (checks old -> new). Push, send_message session_01JuCWRuPpvjpkJLcU3sM3cR, stop.
