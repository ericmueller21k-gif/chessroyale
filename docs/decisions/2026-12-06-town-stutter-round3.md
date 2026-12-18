# The town's stutter, round 3: the chips and the map's dot drawn, not moved (Dec 6, 2026)

Eric, Dec 6: "we just want it to be more optimized and faster. I don't care where that thing goes. I don't even really think we need the
mini map that bad anyway." That is his OK to change where the edge chips and the minimap's dot are drawn and to edit the checks that read
them as page elements. Round 2 found that every frame a page element moves makes Chromium run its Layerize, whatever the CSS.

## What changed

- **The edge chips** are drawn on one canvas the box's size (`.town-chips`, first in `.town-overlay`), made once and never moved, again
  only in a frame where a chip moves, turns, comes or goes. Same order as before: over the first-time hint and the minimap, under the
  chat box and the cards. Taps are hit-tested by the town's canvas on the chip's ring (`chipAt`); a press there is the chip's, as its
  button's was. For the keyboard and screen readers each chip shown keeps a "Go to …" button, out of sight and never moved.
- **Your dot on the minimap** is drawn on the map's own canvas over its picture (drawn once a size), again only when it moves. On the
  large map it's drawn on a see-through canvas over the portraits, where its element was.

## Calls made

- **Not the director's single canvas for both.** The small map stays its own button (static, never moved): its opacity, rounded corners,
  place under the chat, tap, focus and screen-reader name stay exactly as they were, and only the dot moved into its canvas. One box-wide
  canvas holding the map too would have needed the map's tap and its button rebuilt for the same result (no element moves either way).
- **The small dot's look is as Chromium drew it:** the element's 1.5, 3.5 and 5.5 px borders came out as whole px (measured at 1x and
  3x), so the drawing uses 1, 3 and 5 (a 1.5 px ring at 3x was a device pixel thicker than what players saw).
- **Tab still reaches each "Go to …" and Enter glides there, but no focus ring shows on the chip** (its button is out of sight). Drawing
  a ring on the canvas for a focused button would be new code for a case nobody has asked about.
- **The hint stays under the chips**, as it was (the overlay's 5 over the hint's 2), whatever the brief's wording.
