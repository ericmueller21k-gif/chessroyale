Layout audit item 11: the coin pop-up's heads-up.

**What changed**
- While the coin pop-up is open, the page under it no longer scrolls (`html:has(.coins-scrim) { overflow: hidden }`). The pop-up's own card still scrolls on a short screen. The heads-up box was already centered in the window. It only looked high because the shop scrolled under it.
- Upright tablet: the pop-up is the phone's card (560 px) zoomed by `--tz`, so it covers about 75% of the width instead of running edge to edge. The heads-up, band question and checkout over it are zoomed too.
- The stills tool (`scripts/screen-stills/layout.spec.ts`) now reads a locked page (overflow hidden on the root) as not scrolling.

**Player-visible:** a swipe over the coin pop-up no longer moves the shop under it. On a tablet held upright, the pop-up and its heads-up are bigger and centered, the same as the other pages.

**Checks (old → new):** added `e2e/profile.spec.ts` "the coin heads-up: centered in the window, the shop under it locked, scaled up on the upright tablet" (`@phone-only`, at 360 × 740 and 1024 × 1366). It fails without the fix (the page scrolled 374 px) and passes with it. No checks were changed or removed.

**Lane:** light (CSS, one check). Stills: branch `stills/coin-headsup`, `coins-popup.png`.
