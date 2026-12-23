# Squads on a phone: the screen after round 1 (finding 83, Dec 23)

Branch `claude/squads-after-relay` from main. `rules-common.md`, `docs/areas/squads.md`, `docs/rules/eric.md`; `layout/AUDIT.md` 83 on `claude/layout-audit` (pictures and cause arriving there).

**What a player sees (two real local matches on main 6b1dd7c0):** knocked out of Relay, you tap "Watch the bracket": on the three phones and the upright tablet the "Spectating" card and the bracket are drawn up into the board. "Queue again" and "Home" sit behind the board (on three of the four sizes they can't be tapped), the bracket's first rows lie over the « » arrows and the team clocks, and the screen doesn't scroll. After a win the "Through!" card does the like.

**Likely cause:** the Relay screen is locked to the screen's height (`styles.css`, "A phone (Relay)", near line 30770), counting on an empty panel under the board; there it holds the card and the bracket (334 px).

**Fix the cause:** whatever stands under the board has its own room at every key size and 1536 x 730, after a win and a loss, in Relay, Pairs and the final, while watching and while waiting for the next round. The board and the clocks keep their place and size as the card comes (nothing shifts); if it can't all fit, the part under the board scrolls, never the page, and "Queue again" and "Home" are in sight without scrolling. Computers and the tablet across are right: leave them.

Reproduce first with a check that fails on main (taps both buttons after a loss on the phone project; measures that no card overlaps the board). Lane: targeted. Sheet on `stills/squads-after-relay`, `pr-body.md` of at most 25 lines, a note of at most 100 words. `claude/tutorial-squads` draws the same screen and merges this in: keep the component's shape. Hand back the sha; don't open the PR.
