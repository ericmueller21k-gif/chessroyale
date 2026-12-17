# The gambling ring always sits in the coins pill (Dec 6)

**Eric, Dec 6:** the gambling warning's red "!" ring must always sit in the top spot: inside the coins pill, at its right end, in the shop's top bar.

**What changed:** the ring used to show in the coins pill only on the Crates tab, through a portal that waited for the bar to exist, and drew in the page before it found it. A crate's own page drew it at the page's corner. Now `Shop.tsx` renders it in `.shop-head` whenever the Crates tab is open, which covers the tab and every crate page. The portal, its `head` state and the crate page's copy in `Crates.tsx` are gone.

**Test changed:** `e2e/crate-banner.spec.ts` ("the gambling warning's red ring…"). Its position check used the page's corner for a crate's page; it now uses the coins pill for both. No other check changed.
