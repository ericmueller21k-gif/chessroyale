# Vote rounds: pawns reset without marching back (Eric, Nov 28). Opus, high. Targeted lane. About 1 hour.

high: an animation and its timing on a screen with 100 pawns; lag here is what Eric is fixing.

Eric, Nov 28: "When it brings back all the 100 pawns, it always lags... when 100 move at once it gets a little glitchy, and honestly
that's just an unnecessary thing for us to do... maybe it's just a reset. Take all 100 once the vote's done, and then when the new vote
starts, they just disappear from the center and reappear at the bottom to be voted, or whatever, like the top and bottom... stagger
across like a second and a half."

Read CLAUDE.md, `.claude/LESSONS.md`, `notes/briefs/rules-common.md`, and the vote screen's area page in `docs/areas/`. The vote screen
is `packages/app/src/screens/Vote.tsx` (`VotePawn`; also check `DuelVote.tsx` and the crowd/boss screens for the same walk-back).
Branch `claude/vote-reset-pop` from origin/main.
1. Between vote rounds the pawns no longer walk back to their sides. When a vote is done they stay; when the next vote starts each pawn
   vanishes from the center and pops up in its place at the top/bottom (its side), staggered over about 1.5 s in total (a setting in
   `packages/core/src/settings.ts`). Reuse an existing pop or fade on the page (Eric, Oct 14: simple beats flashy; least code, least
   lag): CSS opacity/scale only, no per-frame JS for 100 pawns. Reduced motion: no stagger, just there.
2. Nothing hidden, nothing shifts: the vote zones and buttons keep their size and place during the reset.
3. Check it frame by frame with real taps (LESSONS: board/animation changes); one focused check added to the vote's existing e2e spec
   (no pawn moves between rounds; all back on their side by ~1.5 s). One still for the director (phone), optional GIF.
Decision note (about five lines), the area page. Commit AND push `.pr-body.md` (at most 30 lines: what changed, player-visible, changed
checks old → new) and `.done` (`git add -f`), check `git ls-remote`, stop. No PRs, no comments. Stills on an orphan `stills/vote-reset-pop`
branch. Commits end ONLY with `Claude-Session:` and your link (no Co-Authored-By, no model names).
