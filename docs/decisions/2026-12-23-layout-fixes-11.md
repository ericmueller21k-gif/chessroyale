# Three layout fixes, second batch (Dec 23, 2026)

- **84, the Battle Tower's title in a 900 to 1099 px window:** the item you carry took its full width first and covered the floor's
  number. With an item, "Floor N" and the hearts share a row, and the item has the row under them. With two or three items the icons are
  18 px, and on every computer they no longer take width from the title.
- **85, a touch laptop's window:** computers ignore the viewport tag that makes a sideways tablet's page 1366 px wide, but the page
  still took the tablet's 768 px frame. Its top and bottom were cut off. The frame now waits until the page is that wide. Tablets are
  unchanged.
- **89, an admin's phone:** in solo and the tower, the panel's words start under the testing buttons. Players have no buttons, so nothing
  changes for them.
