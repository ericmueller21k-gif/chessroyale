# The e2e server starts above the browsers (Dec 2, 2026)

**What:** main's run on cbd12ee6 (run 46890373017, shard 3, desktop) went red on a retry-only pass of `live-window.spec.ts:24`: after
`goto("/")` at 1024 px, PLAY wasn't in the page within 5 s. Home waits on `/api/auth/config` and `/api/me` behind the splash, and the
local server didn't answer them. The test's own `/api/live` fetch in that window took 4.7 s (26 to 630 ms elsewhere), and the job log
shows wrangler's "recovered on attempt 2 after a dropped connection to the UserWorker" as the stall ended. The app was right. Nov 11's
batch saw the same stall (autochess-board ×3) and left it unread.

**Why:** the server (wrangler dev and its two workerd processes) shares the runner's CPU with two browsers, and while a page draws the
town (WebGL on the CPU) the server gets too little of it:
- **In a helper's container** (root, everything in the root cgroup) Linux shares the CPU between sessions (autogroups) before threads,
  and Playwright starts each browser in a session of its own. On 2 cores the server sat runnable at 0% CPU for up to 16 s
  (`/proc` sampled every 0.5 s). Task nice can't help there: it only counts inside the session's group (nice -10 alone: stalls to 6.7 s).
- **On CI** the container has its own cgroup (no autogroups) and, with Docker's defaults, no SYS_NICE. CI shard 3's files in Playwright's
  image on batch runners: the server's thread runnable through each stall at load 8 to 10 on 4 cores, stalls of 1.9 to 3.9 s on 8 of 8
  runners, with the same dropped-connection retries.

**The call:** start the server above the browsers when the run is root: its session's autogroup and its own nice at -10
(`playwright.config.ts`, silent where it isn't allowed), and give CI's shard container `--cap-add=SYS_NICE` so the nice takes. The
real server never shares a player's CPU, so this models it better. Not on the `perf` job: its frame budgets were measured without it.
With SYS_NICE, Chromium raises its own compositor threads to nice -8 and its audio threads to real time, as it does for root anywhere;
the server's -10 is above the -8, and the audio threads are light. No test changed.

**Proof** (a probe asking `/api/status` every 100 ms; "stalls" are answers over 1.5 s):
- Locally, town-chat on 2 cores beside live-window: before, 136 to 850 stalls per run, up to 16.6 s, and 1 to 2 failures. After, 0
  stalls in 12 minutes (worst answer 870 ms, at start-up).
- CI's image on batch runners, shard 3's files: Docker's defaults, 8 of 8 runners stalled (worst 1.9 to 3.9 s). With SYS_NICE and the
  renice, 2 of 3 runners had no stall and one had stalls up to 2.2 s, under the 5 s that failed main.
- `live-window.spec.ts:24` passed on every rerun (22 of 22 across both rounds, both projects); its flake needs a stall over 5 s at the
  moment home loads.

**Left open:** the server's own CPU in a CI stall (one runner still reached 2.2 s with the fix), and the town-chat failures seen on
that runner (`:599`, `:798`, `:913`, `:1075`), not read. `town-street-load:343` failed in every batch rerun because those builds lacked
`TOWN_DOUBLED=1`, the probe's own mistake.
