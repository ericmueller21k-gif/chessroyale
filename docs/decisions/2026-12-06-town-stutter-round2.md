# The town's stutter, round 2: the ground on the GPU, the chips' face swap (Dec 6, 2026)

Eric, Dec 6: "get this shit fixed ASAP. I don't care what we got to do." The aim (the director's brief, `notes/briefs/town-stutter.md`):
the main thread's whole frame, our JS plus the browser's rendering, under about 10 ms on battery on Eric's walk past Folio's, with no
visual change. Round 1 (`2026-12-06-town-stutter.md`) found the cause and fixed two V8 slow paths; this round takes its ranked list.

## What changed

1. **The ground on the GPU** (`town/ground-gl.ts`). With WebGL the ground's squares are one mesh made once (the grid round the focus,
   six corners a square for its seam and six for its face) and its vertex shader does what `turnedSquares` (camera.ts) and
   `drawSquare` (render.ts) did on the CPU, number for number: the projection, the tests that leave a square out, the haze's step, the
   kind of ground and light or dark, a far square's seam left out and the face's inset. A frame sets about twenty numbers; the squares'
   kinds and sight (a byte each) are uploaded only when they change, the colors only when the sky or the snow changes them. It draws at
   the canvas's clip (the stencil), after the canvas's pending draws, so the order is the same. The 2D canvas keeps the CPU's way, and
   so does WebGL with `?ground=cpu` or `__townGround(true)`.
2. **A chip's face copied, not swapped.** A chip took its place's canvas by `replaceChildren`: a node out and one in, about every fifth
   frame on the walk, and each one restyled the whole page (styles.css's `body:has([aria-modal="true"]…, .mm-scrim)`: Chromium can't
   rule a new node out of it) and changed the compositor's layers. Now each chip has its own canvas, made once, and a face is copied in
   (`drawImage` at 1:1, the same pixels). Page-wide restyles while walking: 0.46 a frame → 0.07.
3. **Garbage:** the park boards' slab quads (three arrays of arrays and a closure for every board every frame) are written into one
   scratch array, and a game's pieces are kept in one list with a stable insertion sort instead of `filter().sort()` every frame.

## Calls made

- **The chips stay in the page (the director's item 2, left).** Every way of moving a page element each frame makes Chromium run its
  Layerize: measured in a small page (`translate3d`, `will-change: transform` on the chip and its arrow, a plain `translate`, `left`/`top`
  with the arrow as SVG points, the chips in a `contain: strict` or a `will-change` layer); only a frame where nothing moves skips it.
  Drawn in the town's canvas they would lie under the first-time hint (z 2 under the overlay's 5) where today they're over it, and three
  e2e checks read the chips as page elements (`town-desktop` "every chip inside the box", `town-chat` "every chip shown has its face
  drawn", `town-controls`' boxes), plus taps and screen readers would need new code. That is a visible change and guard-test edits, so
  it's the director's (and Eric's) to decide. Measured size at CPU 3x, headless: hiding the chips and the minimap takes Layerize from
  0.87 to 0.59 ms a frame and style from 0.94 to 0.59.
- **The boards aren't cached as pictures.** Each board is drawn in true perspective from where the camera stands, which changes every
  frame you walk; a picture painted once would warp differently. Only its garbage is gone.
- **The snow's `fillRect` calls stay** (about 0.5 MB/s of boxed numbers, sampled): snow is seasonal, Eric has ruled it out, and the GC
  isn't the cause (round 1: about one young GC a second, 1 to 4 ms).
- **Same pixels, checked:** the held frame drawn with the CPU's ground and the GPU's, pixel by pixel (`r2`'s compare, kept in the PR
  body): at 1360 x 948 and a 390 x 844 phone at 3x, by day, dusk with snow, night and dawn, facing 0, 45, 90 and 180 degrees, zoomed in
  and out: 0 pixels differ in 7 of 10 views; at most 106 of 2.8 million (0.004%), each a seam's antialiased edge a step lighter or
  darker (float32 on the GPU, float64 on the CPU: a corner moves about a thousandth of a pixel).
- **Round 1's changes stay.** The vite `class-field` setting is a shared foundation: it's kept because without it every class with
  about a dozen fields or more (the Renderer, the WebGL painter, the ground's frame) is a slow dictionary in V8, and it only stops
  esbuild lowering a syntax every browser the app supports already has (Safari 14.1, Chrome 72; the app needs Safari 15.4).
