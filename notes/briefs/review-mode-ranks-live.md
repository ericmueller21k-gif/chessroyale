# Brief: independent review of #1252 (ranked 50 v 50 and Squads on for players), Dec 5

Opus, effort xhigh, read-only, full lane (ranked, stored data, fair play). Branch claude/mode-ranks-live; the PR body
notes/pr-body-mode-ranks-live.md and the brief it answered notes/briefs/mode-ranks-live.md (both on claude/director-notes). Read the diff
(git diff origin/main...origin/claude/mode-ranks-live) before the PR body and decision note, then check them against what you find.

Look hardest at: the last-place rule (both modes, ties, leavers, a lone finisher); seeding (no path from users.rating; placements; a
player with no ranked record anywhere); the per-mode leave lock (counted matches only, a party member locked, the lock checked at search
start only, a race with a match already formed, PAUSE_LEAVE_PENALTIES); the switch (every read, write and view honors MODE_RANKS_LIVE
and PAUSE_MODE_RANKS; a test server still records); changed checks (the PR lists them: is each change right, nothing weakened).
Also weigh: Rank Protection doesn't list Squads (the helper's "still open"): block, or a follow-up before launch?

Run the typecheck and the unit tests of core and server; no e2e, no sims (CI runs the full suite). Write the review to
notes/review-mode-ranks-live.md on claude/director-notes (git pull --rebase before pushing): a verdict first (merge / merge after fixes /
hold), then findings numbered with severity, where, the scenario, and the fix. Report the verdict in one paragraph. Commits end with the
Claude-Session line only. Wait only with a foreground `timeout 590 bash -c 'until <done>; do sleep 30; done'`, never Monitor.
