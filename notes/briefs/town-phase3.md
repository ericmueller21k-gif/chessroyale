# Town structure, phase 3: the same look from fewer pictures. Fable, high. Targeted lane (full-e2e: it changes what the town loads).

high: drawing and rendering work; looks are checked on stills, and the old roofs stay if the new ones don't match.

Read `notes/briefs/rules-common.md` (load first, then show; no time caps), `notes/RULES.md`'s "Old phones aren't the target" (Eric,
Nov 28: the iPhone 13 mini / 15 are the floor), `DESIGN.md` on `origin/claude/town-architecture` (§2, phase 3), `notes/briefs/town-phases.md`,
and phase 2's notes (`docs/decisions/2026-11-28-town-picture-service.md`, `docs/areas/town-square.md`). Branch `claude/town-phase3` from
`origin/main` (merge main again before you finish: #1053, the phase 2 follow-up, may land meanwhile). Push at each real step.
1. **Roofs drawn as faces from one roof texture a building** (instead of a baked picture per roof per view), and **the darker step in the
   shader**, not a second copy of each picture.
2. **Stills first, before building it all:** one building done the new way, before and after at the same views (a phone and a computer,
   day and the darker step), on an orphan `stills/town-phase3` branch, and a note in `.mockup` for the director. Go on with the rest
   while the director looks; the director's word comes through a message. If roofs can't match the look, keep the baked roofs and do only
   the shader step (say so).
3. Measure (Fable's method, before → after): pixels 49.5 M → about 20 M; pages 15 → 6 or 7; download about 2.5 MB; GPU memory; load and
   frame on the slowed phone and a computer. The baked town's picture hash changes only where a roof or the darker step is drawn
   differently: say exactly what moved.
Decision note (about five lines), the area page. Commit AND push `.pr-body.md` (at most 40 lines: what changed, player-visible, changed
checks old → new, measured) and `.done` (`git add -f`), check `git ls-remote`, stop. No PRs, no comments. Commits end ONLY with
`Claude-Session:` and your link (no Co-Authored-By, no model names).
