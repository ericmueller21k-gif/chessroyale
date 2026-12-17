# Figures sharp down to half their pixels (Dec 17, 2026)

- **Eric, Dec 17 (hunchess.com, his PC):** "why the fuck is my guy showing up blurry again?" His pawn, parrot and shopping cart were soft
  on the plaza's gray tiles while the plinths stayed crisp.
- **The cause, measured (not a leak this time):** on the street, a figure was filtered as soon as it was drawn smaller than its own pixels.
  The GPU switched on its own at 1x, and the rooms' `smoothDown` did the same. A 2000 px window draws your ride's frame 1.33x, but zoomed
  out it's 1.01x at 2000 x 1090 and 0.94x at 2000 x 1000 (a window less the browser's bars). The shop room on a 1366 x 768 laptop is 0.92x.
  Filtered at nearly its own size, a picture is blurred by about a pixel. The Dec 9 guard skipped every scale under 1.05, so that case was
  never checked. The rooms' smoothing was not leaking: the shop's figures read nearest at pixel ratios 1, 1.25, 1.5 and 2.
- **The call:** a figure is drawn nearest down to half its pixels and smoothed only below that (`town/sharp.ts` `SHARP_DOWN`, 0.5). The
  rooms and the old renderer use it through `smoothDown`; the street's figure shader takes the same constant as a define and picks its
  level itself. Below half, nearest would drop most of a picture's pixels, so smoothing stays there. Nearest at 0.54x to 0.94x keeps
  every outline whole (the stills in the PR).
- **Why it kept happening:** the rule existed twice (the rooms' code and the GPU's own filter choice), and both drew the line right where
  Eric's window sits. It now lives in one constant that both read, and the room's loop also sets nearest before each figure as well as
  after it, so nothing drawn earlier in the frame can smooth one.
- **The town shop (Eric's second still, Dec 17: "just like the 2 pawns", his pawn in its cart soft beside the crisp shoppers):** a
  second cause, baked into the ride's frames. Each frame placed the pawn's picture on its seat at a fraction of a pixel with smoothing on,
  so every frame held the pawn blurred by half a pixel (its outline's grey 1.75 pixels in the frame, the cart's about one), and the screen
  then enlarged it 1.32x. The picture is already the frame's size (PAWN_PX a square), so `rides.ts` `frame` now puts an upright pawn on
  whole pixels and copies it as it is (grey 1.08); a tilted one is still turned with smoothing.
- **Guard:** `e2e/town-street-render.spec.ts`, "your pawn and its ride drawn sharp on the street when drawn a little smaller than their
  pixels" (2000 x 1000, zoomed out, 0.94x): the grey between outline and fill is at most its own times 1.05. It measured 2.06 on the old
  shader (limit 1.84) and 1.58 to 1.64 with the fix. The same test checks the ride frame's own pawn outline is at most 1.3 pixels (1.75
  before, 1.08 now).
- **Stills (sent with the PR, not committed):** before and after at 0.54x, 0.71x and 0.94x; the street at every key size, zoomed in and
  out.
