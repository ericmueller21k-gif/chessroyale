# The town's loading bar: smooth 0 to 100, with what's loading underneath (Dec 8)

Eric, Dec 8: "when we load the town the bar loading should move from 0-100 and [show] way more text underneath and keep moving as it
loads ... rn it goes to like 50% and freezes, make it a smoother load bar and add more lines of what's actually being loaded".

- **Why it froze near 50%:** the bar had two steps. The 3D engine's whole start (50% to 100%) moved only as its pages decoded; before them
  it first downloaded the engine's code (about 500 KB with Three.js, asked for only then), and after them the bar sat at 100% (2 to 2.5 s
  on an iPhone 13 slowed 4x) through the build, every shader compiled in one go (one task of 1.15 s) and the first frame.
- **Now** (`town/load-steps.ts`): 20 pieces, each a real step of the load, each with its line and a weight from its measured time
  (`TOWN_FEEL.loadWeights`); pieces that know how far they are (the files' bytes, the pages, the picture service's queue, each shader)
  move the bar inside their share. The engine's code is fetched beside the pictures. Shaders are used a program at a time with a frame
  every `loadSliceMs` (a frame after each one cost 0.7 s). The bar eases on the compositor (CSS transition), only up, 100 only when drawn.
- **Calls made:** the card shows the newest line and the three before it, faded (`loadLinesShown`), fixed height and width, so nothing
  shifts. A line is said once a load. District names come from `street-plan.json`. The old renderer (`?engine=old`) keeps "Building the
  town…" as its last line.
- Measured (phone 4x, local server): longest stand-still of the bar 2.0-2.5 s to 0.23-0.39 s; longest task in the load 1.15 s to 0.49 s;
  card time 4.08-4.23 s before, 4.11-4.62 s after (no slicing of shaders: 4.18-4.43; the slicing costs about 0.1 s, within noise).
  Computer: 2.47-2.58 s before, 2.46-2.54 s after. Over a real network the engine's code no longer waits for the pictures.
