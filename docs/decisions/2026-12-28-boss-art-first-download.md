# Two bosses' drawings off the first download (Dec 28, 2026)

From the Dec 28 pipeline audit: every visitor downloaded Bramble's and the Hidden Boss's drawings before home showed, each through one import. Nothing
a player sees changes.

- **Bramble:** his hunt (`huntAt`), which reads his drawing, moved from `bramble-show.ts`, which every board imports, to
  `characters/bramble-hunt.ts`, which only his screens import. No numbers copied.
- **The Hidden Boss:** `recluse-phase2.ts` keeps the three lengths it read from his drawing as numbers (`CHANGE_ART`). Online, his phase change
  is timed as the server's message arrives, so they can't wait for the match's files. A test holds them to his drawing.
- **The guard:** `test/first-load.test.ts` follows the imports of the page, `Board.tsx`, `net.ts` and `recluse-phase2.ts` and fails on any drawing. `solo.ts`
  isn't followed: it loads with the match and imports its screens.
