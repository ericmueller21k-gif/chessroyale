# The Stranger's floor-11 walk-in, watched by when it starts (Dec 20)

Main's run on 97a392f went red: `e2e/stranger.spec.ts:272` (phone) passed only on its retry. "The walk-in watched for a second or more"
saw 659 ms. The watch stopped a fixed 4 s after it began, before the OK tap, so a slow runner's tap and room left less than a second of
the walk-in in it. The watch now runs until 1.5 s after the walk-in first shows (capped at 20 s), and the test waits for it to end. The
checks are unchanged: at least 5 frames over a second or more, and him never drawn after his farewell.
