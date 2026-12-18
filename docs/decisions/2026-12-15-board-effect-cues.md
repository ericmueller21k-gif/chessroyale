# Board effects' cues on a slow frame; Smudgy's think waits for the rook taken (Dec 15, 2026)

**Found:** under CPU load, a 250 to 550 ms stall jumped past Smudgy's rook-taken drip (its 70 ms cue frame, most of its 470 ms), and
his think never waited for the moment (solo's 1200 ms floor happened to cover it; online, nothing did).

**The call:** `BoardEffects` plays passed-over cues late with the same `framesSince` as sprites and figures, so all board effects
share one rule. The drip is `whole`: first drawn up to `lateMs` (630) late, it plays from then (never his splash, which hides the
swap). His think waits for the moment (`turnHoldMs`, solo and online), now 1500 ms so the hold covers a late drip. A passed-over cue
more than `LATE_CUE_MS` old never plays (a tab back from the background).
