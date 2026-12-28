# A read before the resize's frame, on the 1 v 1's phone board (Dec 28, 2026)

- `ranked-1v1.spec.ts`, "on a phone at Rapid the names keep one size…", failed now and then with "360 px: phrases that run out of their tile".
- Cause: the board takes its size in a ResizeObserver, which runs only inside a frame, before its paint. The test read straight after
  `setViewportSize`, before any frame: the new window with the old board's words. No painted frame had it, so players never see it and the
  app stays as it is.
- The test now waits two frames after each of its resizes (`resizeDrawn`), so the first has run whole. Not `settled`: with slow frames, reads
  50 ms apart can agree before any frame has run. What it checks, its limits and its sizes are the same. The helper's call.
