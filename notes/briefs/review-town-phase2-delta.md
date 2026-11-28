# Delta review: town phase 2's fixes (PR #1051, `claude/town-phase2`). Opus, xhigh, read-only. Full lane. About 30 minutes.

xhigh: the picture service and the atlas; a bug there is a broken or laggy town.

Read `notes/briefs/rules-common.md`, the first review (`REVIEW.md` on `claude/town-phase2-review`) and the author's `.done2` on the
branch. Review `git diff b8c25689..origin/claude/town-phase2` (the fixes only). For each of the 5 should-fix and the nits: fixed, at
the cause, and its test would fail without the fix? Then anything the fixes broke:
- the close-ups under the card (the load can't hang on them; a lost context remakes them; `onFail`'s Retry rule is right: who's here
  never keeps you out, a sign or name failing gives Retry);
- the steps-to-the-back queue (no job starves, the report counts every step);
- `fits`/`shelfTakes`/`placeOn` (the painter places exactly as before for every picture that fit before; no regression in the baked town:
  same pixels);
- `pickLines` in the tick (online and solo; a boss can't go silent from it);
- `nearestMade` (never draws a freed picture).
Also weigh the author's open item: a picture no shelf of a full group takes waits for good (a boss stays silent). Is it reachable in a
real session (count a phone's text pages against a long busy town), and is it a blocker or a follow-up?
Write `REVIEW2.md` (blockers, should-fix, nits with file:line and a failing case; Checked; Not reached) on `claude/town-phase2-review`;
commit AND push with `.done2` (`git add -f`), check `git ls-remote`, stop. No code fixes, no PRs, no comments.
