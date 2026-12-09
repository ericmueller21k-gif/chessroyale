# The tower lobby: counters open only on a tap; walls close in the areas behind them (Eric, Dec 8, 10:40-10:50 p.m.)

Eric: "running up to either counter in here should not trigger it to open the menu. You should only be able to open the menu by
tapping on the counter or tapping on the one of the two guys in here. But right now it just like it auto opens the shop if you get
close enough to it, or it auto opens like the clerk. Never asked for that. Don't want it."

Eric, on the other shops: "No, you can just keep the other ones like they are. That's fine. This one needs to be kept this way
because it's too sensitive to trigger it." And, with `notes/assets/tower-blur/eric-counters.png` (claude/director-notes): "let's close
the gap here on the sides of the shop and of the clerk. Like, make it look good too... see how the walls already cover it on the
right? We just need to add another wall. And then I guess since they would need technically a little door to get through, maybe just
like what looks like a door on both sides... they should have a closed off area." (The open gaps: between the clerk's counter's
inner end and the elevator's wall, and between the elevator's wall and the shop's counter's inner end; the room's side walls
already close their outer ends.)

**Job (Opus, high: a behavior change plus new room art in the tower's pixel style; the town's lane; read docs/areas/battle-tower.md,
town-square.md, `.claude/LESSONS.md`):**
1. In the Battle Tower's lobby, the clerk's card (TowerDesk) and the seal's shop (TowerShop) open only when you tap the clerk, the
   seal or their counter; walking up to them opens nothing. A tap from afar walks you there and then opens it (as today, if it does).
   `town/shops/ShopRoom.tsx` (talking range, `atKeeper`), `town/Town.tsx` ("Go to the tower" starting you by the clerk with his card
   open: that start puts you by him with no card).
2. Other shop rooms keep opening on walk-up (Eric: keep them as they are).
2b. **The walls:** a short wall from each counter's inner end back to the back wall, in the room's own style (the dark paneling with
   the gold trim the side walls use), each with a small staff door drawn in it (closed), so the clerk and the seal stand in
   closed-off areas. Walls block walking like the room's others. **Mockup first:** a still of the lobby with both walls at a phone and
   a computer size to `reports/screenshots/tower-tap-only/`, send_message the director, and wait for the go before wiring it in.
   The figures keep their sizes and nothing else in the room moves.
3. Prove it: one focused check in an existing tower spec (walk up to each counter: no card; tap each: its card); fix any check that
   relied on walk-up opening (list it old → new). Typecheck; unit tests you touch.
4. About five lines in docs/decisions/; battle-tower.md updated; body in notes/pr-body.md (at most 25 lines).

Branch: claude/tower-tap-only from origin/main. Push work in progress at each real step. Commits end only with the `Claude-Session:`
line, no Co-Authored-By. Don't open a PR; send_message the director (session_01JuCWRuPpvjpkJLcU3sM3cR) with the head, then stop.
