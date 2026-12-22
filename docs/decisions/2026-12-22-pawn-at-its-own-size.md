# Your pawn is made at the size it shows (Dec 22, 2026)

**Eric, Dec 22:** "Fix the fucking blurriness of the pawn ... It keeps getting fixed and it keeps reverting ... render the fucking thing."

- **Cause:** one picture of fixed size, stretched 0.5 to 2.1 times. Dec 9 and 17 only changed the stretching.
- **Fix:** `town/sharp-you.ts` makes your pawn, items and ride from their drawings at the exact pixels they take, on the street, in rooms and in the maze.
- **One size a zoom step (my call):** the trailing camera drew you 0.71 to 1.7 times your size as you ran. You now keep your standing size.
- **Everyone else (my call):** still one shared size a look, stretched with clean edges in the shader. Each at its own size: 4 to 19 MB a rider.
- **Frames cut to what's drawn (my call).**
- **Trail marks (my call):** made at your size, then stretched with clean edges: each lies at its own distance.
- **Left alone:** the town draws at 2 pixels a CSS px at most, so a phone at 3 enlarges all of it 1.5 times.
- Replaces the pawn's part of [Dec 9](2026-12-09-figures-sharp.md) and [Dec 17](2026-12-17-figures-sharp-down-to-half.md).
