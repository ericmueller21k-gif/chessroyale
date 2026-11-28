# Town phase 2, the review's fixes (PR #1051, branch `claude/town-phase2`). Fable, xhigh. About 1.5 hours.

xhigh: the picture service and the atlas; a bug there is a broken or laggy town for everyone.

Read `notes/briefs/rules-common.md` (load first, then show; no time caps), CLAUDE.md, and the review: `REVIEW.md` on
`claude/town-phase2-review` (`git show origin/claude/town-phase2-review:REVIEW.md`). Work on `claude/town-phase2` (pull it first; CI is
green there, full e2e). Fix, each with a focused test (a unit test where it can be one; one check added to an existing spec, not a new file):
1. **The zero upload refused** (`paint-gl.ts` ~952): premultiply off around it, back on. A test that a reused place's padding is clear.
2. **A `make` that throws stops the service:** try/catch round it; that slot fails (not asked again until its stamp changes), reported
   once through the report/ops error path, the rest go on. If it happens under the card, the load still fails to the Retry card only
   if the picture was one the first frame needs; say what you chose in the decision note.
3. **The statues' close-ups:** make them under the loading card (in `askAhead`), so nothing in steps runs after the card. And a job in
   steps never blocks the queue: back of the queue after each step. Count every step in the report's "Between frames" ms.
4. **The roam's hollow check** (`town-street.spec.ts:693`): assert `between.ups` (0 after fix 3, or the honest bound) with the counts in
   its message; fix the comment at :697.
5. **Letting go that can't make room:** let go only pictures whose shelf band would fit it, and stop after a round that made no room
   (or give a shelf back once its last picture goes: your call, simplest wins). A unit test on the real atlas packing, not a fake.
Nits: all of them (clear `s.next.art` after settle; draw the nearest made size while a label's new key isn't ready; pick the boss's next
line in the tick, not the draw; a unit check on `tagPic`'s key including the kind; the stale words; the decision note to about 120 words).
Then: typecheck, the town unit tests, the town specs you touched (both projects), the `@perf` town tests once. Measure only what fix 3
moves (the empty town's frame, the load) and put old → new in `.pr-body.md` (update the existing body: changed checks too).
Commits end ONLY with `Claude-Session:` and your session link (no Co-Authored-By, no model names). Push at each real step. When done,
commit AND push `.done2` (`git add -f`) with a short list of what changed per finding, check `git ls-remote`, stop. No PRs, no comments.
