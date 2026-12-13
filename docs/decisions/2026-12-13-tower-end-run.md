# The clerk's "Start over" is now "End run" (Dec 13, 2026)

**Eric (Dec 11):** "We don't want it to actually like start a run for you. We just want it to end your current run ... if you want to
start another one, you click back on the clerk's menu to start."
**The call:** a new route, `POST /api/tower/end` (server `endTowerRun`): the same end as a replace (`newTowerRun` with `confirm`), without
the new run. Its tickets and items go (`endHoldings`), its floors count to the best (`towerFold`), its row goes, all in one batch, each
statement guarded so the batch is all or nothing. It is refused, as a replace is, while another floor of yours is under way or the run
hosts a party floor in a room. The button reads "End run"; it asks "End your run on floor N?" ("You'll lose the tickets and items you have
for this run…"). You stay by the clerk, and his card then shows Start. Start no longer replaces a run: if a run was begun on another device,
it says so and reads the card again (Continue, End run). Server code: the targeted lane, that part for review.
