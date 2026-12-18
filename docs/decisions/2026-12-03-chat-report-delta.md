# Chat report: the delta review's fixes (Dec 3, 2026)

The delta review of #1220 found that a repeated chat report read every room each time, that answered reports came back as waiting
after 180 days, and that a flood could empty the global chat's hold.

- A repeat chat report reads the rooms at most once a minute (`FAIRPLAY.reports.rereadMs`), stored as `readAt` in the lines' JSON. The
  request first claims the row by writing the new `readAt` over the exact value it read, so a burst of repeats also makes one read.
- The waiting count covers only the last 180 days of chat reports, the same period after which the decision and the words are deleted.
- The global chat holds 9,000 typed lines (5 a second for 30 minutes), about 3 MB of ordinary lines and 12 MB at most, in memory only.
  A match's room stays at 300 (`roomHold`): its hold is in the lobby's record, rewritten on every save, and the review's Nit 5 (a
  separate key) is a follow-up. Our call.
- The prune looks back 30 days past the 180 (`CHAT_MOD.pruneReachDays`), so it never reads every old report again; the slack covers an outage.
