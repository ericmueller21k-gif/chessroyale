# Tower start tickets, round 2: the closed shop keeps its boxes, greyed (Opus, effort high: a screen with logic, on a wallet PR)

Branch `claude/tower-start-tickets` (4 commits on main 67d82095; read its PR body `notes/pr-body.md` and
`notes/assets/tower-start-tickets/closed-key-sizes.png` on `claude/director-notes`). Commit on the same branch, no force.

**Fix:** outside a climb, the seal's page shows only the seal ("Come back once you've started a climb.") and drops the shelf, the
chosen item's box, the Inventory, Buy and Refresh items. That breaks Eric's standing rule (CLAUDE.md, "Nothing hidden, nothing shifts";
docs/rules/eric.md): containers keep their size and place, and a button or panel shows greyed until it applies. So the closed page is the
same layout as the open one at every key size: the seal's box with his line; the shelf with today's three items shown but greyed (no
prices tappable), the item box, the Inventory with what you carry, **Buy** and **Refresh items** greyed and not tappable, and the line
under the buttons saying why ("Start a climb to shop."). Nothing moves between closed and open. The server keeps refusing a buy outside a
climb if it accepts one today only by accident: make it refuse (a clear message), since the page can't send one any more. Update the
existing e2e check for the closed page (old → new in the PR body) and the area page `docs/areas/battle-tower.md`.

**Hold for Eric (don't build yet):** restarting a climb after each floor-1 win pays 130 per win. The director is asking Eric whether to
close that; a follow-up message will say what to build, if anything. Don't change the 100's rule in this round.

Prove: typecheck, the unit tests you touch, `npx playwright test e2e/battle-tower.spec.ts --grep seal` (phone and desktop), and a new
key-sizes sheet of the closed page (`node scripts/key-sizes.mjs <out.png> <path>`), into `notes/assets/tower-start-tickets/` on your
branch (the director moves it). `node scripts/impact.mjs --since` before pushing. Update `notes/pr-body.md`. Push, send_message to
session_01JuCWRuPpvjpkJLcU3sM3cR, stop. Commits end with only `Claude-Session: <your session URL>`. American English.
