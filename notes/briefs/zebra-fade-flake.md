# Flaky: zebra-home.spec's walk-out fades (crew-d's fade never seen)

Effort medium (one flaky check, its cause and a fix with proof). Opus. Push WIP at each real step.

## What happened
PR #1372 (CSS only: clocks, the 1 v 1 chip, the Squads strip, the boss dock and bar; nothing in the town) ran 1408/0/1. The flaky test
was `e2e/zebra-home.spec.ts:303` (phone), at :421: `zb.faded` lacked "crew-d". It passed on the retry. The test samples
`__shopZebra()` (packages/app/src/town/shops/zebra-people.ts:279-296) on every rAF (spec :328-356) and records a figure as faded when
its `alpha` is under 1 during the walk-out. `alpha` comes from `sceneFigs`, which only the town's own frame loop updates. Dec 8's lesson
on this spec (notes/STATUS.md, 1:30 p.m. Central Dec 8): CI's software-GPU phone draws the town at 0.4-0.8 s a frame. A fade shorter
than a frame can then pass between two drawn frames, so the figure goes from solid to gone. Suspected cause: test sampling, not a
player bug. Prove it either way.

## Job
1. Prove the cause: how long a goon's fade through the door lasts (settings), and that a slow-drawn town can skip it (for example,
   throttle the CPU or the town's frame rate locally and reproduce the miss).
2. Fix it at the cause so the check still means what it says, that every goon and Don fade out through the door and none pops out.
   Prefer making the check independent of the frame rate (for example, the hook reports what the walk-out decided for each figure:
   its fade's start and end, or the lowest alpha it computed, not only what was last drawn) over loosening it. Show the check still
   fails when a goon is made to vanish without a fade. If it turns out to be a real bug, fix that instead.
3. Run the spec locally a few times (phone) under the shared e2e lock.

Before you start: `node scripts/impact.mjs <the files you plan to change>`; before pushing, `node scripts/impact.mjs --diff`.
Lane: targeted. Branch: `git fetch origin main && git checkout -B claude/zebra-fade-flake origin/main`. PR body at most 25 lines to
`notes/pr-body-zebra-fade-flake.md` on claude/director-notes (never `.pr-body.md` or `.done` on your branch). Then report to the
director, session_01JuCWRsjucXVmvWfxQAC7Dn, by send_message. List changed checks old -> new. Read notes/briefs/rules-common.md
(branch claude/director-notes) first. Commit messages end only with your Claude-Session line. American English.
