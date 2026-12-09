# The tower lobby's counters open only on a tap (Eric, Dec 8, 10:40 p.m.)

Eric: "running up to either counter in here should not trigger it to open the menu. You should only be able to open the menu by
tapping on the counter or tapping on the one of the two guys in here. But right now it just like it auto opens the shop if you get
close enough to it, or it auto opens like the clerk. Never asked for that. Don't want it."

**Job (Opus, medium: one clear behavior change in the shop rooms, the town's lane; read docs/areas/battle-tower.md, town-square.md):**
1. In the Battle Tower's lobby, the clerk's card (TowerDesk) and the seal's shop (TowerShop) open only when you tap the clerk, the
   seal or their counter; walking up to them opens nothing. A tap from afar walks you there and then opens it (as today, if it does).
   `town/shops/ShopRoom.tsx` (talking range, `atKeeper`), `town/Town.tsx` ("Go to the tower" starting you by the clerk with his card
   open: that start puts you by him with no card).
2. Other shop rooms keep what they do until Eric answers (the director asked him).
3. Prove it: one focused check in an existing tower spec (walk up to each counter: no card; tap each: its card); fix any check that
   relied on walk-up opening (list it old → new). Typecheck; unit tests you touch.
4. About five lines in docs/decisions/; battle-tower.md updated; body in notes/pr-body.md (at most 25 lines).

Branch: claude/tower-tap-only from origin/main. Push work in progress at each real step. Commits end only with the `Claude-Session:`
line, no Co-Authored-By. Don't open a PR; send_message the director (session_01JuCWRuPpvjpkJLcU3sM3cR) with the head, then stop.
