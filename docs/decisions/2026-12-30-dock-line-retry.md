# The dock's line that needed a second try (Dec 30, 2026)

`boss-dock.spec.ts:507` failed once on main: a line 24 px too wide at 390 px. The fault was the test's.

It writes its long lines straight into the dock, then goes from 410 to 390 px so the dock fits them. Once, no frame was drawn between the
two widths. The dock saw no change, and the new line kept the fit of the one before until the dock next redrew itself, up to 200 ms later. A line
of the game's own is fitted as it's drawn, before it shows, so a player doesn't meet this.

The test now waits until the page has drawn each width. What it checks is the same.
