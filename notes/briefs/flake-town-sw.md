# Flake: town.spec.ts:225, the next service worker never takes over (main, Dec 2). Opus, high. About 1 h

Main's run on e4d5f07d (run 46858572947, job 143381788947, phone) turned red: town.spec.ts:225 ("an old tab after a deploy") passed only
on its retry. It's the same failure as Nov 19 and the one the Nov 29 music-off fix aimed at. This time the test's own diagnostics say:
`the next worker's states ["installing","installed"]; now installing none, waiting /api/e2e/sw.js:installed, active /sw.js:activated,
in charge /sw.js:activated; the page's requests still on their way []`. So the next worker finished its precache, called skipWaiting
(sw-template.js:78) and sat "installed" for 60 s while **no page request was open**. Chromium activates a skipWaiting worker only when
the active one has no work in flight (any event: fetch, message, with a pending waitUntil or a reply still streaming).

Find what the OLD worker is still doing, and fix that cause (in the app if it's a real-user bug, e.g. a tab after a real deploy also
stuck on the old version; in the test only if it's the test's own doing). Candidates to rule in or out, cheapest first:
1. Requests the `open` map can't see: dedicated workers (Stockfish, the town's worker, if any), iframes. Log `context.on("request")` and
   a CDP `Network`/`Target.setAutoAttach` listener on every target, or the old worker's own view (a debug-only count of its in-flight
   fetch events, e.g. via a message the test asks for).
2. A respondWith whose network fetch keeps running after the page aborted (the `fetch(request).then(...)` branches at
   sw-template.js:186-235: the page's request ends, the worker's fetch of a big file goes on).
3. A message event's waitUntil(prune()) (sw-template.js:155; askEntry's 1.5 s per tab) stuck or repeated.
4. The new worker's install racing `brc-loaded` or the town's baked files.
Reproduce under load locally (`--repeat-each`, CPU throttling via CDP `Emulation.setCPUThrottlingRate`), under the shared e2e lock.
If it won't reproduce locally, run the test many times on GitHub's runners (batch.yml takes a script path: see docs/areas/ops.md
"Batch jobs on GitHub Actions"; or a temporary workflow on your branch) instead of guessing. Never raise a timeout or add a retry to hide it.

Branch `claude/flake-town-sw` from main. Write the story in `docs/history/lessons.md` (end) and its rules in `.claude/LESSONS.md` if it
was a real bug. Push `notes/pr-body.md` (what was found, the fix, proof: fails before / passes N of N after, the checks changed old →
new), end with a four-line report. Don't open a PR or wait on CI. Commits end only with `Claude-Session: <your session URL>`.
