# A pinch on a busy page never walks you (Dec 5, 2026)

**Eric's rule (Dec 4, #1234):** neither finger of a pinch walks you. CI broke it once (town-controls.spec.ts:599, PR #1274's run): the pawn ran a square.

**The cause:** the browser hands over a pinch's two downs one at a time. On a busy page a frame ran between them, and the hold check, counting
from the first finger's touch time, made it a run before the second finger was handled. A phone does the same.

**The call:** the frame's hold check now counts from the first frame that saw the press (at most a frame later than before). A second
finger stamped before the hold time makes the press a pinch from the start, and a run the frame started is taken back. A second finger
after a real hold ends the run, as letting go does. The first-time hint ignores a run that isn't settled yet. Story: `docs/history/lessons.md`.
