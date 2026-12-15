# Board effects' cues on a slow frame (Dec 15, 2026)

**Found:** under CPU load, Smudgy's rook-taken drip never sounded and its paint showed only its last, empty frame (#1432's check).
The moment started on time; a 250 to 370 ms stall as the screen changed jumped past the drip's 70 ms cue frame and most of its 470 ms.

**The call:** `BoardEffects` plays passed-over cues a moment late with the same `framesSince` that sprites and figures use, so every
boss's board effects (paint, fire, ice, pies, blocks, dark squares) now share one rule instead of each loop its own. The drip is
marked `whole`: first drawn late, it plays from that drawing. Only for an effect nothing waits on: Smudgy's splash stays on its clock,
since the swap under it must stay hidden.
