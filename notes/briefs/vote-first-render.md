# The vote screen's first frame: no half-second freeze as it appears

Effort high (the vote screen's mount; every Crowd vote, raid, solo and Squads vote shows it). Opus. Push WIP at each real step.

## Why
Two helpers measured it on Dec 11 (Chrome trace, phone emulation, 4x CPU):
- #1368's helper: the first vote's render is 0.5-0.8 s as one task, and with no pawn art at all it's still 360-813 ms. The cost is
  Preact building the screen, the queue screen unmounting, and OwnBoard's size read forcing the first layout.
- #1367's helper: each screen's first layout (about 100-150 ms) is forced by OwnBoard's size read inside the render task. "Fixing one
  reader only moves it to the next."
Their trace tools are on `stills/solo-first-render` and `stills/crowd-pawns`; reuse them. Eric's rules: "Load first, then show: never lag
on arrival" (RULES.md, Nov 27-28), and simple beats flashy (Oct 14). Eric, Dec 11: keep going on real finds, and drop non-issues.

## Job
1. Measure on main: the vote screen's first appearance (solo vote, and a Crowd vote), the longest task and what it spends on. Name each
   share: building, unmounting, style and layout, OwnBoard's read.
2. Fix the cause so no task on the way in runs over about 200 ms at 4x. For example: read sizes before writing, or from a
   ResizeObserver or CSS instead of inside the render; build the screen during the queue's last moments (load first, then show); or
   split the work so the page can paint. Never defer work into the first seconds after it shows. If a share can't be cut without a
   redesign, say so and stop there: this is not a loop.
3. Measure again, before and after, in the PR body. Check the other screens that read OwnBoard's size the same way (match, Squads,
   duel) and fix them only if it's the same code. Keep every check; list changed checks old -> new.

Before you start: `node scripts/impact.mjs <real paths>`; before pushing, `node scripts/impact.mjs --diff`.
Lane: targeted. Branch: `git fetch origin main && git checkout -B claude/vote-first-render origin/main`. PR body at most 35 lines to
`notes/pr-body-vote-first-render.md` on claude/director-notes (never `.pr-body.md` or `.done` on your branch). Then report to the
director, session_01JuCWRsjucXVmvWfxQAC7Dn, by send_message. A decision note of about five lines. Traces on `stills/vote-first-render`.
Read notes/briefs/rules-common.md (branch claude/director-notes) first. Commit messages end only with your Claude-Session line.
American English.
