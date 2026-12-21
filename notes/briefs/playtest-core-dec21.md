# Brief: a fresh play-through of 50 v 50 and Squads (Dec 21, read-only)

Change no game code. Play both modes start to end on origin/main as a player would, in a real browser with real taps, through Playwright (it
starts its own server; rules-common.md, "Local servers"). Read docs/areas/ for both modes, docs/rules/eric.md, docs/rules/writing.md, LESSONS.md.

- **Play:** two full matches of each, one on the small phone and one on the laptop: home, the queue, bots filling, votes, every turn, being
  knocked out, watching, the end screen, back home, play again. Also: leave and come back, lose the connection for 20 s, two players at once.
- **Look for:** anything that breaks, sticks, shifts, is cut off, reads badly, is unclear to a new player, or drags. Frame by frame where something
  moves. Console errors and failed requests.
- **Check each finding** by doing it twice and reading the code that causes it, so none is a guess or an artifact of your test.
- **Write** `notes/playtest-core-2026-12-21.md` on claude/director-notes: findings worst first, each with how to do it, the cause (file:line), the fix
  and its size; then what was good. Stills only where they prove a finding, on `stills/playtest-core`.
- Known and not a finding: anything ASKS.md lists as Eric's call.

Report the top findings to the director in ten lines. About 2 hours.
