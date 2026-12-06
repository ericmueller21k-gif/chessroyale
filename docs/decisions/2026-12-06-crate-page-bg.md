# Crate page background (Dec 6)

**Eric, Dec 6:** the Crates tab's new background (purple, or blue) should also show behind a crate's own page.

**What changed:** the background layer is now a shared class, `.crates-backdrop`, added to the crate page, the welcome page and the
boss-pick page (`packages/app/src/screens/Crates.tsx`). The crate room keeps its own tint on top of it. The `.crates-tab` rules stay
for the tab's own layout.

**Call made:** the crate room, the welcome page and the boss pick all get the background, not only the crate room. They sit in the same
window, so a half-changed window would look broken.

**Test:** the "backgrounds" test in `e2e/shop.spec.ts` now opens a crate and checks that its page carries the backdrop class and the same
painted background as the tab.
