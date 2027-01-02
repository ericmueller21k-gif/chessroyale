# The figures beside the board open at their size (Jan 2, 2027)

Main's run on 67ac5701a needed a second try of `board-edges.spec.ts`, the Hidden Boss's phase 2: your pawn and the champion were 204 px with no piece taken and 186 with every piece.

**Cause.** Players could see it too. On a 1920 x 1080 computer a solo Boss Battle drew both at 1.7 times their base size, then snapped them to 1.55: about 0.06 s later on a fast
machine, 0.7 s on one six times slower. They're measured as the battle's screen mounts, before the side menu round it takes its labels (`useMenuLabels`, a parent's layout effect runs
after its children's). The labels move the board 76 px right, so there was less room than measured, and the next fit came a frame later.

**Fix.** `watchSides` measures once more as soon as the page is together (a microtask), before the first frame is drawn. Nothing else about the sizes changes.

**Checked.** A new check in `e2e/board-edges.spec.ts` records the three figures' boxes at every frame as a battle opens, at the three computer sizes: two places before, one after.

Also: `town.spec.ts`, "the arrow keys", lets the bots' walks end before it picks an empty lane. One had ended its walk in the lane, and you stop at a person.
