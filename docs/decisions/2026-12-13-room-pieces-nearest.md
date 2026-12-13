# A room's pieces always drawn nearest (Dec 13, 2026)

Eric, Dec 13: "Why are these boards all fuzzy when I'm standing away?" The town shop's table boards blurred; the wall's stayed crisp.

The cause: the shop's scene draws its shoppers and items smoothed when they're drawn smaller than their pixels (`smoothDown`) and left
smoothing on. Everything drawn after them in the frame (the boards table, the plinths, the low tables, the way out) inherited it.
The call: the room's loop owns the state. `drawUp` draws every piece nearest, and `drawFig` turns smoothing off after each figure, so no
scene's figure can blur what follows. Guard: `__shopStill().upsSmooth` is 0 in the board keeper's room (`e2e/board-colors.spec.ts`).
