# Moo's Full Moon: the moon and the land on the same frame (Dec 2, 2026)

**Eric, Dec 2:** "it still shows the moon first, so you can see the moon before you see the landscape ... it should really be making
sure that they appear at the exact same moment. And like that should be an easy thing to just validate and check that they show up at
the same frame."

**Cause:** the field's sky, rising moon and front (one picture since Nov 20) were three elements, each with the fade-in's opacity, so the
bright moon showed through the half-faded hills for the whole fade; each could also be decoded and painted on its own frame.

**Fix:** the field is one canvas (`drawField` in `MooCinematic.tsx`). Every layer of a frame is drawn on it at once, from a loaded picture,
and nothing is drawn until that picture has loaded. The canvas fades as one, by its own opacity. Looks, beats and the late-picture fallback
are unchanged. The other bosses have no layered backdrop: Birdie's cutscene is one picture, and the Stranger's storm is already drawn on a
canvas from loaded sheets.

**Proof:** `e2e/moo.spec.ts` reads the canvas's pixels every frame. The moon is drawn only with the land, the first frame shows both, and
under the hill line only the hill shows. The cold-load test holds both pictures back. `npm run frames:moo -- <dir> full` now saves every
frame of the fade (`*-first-frames/`).
