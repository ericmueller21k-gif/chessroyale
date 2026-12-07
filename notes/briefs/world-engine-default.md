# The 3D town becomes the town: the world engine on by default, all five looks kept (Opus, effort high)

Effort high: drawing and the frame loop change for every player, and every town spec now runs on the new engine.

**Eric, Dec 7 (about 5 p.m. Central), after trying the preview at `/town?engine=3d`:** "go keep all five". The director's plan he said go
to: make the 3D town the default on hunchess.com, keep the old one behind `?engine=old` for a week as a fallback, keep all five look
changes (`pools`, `glow`, `skyEase`, `camEase`, `sunSide`), run the whole suite on the PR, merge.

**Start from** branch `claude/world-engine` (head fdc49dc0; 37 commits ahead of main, 88 behind). Read its PR body
(`notes/pr-body-world-engine.md`), its decision note (`docs/decisions/2026-12-06-world-engine.md`) and `docs/areas/town-square.md`,
"The world engine". Read `.claude/LESSONS.md` and `docs/rules/eric.md` first. Run `node scripts/impact.mjs` on what you plan to change.

**Do:**
1. Merge origin/main into `claude/world-engine` (a merge commit, never a rebase or force-push). Resolve conflicts keeping both sides'
   intent. Push.
2. The default: `/town` draws with the world engine. `?engine=old` (anyone's) draws the old town. `?engine=3d` keeps working (it's the
   default now). Write the removal date of the old way (Dec 14) in the decision note and the town page. No WebGL, or the 3D engine fails
   to start: decide what the player gets, consistent with the town's "never falls back to today's town" rule (`town/gl-fail.ts`), and
   write the call down.
3. The five looks stay on by default. Confirm `feel.ts look3d` has all five on, and that `?look=none` still turns them off.
4. Every e2e spec that opens the town now runs on the 3D engine. Run the town specs (`node e2e/ci-select.mjs files <your paths>`) and
   fix what fails at its cause. Where a check read the old renderer's internals, point it at the 3D equivalent and list it (old → new).
   **If a guard test named in `docs/rules/eric.md` would need to change, don't edit it:** write what and why in `notes/pr-body.md` and
   stop there; the director asks Eric. Never skip, disable or quarantine a test, and never pin a spec to `?engine=old` to get it green
   (the specs test what players see). A spec that exists to test the old town itself may use `?engine=old`; say which and why.
5. Frame rate: the `@perf` town specs (`npx playwright test --grep @perf --project phone`, and the computer project) on both engines;
   put the numbers in the PR body.
6. Every key size: `node scripts/key-sizes.mjs notes/assets/world-engine-default/town.png /town`. Look at each cell. The pawn, the
   bosses' figures and the rides keep their size against each other. One full phone still and one computer still for Eric, at dusk
   or night so the looks show. Stills only under `notes/assets/world-engine-default/` (never under docs/).
7. "Not in 3D yet" (sun, moon, stars, clouds, an item's loop frames, the "zzz", a statue's close-up, run droplets, ride trails, snow
   caps on walls): list them in the PR body as follow-ups. Don't build them in this PR.

**Lane:** full (the director adds the `full-e2e` label). The decision note (the existing world-engine one, updated) stays under 250
words; the town page updated in the same PR. Push at each real step. Run `node scripts/impact.mjs --diff` before the last push. Put the
PR body (40 lines at most: what changed, what a player sees, checks changed old → new, perf numbers, follow-ups, stills' paths) in
`notes/pr-body.md` ON YOUR BRANCH, push, and stop. Don't open a PR or wait on CI. Locally run only the specs you change or that fail,
under the shared e2e lock; CI runs the rest. Commits end with only `Claude-Session: <your session URL>`, no Co-Authored-By. American
English and American words. Big output to a file; read its tail.
