# The world engine: a failing start, the lights, section 6 (Dec 8, 2026)

**A failing start (Eric, Dec 7: "We're not going to support these random ass old phones anyway.").** Never the old town. No WebGL
2: "Chess Town can't run on this device." No context, or lost and not back: one reload, then "The town didn't load. Please retry."
Lost and back: the loading card, then the town. `?engine=old` stays our own switch until Eric has played the 3D town about two weeks
after launch (not Dec 14).

**The lights (Eric: "a couple windows in a couple of the buildings lit is plenty").** Our calls:
- A light of its own is what the art gives a halo (lamp, lantern, sconce) or a flicker (a flame), and a door's pool; the bake marks
  it. Anything else lit is a window.
- `feel.ts litWindows`: 3% of windows, two to a building, fixed seed (76 windows on 39 of 188 buildings). The rest are dark panes. 3D only.
- Halos on lights only: 2,560 a town copy before, 23 after.

**Section 6 (Eric: 1, 3, 4 yes; 2 no).** Smooth figures write no depth, draw after the glows, sort within a shared picture, clamp
their color. The park lamp's flame flickers (its art, so in both renderers). `uNear` 0.3 to 0.12 (`SPRITE_NEAR`), picked from
the corner and fence stills.

**Efficient by default:** only `world/engine.ts` uses Three.js (a unit check holds it); the town page's "Building on the world engine".
