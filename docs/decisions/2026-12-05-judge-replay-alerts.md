# The judges' replays: alerts (Dec 5, 2026)

- **Why:** since #1249 a spent day's checks wait for the residents' host; if it stops (off, down, `PAUSE_RESIDENTS`, full), every check
  expires after a day striking no one, and nothing told anyone (the review of #1249, V1).
- **What:** a PAGE when the oldest check has waited `JUDGE_REPLAY.alertHours` (12; "recovered" without a ping once under), a PAGE when
  checks expire unreplayed (at most hourly, counting every drop since the last), and the digest's line "Judges' replays: N waiting, the
  oldest X h, M dropped unreplayed in 24 h". Drops are noted in D1 `meta` ("judge_replays_dropped", two days), since the ops counters
  reset with the instance.
- **Also (V4, V5):** a check whose judges have no account fails closed as before (nobody could be struck); an admin's look at the queue
  takes no checks. `keepHours`'s comment: 3.3 KB a check, as measured (V6).
