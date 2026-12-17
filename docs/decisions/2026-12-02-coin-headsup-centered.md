# The coin heads-up: centered, the page locked, scaled on the tablet (Dec 2, 2026)

Layout audit item 11: the coin pop-up's "Heads up" box looked high on phones because the shop under it still scrolled (112 to 324 px). The box
was already centered in the window. Now the page under the pop-up is locked while it's open (`html:has(.coins-scrim) { overflow: hidden }`).
On the upright tablet the whole pop-up is the phone's card (560 px) zoomed by `--tz`, about 75% of the width, with its moments zoomed too
(Eric's tablet rule, Dec 2). The stills tool now reads a locked page (overflow hidden on the root) as not scrolling.
