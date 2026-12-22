# Brief: 50 v 50 and Squads, coming back and playing on (Dec 21)

Fresh helper, branch `claude/play-fixes-connection` from main. `notes/briefs/rules-common.md` holds. The findings, each with its steps,
cause and lines: `notes/playtest-core-2026-12-21.md`; stills on branch `stills/playtest-core`. Yours: **1, 2, 3, 4, 8, 9** and from 13 the
clock at "0 s" and "Play on or start over?". Another helper has 5, 6, 7, 10, 11, 12, 14 (layout): stay out of game-frame.css, Results.tsx,
Podium.tsx and SquadsMatch.tsx's end card. #1617 (claude/arrival-load) and #1605 change account.ts and App.tsx: keep App.tsx edits small.

Read docs/areas/crowd.md, squads.md, .claude/LESSONS.md and docs/rules/eric.md first. Lane: targeted.

My calls:
- **1** Send your own pick and who has picked with the resent round, as an optional field: an app from before it still works.
- **2** Share the 1 v 1's "Reconnecting…", heartbeat and `lost()` (duel.ts) as one module; try at once on the browser's `online` event.
  The words take a place that's already there: nothing moves (docs/rules/eric.md). Don't make every client retry in the same moment.
- **3** Play again queues for the 50 v 50 again, as Squads' does.
- **4** Say what's really left, both sides counted: "21 v 15 next", never "2 v 2" with 36 people in. Who goes through doesn't change.
- **8** The server sends you your own judged moves when you come back, never anyone else's.
- **9** On your turn "Your move."; after the third miss "Your move. Miss this one and you're out." Check it's whole at 360 px.
- "Play on or start over?" closes once everyone who can vote has.

Each fix gets one check that fails without it, in an existing spec or unit test. Look at every changed screen at all key sizes (`scripts/key-sizes.mjs`).
Push once at the end, with a PR body (at most 40 lines) at notes/pr-body-play-fixes-connection.md on claude/director-notes, and send me the sha.
