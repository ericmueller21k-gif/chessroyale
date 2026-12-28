# A tutorial crate's opening waits until it can all be drawn (Dec 27, 2026)

Eric: "when you open a tutorial crate it's glitchy, let it load properly first". He saw the gold beam alone, cut off flat, with no card.

- **Cause:** the beam started 100 ms before the card, and only the page itself could show the card, so on a busy phone the beam stood alone.
- **Now** the crate's card (a bonus crate's too) waits under "Opening…" for its picture, the fonts, the light and its sound, at most 10 s. Card and
  beam then start in the same frame, the beam's foot behind the solid card.
- The strip also waits for its rides' drawings, so a "???" tile never shows the pawn alone.
- **My calls:** the free crate's title is over the beam, which covered it for two seconds, and the page brightens as the card leaves.
- The spin, its still, the times and the sounds are unchanged.
