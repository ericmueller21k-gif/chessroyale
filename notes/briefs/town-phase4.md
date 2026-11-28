# Town structure, phase 4: only what's near. Fable, high (Eric, Nov 28: Fable never above high). Targeted lane (full-e2e: it changes what the town loads).

high (Eric's cap for Fable): the town's loading and drawing for every player; a bug is a broken or laggy town.

Read `notes/briefs/rules-common.md` (load first, then show; no time caps), `notes/RULES.md` ("Old phones aren't the target": the
iPhone 13 mini / 15 are the floor), `DESIGN.md` on `origin/claude/town-architecture` (§2, phase 4), `notes/briefs/town-phases.md`, phase
3's PR (#1060) and its review (`REVIEW.md` on `claude/town-phase3-review`). Branch `claude/town-phase4` from `origin/main` (after #1060).
Push at each real step; split anything over about 4 hours into jobs and say so.
0. **Phase 3's review nits first, one small commit:** the GLSL step lines and `stepLevel` from one table (no new pixel spec); the roof
   checks over both towns; a face of more than 4 corners always whole (`boxes.ts:547`), not cut wrong; the `Ctx.step` doc line.
1. **The grid:** placing, sorting and sight lines visit only the cells in reach, not the whole town.
2. **The ground on the GPU** (a mesh the GPU keeps, the camera's formula in the shader), if the measurements say it pays.
3. **Groups by district** with a half-size copy for far views: the start district loaded before the card lifts, the rest between
   frames (the picture service's slice). Eric's later idea (boss dungeons: a district you teleport into) should fit this without new
   loading code: say how in the decision note.
4. **A test plan with the town doubled:** frame cost and load within 10% of today's (Fable's method; the slowed phone and a computer).
Measure before → after. Decision note (about five lines), the area page. Commit AND push `.pr-body.md` (at most 40 lines: what changed,
player-visible, changed checks old → new, measured) and `.done` (`git add -f`), check `git ls-remote`, stop. No PRs, no comments.
Commits end ONLY with `Claude-Session:` and your link (no Co-Authored-By, no model names).
