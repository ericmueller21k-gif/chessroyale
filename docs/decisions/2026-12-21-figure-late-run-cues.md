# A late-shown run's first cue still plays (Dec 21)

CI flake, dash.spec.ts:552: the pop-off read 2 smacks of 3. Two causes, found with the CPU slowed:
- The test counted clicks by the frames drawn (`data-cue`). A slow tick jumps past a 90 ms click frame, though the figure still
  plays its cue late. The figure now also sends each cue it plays as a `bc-cue` event, and the pop-off's counts read those.
- A real loss: a run in place shown a slow frame after its start had its first frames looked up only from the figure's last
  drawing, so the first smack was never heard. `lookBackFrom` now looks up from the run's own start (up to `LATE_CUE_MS`).
No wait widened, no retry.
