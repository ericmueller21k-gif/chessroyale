# The Weekly Cup's build calls (Dec 3, 2026)

Eric approved the design Dec 3, 02:15 UTC ([the design](../ideas/weekly-tournament.md); now: [events.md](../areas/events.md)). Calls made building it:
- **D1 is the truth, `EventRoom` only the clock:** guarded writes, so a restart or a double wake changes nothing.
- **Event games live in `ranked_1v1_games`** (`event` set, no points): every fair-play check reads them; rank readers skip them.
- **A missed first move loses** (ranked aborts): a Swiss round can't be replayed. The player is paused until I'm back.
- **XP by the usual rules, forfeits too** (Eric: "Games still earn xp and coins"); no rank slot on the end screen.
- **The chest opens from home's prize note,** not a crate page of its own; its ride is drawn at opening, from rides not owned then.
- **Not yet:** the profile's Weekly Cup line (`cupRecord` is ready; the profile is `hub`'s). The wake route is test servers only. Taking
  back a banned player's paid prize (the review's S6; [the review fixes](2026-12-03-weekly-cup-review-fixes.md)).
