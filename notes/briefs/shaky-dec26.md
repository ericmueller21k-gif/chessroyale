# Three tests that passed only on their retry on main (Dec 26)

Read `rules-common.md`, CLAUDE.md, `.claude/LESSONS.md`. Branch `claude/shaky-dec26` from main. Main run at 8a50b3996 (logs: `gh api
repos/ericmueller21k-gif/chessroyale/actions/jobs/<id>/logs`): 2,176 passed, three on the retry, phone project, slow machines.

1. `e2e/friends.spec.ts:739` (job 160835695494): "Invited. The invite lasts 10 minutes." still hidden after 5 s. My guess: the invite's request took
   longer than 5 s (any `/api/` request has 15: `patient(page)`). Prove it: hold the request and see the same error.
2. `e2e/tutorial-box.ts:71`, crowd (job 160835695516): step `line`, at 1024 x 768: the narrator's box over "Previous move" (nav-btn). **This one may be a
   real fault in the game**: does his box stay there, or pass over it for a moment as the window changes size or as the step starts? `line` is new
   since #1850 (Dec 26). #1853 has changed the kit since; look at today's main. If a player could see it, fix the game, not the test.
3. `e2e/hidden-boss-room.spec.ts:219` through `silly-fit.ts:124` (job 160835695531): the Goose's line on the small phone read as "not shown", its box at 0,0.
   My guess: the bubble was taken away or drawn again between placing the line and reading it. Find what did it. (LESSONS: the bubble test waits for a NEW
   bubble.) Again: a real blink a player could see is fixed in the game.

For each: reproduce the failure first (slow the CPU, hold a request, step the clock), then fix the cause, then show it passing repeated 5 times under the same
slowness. No longer waits as a blind cure, nothing skipped or loosened. These aren't guards in `docs/rules/eric.md`; check that before you edit one.
Targeted lane. One decision note only if the game itself changes. Push once; message the director: cause and fix of each, the head, a PR text under 40 lines
with changed checks old → new, what you didn't check. Don't open a PR or wait on CI. A test still failing for a reason you couldn't reproduce: say so.
