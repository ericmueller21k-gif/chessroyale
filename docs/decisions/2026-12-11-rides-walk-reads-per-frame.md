# The rides test reads its sound walks each frame (Dec 11, 2026)

Main 8c636e3d (run 48752321158) passed the rides test only on a retry: the failed try waited out the 300 s timeout in the Dozer's
walk. It polled every 15 ms, and it finished only once it had seen you move. On a slow runner Chrome ran the frames back to back.
The whole 360 ms walk fell inside two frames with no timer tick between them, so the poll never saw it. A CPU throttle reproduced
this: the 15 ms poll missed 1 walk in 10 to 30. The call: read each frame, just after the town's frame (the frame a step begins on
always shows you moving), with a 10 s cap so a miss fails an assertion. The train's read changed the same way. 0 of 70 reads missed.
