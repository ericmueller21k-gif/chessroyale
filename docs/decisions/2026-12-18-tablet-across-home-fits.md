# Home fits the sideways tablet's frame (Dec 18, 2026)

Open since Dec 13 ("sideways-tablet home scrolls a little in its frame"). The sideways tablet gets the 1024 to 1279 px home (no live
window: Dec 8), which was 879 px tall in the laptop's 768 px frame and scrolled 111 px. Any 1024 to 1279 px window under 879 px tall did
the same.

- **The call (hub):** your pawn gives back the missing height. Everything else on that home takes 609 px, so the pawn is
  `min(298px, 100%, max(120px, (app height - 609px) × 170/154))` wide: full size from 879 px tall, 175 px wide (159 tall) in the
  768 px frame. Nothing else changes size, so the play column keeps the boxes Eric's rules guard.
- It reads `--app-h`, not a height media query: the tablet's page is 1366 × 1025 to its media queries, though its frame is 768 tall.
- From 1280 px with a mouse the wide home sets its own pawn, so laptops and desktops are unchanged.
- The pawn could have kept more size by also shrinking PLAY and Chess Town's button as the short laptop does; one rule was simpler.
- Test: `e2e/home-layout.spec.ts`, "a tablet held sideways": the body doesn't scroll, and the cards end inside 768 px.
