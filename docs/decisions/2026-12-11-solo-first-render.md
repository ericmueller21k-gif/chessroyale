# A solo match's first frame (Dec 11, 2026)

Brief: the 0.7-1.3 s task as a solo match's board shows (Eric's "load first, then show").

**The calls:** `board-foot.ts` measures only in the computer's frame (`CROWD_FRAME`, the only place board-size.css reads it), every read
before its writes: on a phone it laid the new screen out three times in that task. An avatar doesn't draw an item layer with nothing in it.
The Boss Battle screen makes the picked boss's sounds ahead (`prewarmBoss`).

**Left:** the crowd's 100 dressed pawns (about 200 ms at 4x) and the screen's first layout; pictures would stop the items' always-on twist
and shine, so that's the director's call.
