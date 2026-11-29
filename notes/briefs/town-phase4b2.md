# Town phase 4, job B, round 2: one full page a district, and job A's review nits. Fable, high. Same branch, same PR.

Read `notes/briefs/rules-common.md`, `notes/RULES.md`, job B's `.pr-body.md` and `.done` on `claude/town-phase4b`, and job A's review
(`REVIEW.md` on `claude/town-phase4-review`). Work on `claude/town-phase4b` (merge origin/main first: #1066 is merged).
1. **The director's call on your question:** one full page a district (not a group's page), so a player's town is about 36 files, not
   66: fewer files than today's 48, so the load is no slower (Eric's rule: load first, then show; a load no slower than today's).
   What several districts draw stays `common`. Adding a building changes its district's file only: say so in the decision note.
   Measure files, bytes, fetch-and-decode and tap-to-first-frame before (main) and after, taken in turn.
2. **Job A's review nits** (one small commit): the decision note's "costs the same" → "the same on a phone, about 0.2 ms more on a
   computer"; `render.ts:695` "exactly" → "at least whenever it's planned"; `nearIds` sized `statics.length`; a word in `gridState`'s
   doc that `missed` checks boxless items only (box-backed ones are covered by the box check).
Update `.pr-body.md` (at most 40 lines, the numbers re-measured) and the docs. Commit AND push `.done2` (`git add -f`), check
`git ls-remote`, stop. No PRs, no comments. Commits end ONLY with `Claude-Session:` and your link.
