# Town engine PR 2: the chips in the WebGL frame, one canvas (Dec 6, night)

First read `git show origin/claude/director-notes:notes/briefs/town-tonight-common.md` and follow it. Your job is **town-chips-gl**,
branch `claude/town-chips-gl`: the plan's **PR 2** row exactly. The edge chips drawn at the frame's end in the GL canvas, exactly
`CHIP_LOOK` (their faces on the atlas); the `.town-chips` canvas gone; the hidden "Go to …" buttons and `chipAt` taps as they are.
Eric's OK (Dec 6): "I don't care where that thing goes." The minimap stays as it is. Specs that read the chips' canvas move to reading
the GL frame (same checks, not loosened).
