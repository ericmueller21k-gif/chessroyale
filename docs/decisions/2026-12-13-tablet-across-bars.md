# A sideways tablet is the laptop's screen exactly, with bars above and below (Dec 13, 2026)

Eric, Dec 13 (his idea; "I don't care about people playing on tablet sideways"): lay it out at exactly 1366 × 768, centered, with bars.
Since Dec 8 a sideways tablet laid out 1366 wide but kept its own shape (1366 × 1024 at 1024 × 768), a taller screen than the laptop's.

- `tablet-across.ts` marks `<html class="tablet-across">` while it sets the 1366 viewport; `styles.css` makes the app's height 768 px
  (`--app-h`), the body 768 px tall and centered, the bars **black** (Eric offered the theme's ground or black; black reads as the frame).
- The body's transform makes it the containing block for everything fixed, so pop-ups and scrims stay inside the 1366 × 768 frame.
  A page taller than the frame scrolls inside it (the body scrolls; the window never does): the tablet's home is the 1024 to 1279 px one
  (no live window, Dec 8), a little taller than the laptop's.
- Known: a few full-screen effects that read `innerHeight` (the bosses' cinematics, the town's shop intros) still see 1024; they're drawn
  under the body's clip. Not worth more code for a layout Eric doesn't care about.
- The 900 × 700 window's 1 v 1 column gets a floor of 320 px (was 280; the laptop's is 340), the board giving up the width.
