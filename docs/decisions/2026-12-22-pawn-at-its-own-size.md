# Your pawn is made big once and only shrunk (Dec 22, 2026)

**Eric, Dec 22:** "It keeps getting fixed and it keeps reverting"; "whenever you zoom out, it won't look blurry no matter what."

- **Cause:** one 160 px picture, stretched 0.5 to 2.1 times, copied nearest.
- **Fix, his idea:** your pawn, items and ride are made once as big as the closest view needs and shrunk by averaging. As sharp to the eye as
  making them again at each size, with far less code.
- **Memory** (canvases and GPU textures on the street, before → after): phone on the cart 164 → 225 MB, no ride 159 → 160; his window on the
  cart 162 → 284, no ride 156 → 158.
- **Kept sharp on phones too (the director's call):** the Nov 27 reloads came at about 690 MB, and a battle holds none of the ride. If a phone
  ever reloads, cap phones at 300 px: about half the extra memory, softer only zoomed in.
- **At most 640 px a pawn (my call):** a 2000 px window at a pixel ratio of 2 would overfill the GPU's pages. Its closest views still enlarge
  you, about 1.3 times.
- **Frames cut to what's drawn, tilted pawns turned as shapes (my call):** for everyone, the code being shared.
- Replaces your pawn's part of [Dec 9](2026-12-09-figures-sharp.md) and [Dec 17](2026-12-17-figures-sharp-down-to-half.md).
