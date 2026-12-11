# Split the town's area page (bloat sweep Dec 10, H2)

notes/pipeline-audit-2026-12-10.md, N2: docs/areas/town-square.md is 2,451 lines and about 54,000 words (about 70k tokens), and every
helper working in the town reads it (scripts/impact.mjs names it). Its detail grew there after PR bodies and decision notes were capped.

Docs only, light lane, about 45 minutes, branch claude/town-square-page-split from origin/main:
1. Move the world engine out into its own area page, docs/areas/world-engine.md (rooms on the engine, the pen, the lens, the
   lightmap): how it works today, where the code is, its settings, its tests, its lessons. Add it to docs/areas/README.md, and to
   scripts/impact.mjs's area map if that maps paths to pages.
2. Cut town-square.md to today's behavior: dated history lines go to docs/history/town-square.md (append, word for word), never lost.
   Target under 1,200 lines. Keep every rule Eric set and every guard test it names (docs/rules/eric.md), word for word.
3. Nothing in code changes. Check every link and path you move still resolves.

Run with LONG=1 for caps.sh's area-page cap (this is the split it asks for). Push at each real step. PR body in
docs/ideas/town-square-page-split-pr.md (what moved where, line counts before and after); don't open the PR. Commit messages end only
with your Claude-Session line (no Co-Authored-By naming a model). American English. Read notes/briefs/rules-common.md first.
Effort: medium (docs only). End with a short report.
