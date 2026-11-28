# Town phase 2 follow-up (after #1051 merges). Fable, xhigh. One PR, targeted lane, about 1 hour. Branch `claude/town-phase2-followup` from main.

xhigh: the picture service; a bug is a silent boss or a broken town.

Read `notes/briefs/rules-common.md`, CLAUDE.md, and `REVIEW2.md` on `claude/town-phase2-review` (the delta review). Do:
1. **The cause of full text pages: a leaver's pictures are never let go.** In `api.others` (Town.tsx, told who `left`), drop their tags of
   every kind (render's `tagKeys`) and their look through the service. Unit test: a player leaves, their keys are gone and the place is
   free for the next. Then count again whether an emptied shelf must be given back; only if the count says so.
2. **A failed bubble silences its boss:** a boss whose next line's bubble failed gives that line up (`nextLine = null`), and a failed
   picture that isn't held is tried again after `RETRY_TICKS` (one rule, simplest). Unit test.
3. Nit 2: the roam's existing check also asserts both `close|` keys ready as the card lifts. Nit 3: one read of `__townTags()` right
   after the switch to 1x in the pixel-ratio test (your tag's `made` isn't 0). Nit 4: the recorder reset in its own describe. Nit 5: the
   two stale comments/doc lines.
Typecheck, the town unit tests, the touched specs on both projects. Write `.pr-body.md` (at most 30 lines: what changed, player-visible,
changed checks old → new) and `.done`; commits end ONLY with `Claude-Session:` and your link (no Co-Authored-By, no model names). Push at
each real step; at the end commit AND push `.done` (`git add -f`), check `git ls-remote`, stop. No PRs, no comments.
