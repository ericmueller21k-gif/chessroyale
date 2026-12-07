# Town engine PRs 6 and 7 (first half): the ground's haze and the snow on the GPU (Dec 6, night)

First read `git show origin/claude/director-notes:notes/briefs/town-tonight-common.md` and follow it. Your job is
**town-ground-snow-gl**, branch `claude/town-ground-snow-gl`: the plan's **PR 6** row (the horizon's haze and the rim's edge in
`ground-gl.ts`'s shader: no stencil clip, no strips) and the first half of **PR 7** (flakes made once as a buffer, moved in the shader by
time, sway and the camera's accumulated turn; a flake back at the top takes its place from a hash of its number and its round: the
named change). Do NOT do PR 7's clean-up (deleting `?scene=cpu` / `?ground=cpu`): the director's call later. Tests that hold frames
and read the flakes (Nov 30's pixel-ratio round trip) must pass as they are.
