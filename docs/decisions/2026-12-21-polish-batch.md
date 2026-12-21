# Polish batch, Dec 21

The director's queue (job 4): the town's statue quote and name tags, Santa's scene and reduced motion, the token maze at 320 px, the locker's free boards.

- Santa's mark pulse went on Dec 20 (ffbc673a), so reduced motion covers what's left: his step back on a computer (no slide) and the thrown piece (no spin or swell).
- The maze's card is as wide as the minimap's edge below 604 px, so it covers the map whole. The 320 px fixes apply only under 360 px, so no key size moves.
- The locker opens at once while your account loads: its frame, tabs and the free boards. The other tabs wait on the loading view.
- The load's `askAhead` still asks for the old renderer's tags on the 3D path. It mixes them with pictures the 3D path uses, so it's left as is.
