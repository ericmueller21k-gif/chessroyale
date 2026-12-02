## e2e: the local server starts above the browsers (live-window:24's flake)

**Found:** main's run on cbd12ee6 went red on a retry-only pass of `live-window.spec.ts:24` (PLAY not on home within 5 s of `goto`). Home
waits on `/api/auth/config` and `/api/me`, and the local e2e server didn't answer in that window: the test's own `/api/live` fetch took
4.7 s, then wrangler logged "recovered on attempt 2 after a dropped connection". Not an app bug. The server shares the CPU with two
browsers drawing the town: in a helper's container (root cgroup, autogroups, a session per browser) it sat runnable at 0% CPU for up
to 16 s; on CI's container (its own cgroup, no SYS_NICE) it got a thin share, stalling 1.9 to 3.9 s on 8 of 8 batch reruns of shard 3.

**Fix:** as root, `playwright.config.ts` starts wrangler with its session's autogroup and its nice at -10 (silent where not allowed), and
e2e.yml's shard container gets `--cap-add=SYS_NICE` so the nice takes on CI (not `perf`). With it, Chromium also raises its compositor
threads to -8 and audio to real time on CI, as it does for root anywhere; the server's -10 stays above them.
docs/decisions/2026-12-02-e2e-server-autogroup.md; lesson in docs/history/lessons.md and .claude/LESSONS.md; ops.md updated.

**Proof** (a probe asking `/api/status` every 100 ms; a stall is an answer over 1.5 s):
- Local, town-chat beside live-window on 2 cores: before 136 to 850 stalls a run (worst 3.5 to 16.6 s), 1 to 2 failures; after 0 stalls
  in 12 minutes (worst 870 ms).
- CI's image on GitHub's runners, shard 3's files: as CI is today 8 of 8 runners stalled (worst 1.9 to 3.9 s); with SYS_NICE and the
  renice 2 of 3 runners had none and one reached 2.2 s.
- live-window:24 passed 22 of 22 on those reruns (it needs a stall over 5 s as home loads), and 2 of 2 locally with the final config.
- Open: one fixed runner still stalled to 2.2 s, and town-chat `:599`, `:798`, `:913`, `:1075` failed there (not read).

**Lane:** CI and the shared Playwright config (runs the whole suite). Checks changed: none.
