# A tutorial crate's opening waits until it can all be drawn

Eric, Dec 27: "when you open a tutorial crate it's glitchy, let it load properly first" (the gold beam alone, cut off flat, no card).

**Cause:** the beam started 100 ms before the crate's card. The beam moves by `transform`, which goes on while the page is busy, but the card was
un-hidden by an animation of `visibility`, which only the page can run. With the page held for 0.9 s at that moment, the old build shows his picture
exactly. At full speed the beam was still alone for about 5 frames on every opening.

**What players see**
- The free crate's card and the "BONUS!" card wait under "Opening…" (the bonus over its item's card) until the picture, the fonts, the light and the
  sound are ready, at most 10 s. Card and beam then start in the same frame, with the beam's foot behind the solid card.
- "Your free crate" stays readable over the beam, which covered it for 2 seconds. "Opening…" clears once the card is up.
- The page brightens as the free crate's card leaves. It used to jump from dark to bright.
- Every crate's strip also waits for its rides' drawings, so a "???" tile no longer shows the pawn alone at first.
- The champion's opening also waits for its light. No new text. The spin, the 400 ms still, the near misses, all lengths and the sounds are unchanged.

**How:** `BonusStage` (shared by both cards), `stripRides`, `masksDrawn`; the tutorial's last step gets the pictures, light and sounds ready.
New scene `free-crate`. The Welcome Chest has no beam, and the walk to the locker was watched frame by frame: nothing to fix.

**Checks changed:** `bonus-crate.test.ts`: `BONUS.cardAt < beamMs` → `BONUS.inMs < beamMs` (`cardAt` is gone: the card starts with the beam).
**Checks added** (`tutorial-crates.spec.ts`): the card's picture held back (with and without reduced motion), a picture that never comes, the card on
every key size. The crate's picture is inlined in the code, so the tests hold its decoding instead of a request.

**Tests run here:** typecheck; 57 unit tests; on the phone project the new specs and the crate-banner, claw, shop crate, champion-open and
welcome-crate openings, all green. Not run here: the desktop project, the rest of the suite (CI), and real Safari.

**Lane:** targeted. Stills and clips: branch `stills/tutorial-crate-start`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsqVEM7273x8kdQFhh
