# The GPU meter's still (Dec 6)

`panel-computer-1360x948.png`: `/town?sky=day&report` in a 1360 x 948 window at 1x, about 6 s of walking, then Done. Headless Chrome's
WebGL is software (SwiftShader): it offers no GPU timer, so the line reads "GPU time: not offered by this browser. The GPU was still busy
at the next frame in 0% of frames." (109 frames checked; the software GPU finishes each frame before the next starts). It shows the
line and its place on the panel, not a real GPU's numbers: those come from Eric's laptop.
