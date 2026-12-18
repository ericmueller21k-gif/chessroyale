# Figures sharp down to half their pixels (Dec 17, 2026)

- **Eric, Dec 17:** "why the fuck is my guy showing up blurry again?" Then, in the town shop: "just like the 2 pawns."
- **Cause 1 (the street):** a figure was filtered as soon as it was drawn under its own size. Eric's 2000 px window, zoomed out, draws
  it at 0.94 to 1.01 times, where filtering blurs it.
- **Cause 2 (the town shop):** each ride frame placed the pawn at a fraction of a pixel with smoothing on, so every frame held it
  blurred, and the room then enlarged it.
- **Fix:** figures are nearest down to half their pixels (`town/sharp.ts` `SHARP_DOWN`, read by the rooms and the street's shader), and an
  upright pawn lands on whole pixels in its ride frame (`rides.ts` `frame`). Guard: `e2e/town-street-render.spec.ts`. Details:
  `docs/areas/town-square.md` and the Dec 17 story in `docs/history/lessons.md`.
