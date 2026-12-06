# Chess Town: the core engine plan (Dec 6)

You are a planner for the HunChess director (repo ericmueller21k-gif/chessroyale). Opus, effort **high** (design that needs judgment
about rendering and the frame loop). Read-only on code: no code branch, no PR. Your one output is a plan file. Nobody answers
questions while you run: make the calls yourself, write each one down. Don't message the director: it reads your file.

## Eric's words (Dec 6)
- "i honestly care most about this town not being laggy any more its a joke."
- "the lag was and has always been on my laptop ... without battery" (his laptop on battery power).
- "it doesnt matter which device it is, good code will fix the issue."
- Earlier the same day: "I'm open to having the town kind of rebuilt ... having a core sort of code base of how the town and buildings
  and movement and everything is done", so that future buildings and features plug into it.

## Read
CLAUDE.md (simple beats flashy; the computing priorities), `.claude/LESSONS.md`, `docs/rules/eric.md`, `docs/areas/town-square.md`,
`notes/town-render-neon.md` on branch `claude/director-notes` (an outside review: 11 findings and 5 structural items), and the town
code on `main` (`packages/app/src/town/`) **and** on branch `claude/town-render-pass` (a pass in flight that fixes the 11 findings;
read its commits and `scripts/town-render-pass.mjs`, its measuring script). Don't plan what that pass already fixes.

## The plan to write
`notes/town-engine-plan.md` on `claude/director-notes` (fetch, add the file, commit, push; the message ends only with
`Claude-Session: https://claude.ai/code/session_01JuCWRuPpvjpkJLcU3sM3cR`). Aim for 2 to 4 pages:
1. **Where the frame time goes after the pass**, from the code (and the pass's numbers if it has pushed them): per part (ground,
   buildings, figures, overlays, lights, CPU vs GPU). Say what is measured and what is estimated.
2. **The core engine** Eric asked for: the few modules the town should be (for example: a static scene built once per load: walls, roofs,
   signs and props as GPU buffers; a per-frame part that only moves the camera and the figures; one draw path; one canvas), what each
   owns, and how a new building or feature plugs in. Keep the town looking exactly as it does now: no visible change unless one is
   named, small and worth it.
3. **The build order as small PRs** (each about a day or less for one Opus helper at effort high, each shippable alone, each with
   its before -> after measurement at a laptop window, 1360 x 948 at DPR 2, CPU 1x, 2x and 4x, plus the town's existing @perf specs):
   biggest measured win first. For each: the files, what changes, the risk, the checks that guard it (stills against stills, the town's
   e2e specs), and the expected gain.
4. **What we can't measure here** (the headless runner's GPU is software) and the simplest way Eric can check it on his laptop (for
   example the town's frame report, `__townReport()`, behind a switch he can open).
Budget: about an hour and a half. End with a 3-line report.
