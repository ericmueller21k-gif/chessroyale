# The dock's clock holds what was left when your move went in (Dec 20)

Main's run on 9e92a5e went red: `e2e/recluse.spec.ts:92` [phone] passed only on its retry. The held clock read 0:49 where the next move
started from 1:00 with a 10 s increment (expected 0:50). The cause was in the game: after your move, the dock held what was left at its
first look without a running clock, and a slow device draws that look a few hundred ms after the move went in, so the second shown could
drop by one. `dockClockMs` now holds what was left at `movedAt` (the scoring phase's: when your move went in, solo and online) when it has
it, else at the look as before. One unit test added; the e2e check is unchanged.
