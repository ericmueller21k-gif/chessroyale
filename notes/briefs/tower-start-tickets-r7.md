# Tower tickets, round 7: the delta review's findings (Opus, effort xhigh: wallet and items)

Branch `claude/tower-start-tickets` (#1335, head e24cbaf5). Commit on it, no force, no rebase. The delta review (Dec 8, rounds 4-6):
**I1 (important): a new party climb carries into its first floor the items its own commit takes.** tower.ts:1352 `preparePartyFloor`
reads every member's carried items into prep.settings.towerItems; tower.ts:1498 `commitPartyFloor` (plan "new") zeroes those members'
items (`endHoldings`) in the batch that begins floor 1; the room is made from prep.settings before the commit (squads-do.ts:934), so the old
items land on the board; their use is refused (n = 0, lobby-do.ts:1125 ignores the refusal): a free use of each, and the menu shows items no
longer held. Fix the cause: for plan "new", items of the members in plan.ends never reach the new floor's prep (the reviewer suggests
carriedItems only for uids not in plan.ends). Test: extend tower-shop.test.ts:1345 to expect `read.prep.settings.towerItems` holds none of
the ended members' items; it must fail before the fix.
**m1 (minor): an item given back after your climb's end.** newTowerRun (tower.ts:627) with confirm doesn't refuse while a floor of yours is
under way elsewhere (your party copy's floor, a host's floor you're a guest on); start over solo in another tab, leave the party floor free
before its 2nd move, giveBackFree (tower-shop.ts:404) returns the used item after the end. Fix: refuse the confirm-start while `floorElsewhere`
finds a floor of yours under way (the same words the app already shows for a floor elsewhere, if any). Test it.
**n2 (nit):** a buy refused after a start-over ended the climb reads "Not enough tickets"; check `shopClosed(after)` for the message as the
sale does. **n1 (nit, no change):** an old roll's stored shelf downloads as []; say so in the decision note in one line.
Prove: typecheck, server tower-shop/tower/tower-items/tower-dice/account-data, core tower-shop. `node scripts/impact.mjs --diff`.
Update notes/pr-body.md's checks (keep it under 40 lines). Push, send_message session_01JuCWRuPpvjpkJLcU3sM3cR, stop.
Commits end with only `Claude-Session: <your session URL>`.
