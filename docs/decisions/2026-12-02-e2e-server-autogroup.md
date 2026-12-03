# The e2e browsers run a step below the server (Dec 2, 2026)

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

**The call:** lower the browsers rather than raise the server. Chromium starts through `e2e/browser-nice.sh` (playwright.config.ts's
`launchOptions.executablePath`, the real headless shell from Playwright's registry): its session's autogroup at +10 and its own nice
at +10, which every Chromium process and thread inherits. Any process may lower itself, so it takes on CI and in a helper's container
alike; the server stays at 0. Raising the server was tried first and dropped: it needs SYS_NICE, and on CI with
`--cap-add=SYS_NICE` Chromium used it too (compositor at -8, audio at real time); on 1 of 3 such runners a town page's own script went
unanswered for 55 s (the renderer watchdog's notice), failing town-chat `:599`, `:798`, `:913` and `:1075`. The real server never
shares a player's CPU, so the server first models it better. On Linux only; elsewhere Chromium starts as before. No test changed.

**Proof** (a probe asking `/api/status` every 100 ms; "stalls" are answers over 1.5 s):
- CI's image on batch runners, shard 3's files. Before (Docker's defaults, as CI today): 8 of 8 runners stalled, worst 1.9 to 3.9 s.
  After: worst 1.3 to 2.0 s on 6 runners (2 with no stall), no page hangs; town-chat `:599`, `:798`, `:913` passed on all 6 and
  `live-window.spec.ts:24` 12 of 12. `town-chat:1075` failed on 3 of 6, as on 3 of 8 before, at its own assertions (lines 1142, 1149).
- Locally, town-chat on 2 cores beside live-window: before, 136 to 850 stalls per run, up to 16.6 s, and 1 to 2 failures. After, 0
  stalls (worst 1.2 s), 20 passed; `:599` failed, as it did in every 2-core run before.

**Left open:** `town-chat.spec.ts:1075` (3 of 6 runners after, 3 of 8 before; "the line replaced", lines 1142 and 1149) and `:599` on 2
cores, not read. `town-street-load:343` failed in every batch rerun because those builds lacked `TOWN_DOUBLED=1`, the probe's own
mistake.
