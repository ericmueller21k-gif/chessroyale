# The Dice Block lands flat, its face square to you (Dec 9, 2026)

**Eric (his phone):** "it doesn't roll flat it ended sideways, should be one side flat face up".

**The cause.** The tumble always ends on an exact pose: each face's turn is a whole number of quarter turns from its place (`SHOW`), and
the frame log shows the last frame at exactly that turn (`rotateX(-810deg) rotateY(-1080deg)` for the rook). Rounding and the last frame
were not it. The cube was always drawn under a fixed tilt (`.db-tilt`, -16 and 22 degrees), in the air and at rest. A die seen from
above at that angle shows its top and a side next to the lit face, so on a flat board it reads as standing on an edge.

**The fix.** The tilt belongs to the cube in the air. The hover and the start of the tumble keep it; it eases out with the tumble's own
slowing (`tilt = 1 - u`) and is gone at the landing. The face drawn rests square to you and the other faces are edge on, for every face.
Checked: the Dice Block test reads the cube's tilt and turn while the ribbon shows: no tilt, whole quarter turns.
