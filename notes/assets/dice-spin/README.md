# The Dice Block's faster spin, and three rolls on one turn (Dec 10; PR #1349, claude/fix-tower-menu-dice)

- `1-spin-strip-phone.png`: the new tumble on an emulated iPhone 13, 20 frames from Roll to the pawn's drop (times are ms after the tap;
  the moment starts about 0.25 s after it). Even spin, then a 1 s slowdown, resting flat on the pawn face, then the ribbon and the drop.
  Measured from the cube's own transform every frame: about 88 degrees per 50 ms on the fast axis while it spins, the slowdown from about
  1.8 s into the tumble, resting at rotateX(-2160deg) rotateY(-3240deg) (6 and 9 whole turns) with no tilt.
- `2-before-three-rolls-crash.png`: the bug, before the fix (?unlimited=1, a bishop, Moonbeam, then Tusks on one turn): the third roll's
  frames, "Something went wrong". Cause and fix: docs/decisions/2026-12-10-dice-one-held.md on the PR branch.
