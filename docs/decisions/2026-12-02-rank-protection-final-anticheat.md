# Rank Protection fitted to the final AntiCheat (Dec 2, 2026)

The #1139 delta review's "Rank Protection" section; brief `notes/briefs/rank-protection-after-anticheat.md`.

- **The merge:** #1139's `closePool` taken whole (it reads the saved rank inside its own batch), its pool rule with no wait (the
  queue keeps Rank Protection's rated-games count on each ticket, none for a pooled or resident one), one `anticheat_events_user`
  index. `listOwed` stays in `setCase`'s own batch. #1139 dropped the `confirmed` and `lifted` events, which Rank Protection never read.
- **50 v 50 pays a victim pooled at the time.** The crowd's listing no longer leaves out a player pooled then. No release puts crowd rank
  points back, and the crowd's release is now automatic, so that victim is usually an honest player released later and was never paid
  (the 24-hour re-listing caught only a release within a day). 1 v 1 keeps the rule: its release puts the whole 1 v 1 rank back.
  **Call:** a pool-mate who is a cheater too may be paid before their own ban. That's harmless, since a banned account is off every
  ladder and leaderboard. Residents stay paid as anyone (the review's optional point): they count everywhere a player counts, by
  Eric's choice (residents.ts), so their ladder should stay true to their play.
- **The cap on a placement give-back** (`placementLoss`, 100) now has tests in the server's SQL and in core `placementBack`. Each fails
  when its cap is removed (probed).

## Delta 3 (Dec 2)

- **R1:** `pooledThen` skips a pooled player's 1 v 1 game only after `MAX(since, snap_at)`, the bound `closePool` undoes from. A game
  between `since` and a later `snap_at` (an adopted row, or a guest's row carried into an account) is one no release gives back, so a ban
  pays it. The test plays the review's Bob case and fails with the old `since` bound (probed).
- **The merge with main (#1116):** `results` keeps main's `rank_wait` first (it's live), then `rp_opponents` and `rp_party`. Main's shared
  `recordModeResult` carries the 50 v 50 party through `ModeRankWork.party`.
- **Squads victims** (the director's call): a named follow-up, not this PR, since Squads ranked is off for players. They get nothing until
  `listOwed` lists Squads (ranked.md, "Open items").
