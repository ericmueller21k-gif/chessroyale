# Mockup B on every end page (Dec 13, 2026)

Eric, Dec 13, on the 1 v 1's new end page: "we want that on every other page… that's the better UI… unless there's a reason not to."

- **One layout for every end page.** `EndRewards` always draws the 1 v 1's layout now (the `plate` switch is gone): one spot for the
  earned numbers (RP first, then XP or its "No XP" line in its place), the page's own middle (the boss and your pawn, a tower floor's
  bosses, the 50 v 50's podium, your squad), then the plate, the coin strip, the quests and the buttons. The white XP box and its code
  are gone. Each page keeps its own content where it was.
- **Which pages get a rank row.** The 1 v 1, and the 50 v 50 and Squads (each with its own rank, `yourModeRank`): the emblem big at the
  left and the rank's bar in its color over the level's. The row is decided as the page first draws (an online, ranked 50 v 50 that
  isn't a party match, or a real Squads lobby, and you signed in with that mode's rank), so the plate never changes size. A match that
  moved nothing (only bots, unranked after all, fair play holding it) shows your rank standing still. Boss alone, raids, the tower and
  test lobbies have no rank: the level's row alone.
- **The level row alone takes the plate's full width**, as the 1 v 1's Weekly Cup page already did, rather than leaving an empty
  emblem column on its left. It is the same 36 px row in the same type, so a no-rank page is 44 px shorter than the old box's 80.
- **A Squads rank still waiting on the other squads** shows still and stays still when it comes after the bars have run. It never
  counts late, which would move a bar the player has already watched settle. The line above it (`SquadsRank`) says what changed.
- **A mode rank's count** is the 1 v 1's: `modeRankChange` (ranked.ts) turns the server's answer into a `RankChange`, counting from
  the rank now less the points (a leave's fee included) to the rank now. The modes share the 1 v 1's ladder.
- The 50 v 50 podium's own rank box and Squads' rank line stay as they were.

Checks changed (`e2e/xp.spec.ts`, none of them guards a rule in `docs/rules/eric.md`): the XP bar's fixed height 80 → 36 (the row);
the coin strip's height now its own 80 (it was read as "the XP box's height"); the top line's order gain · name · level, centered →
name · level · gain; the readout "160 XP" → "160 / 500 XP".
