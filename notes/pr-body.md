## e2e: the local server starts above the browsers (live-window:24's flake)

**Found:** main's run on cbd12ee6 went red on a retry-only pass of `live-window.spec.ts:24` (PLAY not on home within 5 s of `goto`). Home
waits on `/api/auth/config` and `/api/me`, and the local e2e server didn't answer in that window: the test's own `/api/live` fetch took
4.7 s, then wrangler logged "recovered on attempt 2 after a dropped connection". Not an app bug. The server shares the CPU with two
browsers drawing the town: in a helper's container (root cgroup, autogroups, a session per browser) it sat runnable at 0% CPU for up
to 16 s; on CI's container (its own cgroup, no SYS_NICE) it got a thin share, stalling 1.9 to 3.9 s on 8 of 8 batch reruns of shard 3.

**Fix:** as root, `playwright.config.ts` starts wrangler with its session's autogroup and its nice at -10 (silent where not allowed). That
fixes local runs in a helper's container and does nothing on CI. docs/decisions/2026-12-02-e2e-server-autogroup.md; lesson in
docs/history/lessons.md and .claude/LESSONS.md; ops.md updated.

**Dropped:** `--cap-add=SYS_NICE` on CI's shard container (in ad9865ea, reverted here). Chromium used the capability too (compositor at
nice -8, audio at real time). On 1 of 3 such runners a town page's script went unanswered for 55 s (renderer watchdog), failing
town-chat `:599`, `:798`, `:913`, `:1075`. That was a regression: none of 8 runners with Docker's defaults had a hang.

**Proof** (a probe asking `/api/status` every 100 ms; a stall is an answer over 1.5 s):
- Local, town-chat beside live-window on 2 cores: before 136 to 850 stalls a run (worst 3.5 to 16.6 s), 1 to 2 failures; after 0 stalls
  in 12 minutes (worst 870 ms).
- live-window:24 passed 22 of 22 batch reruns (it needs a stall over 5 s as home loads), and 2 of 2 locally with the final config.

**Open:**
- CI's 2 to 4 s server stalls. A CI fix must raise the server without giving the browsers SYS_NICE.
- `town-chat:1075` fails on 3 of 8 default runners with its own assertion (line 1149, "the line replaced"). Pre-existing, not read.
- `zebra-home.spec.ts:285` (main run 46910634196): not shown to be the same cause. That job logged no "dropped connection" retry near
  the failure, and the music log stayed empty for 5 s while the battle was already on screen. Its trace isn't read. A separate helper.

**Lane:** the shared Playwright config (runs the whole suite). Checks changed: none.
