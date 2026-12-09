# The town's loading bar: smooth 0 to 100, with what's loading underneath (Dec 8)

Eric, Dec 8: "when we load the town the bar loading should move from 0-100 and [show] way more text underneath and keep moving as it
loads ... rn it goes to like 50% and freezes, make it a smoother load bar and add more lines of what's actually being loaded".

- **Why it froze near 50%:** the engine's whole start (50% to 100%) moved only as its pages decoded. Before them the engine's code
  downloaded; after them the bar sat at 100% for 2 to 2.5 s (phone 4x) through the build, one 1.15 s shader compile and the first frame.
- **Now** (`town/load-steps.ts`): 20 real steps, each with its line and a weight from its measured time (`TOWN_FEEL.loadWeights`);
  steps that know their progress move the bar inside their share. The engine's code is fetched beside the pictures. Shaders compile
  a program at a time, a frame every `loadSliceMs`. The bar only goes up, and reaches 100 only when the town is drawn.
- **Calls made:** the card shows the newest line and the three before it, faded (`loadLinesShown`), at a fixed size so nothing shifts.
  The old renderer (`?engine=old`) keeps "Building the town…" as its last line.
- **Measured** (phone 4x): the bar's longest stand-still 2.0-2.5 s to 0.23-0.39 s; longest task 1.15 s to 0.49 s; load time unchanged.
