## e2e: the browsers run a step below the local server (live-window:24's flake)

**Found:** main's run on cbd12ee6 went red on a retry-only pass of `live-window.spec.ts:24` (PLAY not on home within 5 s of `goto`). Home
waits on `/api/auth/config` and `/api/me`, and the local e2e server didn't answer in that window: the test's own `/api/live` fetch took
4.7 s, then wrangler logged "recovered on attempt 2 after a dropped connection". Not an app bug. The server shares the CPU with two
browsers drawing the town: on CI's container it got a thin share (stalls of 1.9 to 3.9 s on 8 of 8 batch reruns of shard 3); in a
helper's container (autogroups, a session per browser) it sat runnable at 0% CPU for up to 16 s.

**Fix:** Chromium starts through `e2e/browser-nice.sh` (playwright.config.ts `launchOptions.executablePath`, the real headless shell from
Playwright's registry): nice +10 and its session's autogroup +10, inherited by every Chromium process. No privilege needed; the server
stays at 0; Linux only. The earlier versions on this PR (server raised; `--cap-add=SYS_NICE` on CI) are gone: with SYS_NICE Chromium
raised its own threads and a town page's script went unanswered for 55 s, failing town-chat `:599`, `:798`, `:913`, `:1075`.
docs/decisions/2026-12-02-e2e-server-autogroup.md; lesson in docs/history/lessons.md and .claude/LESSONS.md; ops.md updated.

**Proof** (a probe asking `/api/status` every 100 ms; a stall is an answer over 1.5 s):
- CI's image on GitHub's runners, shard 3's files. Before: 8 of 8 runners stalled, worst 1.9 to 3.9 s. After: worst 1.3 to 2.0 s on 6
  runners (2 with none), 0 page hangs; town-chat `:599`, `:798`, `:913` passed 6 of 6; live-window:24 passed 12 of 12.
- Local, town-chat beside live-window on 2 cores: before 136 to 850 stalls a run (worst 3.5 to 16.6 s); after 0 (worst 1.2 s).

**Open:**
- `town-chat:1075` fails on 3 of 6 runners after, 3 of 8 before, at its own assertions (lines 1142, 1149, "the line replaced"). This was
  there before the fix and isn't read.
- `zebra-home.spec.ts:285` (main run 46910634196): not shown to be this cause (no dropped-connection retry near the failure; the music
  log stayed empty with the battle on screen). A separate helper.

**Lane:** the shared Playwright config (runs the whole suite). Checks changed: none.
