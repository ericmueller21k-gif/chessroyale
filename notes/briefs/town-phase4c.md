# Town phase 4, job C: the app loads by district. Fable, high. Targeted lane (full-e2e: it changes how the town loads).

Read `notes/briefs/rules-common.md` (load first, then show; no time caps), `notes/RULES.md`, `DESIGN.md` phase 4 on
`origin/claude/town-architecture`, and `docs/ideas/town-districts.md` (your plan; jobs A and B: #1066 merged, #1069). Branch
`claude/town-phase4c` from `origin/claude/town-phase4b` (merge main once #1069 lands). Do job C as the plan says: the start district,
`common` and the far copies of the rest load under the loading card; the rest's full pages load between frames (the picture service's
slice) as you near them, never inside a frame; a district far away can let its full pages go and show its far copy. The town must never
show a district with nothing drawn (its far copy at least, always, before the card lifts). A boss dungeon would be a district loaded
under the same card: say how in the decision note (no dungeon built). Measure before → after (load, frames walking across districts,
GPU memory). Decision note (about five lines), the area page. Commit AND push `.pr-body.md` (at most 40 lines) and `.done`
(`git add -f`), check `git ls-remote`, stop. No PRs, no comments. Commits end ONLY with `Claude-Session:` and your link.
