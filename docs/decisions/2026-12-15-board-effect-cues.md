# Board effects' cues on a slow frame; Smudgy's think waits for the rook taken (Dec 15, 2026)

**Found:** under CPU load, Smudgy's rook-taken drip never sounded and its paint showed only its last, empty frame (#1432's check).
A 250 to 550 ms stall as the screen changed jumped past the drip's 70 ms cue frame and most of its 470 ms. And his think never waited
for the moment: only its 1200 ms floor, counted from your move, happened to cover it.

**The call:** `BoardEffects` plays passed-over cues late with the same `framesSince` sprites and figures use, so every boss's board
effects share one rule. The drip is `whole`: first drawn late, it plays from then (never Smudgy's splash, which hides the swap).
Smudgy's think waits for the moment (`turnHoldMs`, solo and online), as every other boss's thinking moment does.
