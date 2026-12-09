# Figures always sharp, and the tower lag (Dec 9, 2026)

- **Eric (Dec 8, the tower lobby on his PC):** "I said that the pawn should always be sharp." And: "it took like 10 seconds at 5 frames per second."
- **Blur cause:** rooms smoothed any figure drawn under 1.5 times its picture's size in CSS pixels, so a figure enlarged 1.0 to 1.5 times (Eric's 2000 px window) or a phone's Close view was enlarged with bilinear filtering; the street engine filtered enlarged figures too. Not new: the same rule is on main.
- **Blur fix:** one rule, `town/sharp.ts` `smoothDown`: smooth only when drawn smaller than its device pixels; enlarged, nearest. Applied to every figure draw and the street engine's figure pages.
- **Call made:** nearest rather than re-making frames at screen size, which would cost 15 to 100 MB of frames on a big screen.
- **Lag cause:** opened straight into a building, `startTown` still dressed every street bot and the preview's crowd (12 riders), each making ~80 ride frames one a frame behind the room. On the street, the card waits for them.
- **Lag fix:** nobody from the street is dressed until the street wakes, under its own card (Eric: nothing outside the door loads until you walk out). Measured on the preview: 5–6 fps for 8 s before; 60 fps from the card after.
