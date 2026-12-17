# The shop at the small window (Dec 6, 2026)

- **What was wrong:** at the small window key size (900 × 700, a mouse window under 1024 px), the shop's three tabs ran about 340 px past
  the window's right edge, cutting off the coins pill, the tabs and the crate rows. This had been on `main` for a while.
- **Cause:** from 900 px wide the computer game layout sets the window's `--col` to the window's width. The front door's column stays the
  phone's 560 px until the computer frame starts at 1024 px, but a screen inside it (`.screen` is `width: var(--col)`) took the window's width.
- **Fix:** `.fd-center` sets its own `--col` (the phone's `min(100vw, 560px)`) everywhere, not only on an upright tablet. The computer
  frame's `--col: 100%` from 1024 px still wins. The other seven key sizes are pixel for pixel the same (shop and profile; home's sheet
  differs only by its animations, and its small window looks the same by eye).
- **Check:** `e2e/shop.spec.ts`, "the shop page's width": on the computer project, every tab at 900 × 700 fits inside the window.
