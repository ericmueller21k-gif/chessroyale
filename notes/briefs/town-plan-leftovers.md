# Town engine PR 4: the plan's leftovers (Dec 6, night)

First read `git show origin/claude/director-notes:notes/briefs/town-tonight-common.md` and follow it. Your job is
**town-plan-leftovers**, branch `claude/town-plan-leftovers`, **based on `origin/claude/town-closed-blocks`** (it changes how buildings
are planned near the camera). The plan's **PR 4** row exactly: items in reach as typed arrays with anchors made once; only items on
screen sorted, by insertion from last frame's order; `nearCut` over that list. Checked: the same order as `sortFarFirst` every frame of a
walk (old and new side by side). No pixel changes.
