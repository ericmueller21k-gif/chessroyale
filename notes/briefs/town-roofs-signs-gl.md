# Town engine PR 3: roofs and signs from the scene (Dec 6, night)

First read `git show origin/claude/director-notes:notes/briefs/town-tonight-common.md` and follow it. Your job is
**town-roofs-signs-gl**, branch `claude/town-roofs-signs-gl`, **based on `origin/claude/town-closed-blocks`** (the rows as solid blocks;
its roofs' cut at the camera's near plane), not on the walls branch. The plan's **PR 3** row exactly: roof faces (whole or their halves)
and the light step's blend from slots; walls' glows with them; each sign's lettering one picture laid on its wall's slots, continuous.
Take the earlier helper's signs commit `872adc11c` (branch `claude/town-solid-buildings`: a home's lettering at its front's own scale,
growing and shrinking with the building, no snapping or vanishing) as the look to match: the named change, stills of the Battle Tower's
sign walking up to it, before and after. Keep the closed blocks' near-camera behavior exactly.
