# Main red: town.spec's "an old tab after a deploy" — the next worker installs but never takes over (Opus, high). About 1.5 hours.

high: the service worker every player runs; a slip strands a tab on an old version or breaks the town's load.

Main's run on 0e7d6c3c (Nov 29) turned red: `e2e/town.spec.ts:225` passed only on its retry. Its failure (the Nov 19 diagnosis, now
in the message): "the next worker's states ["installing","installed"]; now installing none, waiting /api/e2e/sw.js:installed, active
/sw.js:activated, in charge /sw.js:activated". So the next worker finished its precache and called `skipWaiting()`
(`packages/app/sw-template.js:78`), yet stayed waiting for 60 s. Not reproduced in 40+ local runs on Nov 19
(`docs/decisions/2026-11-19-flakes-town-chandy-vote.md`). Since Nov 28-29 the town loads by district and uploads strips between frames
(`town/district-load.ts`, the picture service), and the e2e build bakes the doubled test town (`TOWN_DOUBLED=1`): more fetch events go
through the old worker after the card lifts.

Read CLAUDE.md, `notes/briefs/rules-common.md`, `.claude/LESSONS.md`, `docs/areas/ops.md` ("CI e2e") and the town square page's
service worker part. Find why activation waits, at its cause. Chromium activates a waiting worker with skip-waiting only once the
active worker has no work in flight (fetch events whose respondWith hasn't settled, extendable message events like `brc-loaded`'s
`prune()`, and their `waitUntil`s): check which the old worker is holding (CDP's ServiceWorker domain, the worker's own timing logs in a
debug build, the requests in flight when the poll times out). Reproduce under CI-like load (CPU throttling, `--workers` as CI, the e2e
build with `TOWN_DOUBLED=1`), e.g. 30+ runs of just that test. Then fix the cause: in the app if a player's tab could be held on an old
version the same way (say what a player would see and for how long), or in the test if only the test's setup holds it (e.g. it
registers while the town is still loading). Never loosen the test's checks or lengthen its waits to get green. If you can't find the
cause, make the failure name what the old worker holds and stop. Branch `claude/flake-sw-takeover` from `origin/main`; a decision note
of about five lines; `.pr-body.md` (at most 40 lines: the cause, the fix, changed checks old → new, how many runs before and after);
commit AND push `.done` (`git add -f`), check `git ls-remote`, stop. No PRs, no comments. Commits end ONLY with `Claude-Session:` and
your link (no Co-Authored-By, no model names).
