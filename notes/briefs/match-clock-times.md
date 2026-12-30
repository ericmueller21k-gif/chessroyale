# 50 v 50 and Squads: the clock can be off by the page's first guess

Read `rules-common.md`, CLAUDE.md, `docs/areas/match.md`, `docs/areas/squads.md`, and `docs/decisions/2026-12-30-duel-clocks-and-coming-back.md` (the same fault, fixed for the 1 v 1 in #1904, on main now).
Branch `claude/match-clock-times`, from main.

**The fault.** The app turns the server's times into the device's own as each message arrives, with the difference it knows then. That difference gets better as more messages come (`ServerClock`), so a deadline from the first message stays wrong until the next one: a clock that shows too much or too little, jumps, or runs out early on screen.
In `packages/app/src/net.ts` about 31 places do it, in `squads.ts` about 15.
**First measure it:** with a made-up slow first message, how far off a real 50 v 50 turn, vote, break and a Squads round are, and for how long. If a player could never see it (under about 0.2 s in ordinary connections), stop and tell me so with the numbers: then it isn't worth touching this much.

**If it's real,** the 1 v 1's way: keep the server's times as they came and convert once, where the screen's picture of the match is made. Not 46 small edits: one place each for net.ts and squads.ts.
- Go through every reader of a time: turn and vote deadlines, breaks, reveals, the queue's countdown, the bosses' powers and warnings in a raid, the recorder and replays, sounds timed to the clock, the pick sent at the last moment, a page that slept, two tabs, solo (no server: nothing changes).
- The server alone decides when a turn ends: nothing there changes, nor the protocol.
- An object the screens compare for sameness must still be the same when nothing changed (frame rate: run the `@perf` specs for 50 v 50 and Squads before and after).
- Tests that fail before and pass after: a first message 2 s late then exact ones; a device clock 5 minutes wrong; the correction coming in the middle of a turn, a vote and a reveal (no jump over 0.3 s that a player would see backward).

**Others in the same files:** `claude/party-squads` (squads.ts, small), `claude/crowd-rank-words`, `claude/party-crowd` (net.ts, small). Keep your change in the time code.
Lane: full. A fresh reviewer reads it after you. **Deliver:** the measurement first, by message; then area pages, one decision note, PR body `notes/pr-body-match-clock-times.md`, the sha.
