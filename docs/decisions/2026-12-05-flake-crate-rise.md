# The crate opening's rise: checked where it starts (Dec 5, 2026)

- crate-banner.spec "choose either crate" passed only on its retry on #1255's run (47483619249): "the item's rise begins in its box"
  read the item at y 352, above the box (416–566). #1255 didn't cause it, and the opening itself is right.
- The cause: `watchOpening` took the item's place on the first frame it showed. The rise starts at the lid line (y 470 or 485) and
  moves fast at once, so that frame caught it 16–36 px up locally and on the retry, and about 120 px up when a frame came late on CI.
- The fix: the first time the item shows, the sampler sets its rise animation to its first moment, reads its middle, and sets it back,
  all in one task (no frame drawn between, its clock unchanged). The check uses that start. Dec 2's bug (the box measured 340 px up)
  would still fail it, every time instead of by chance.
