# Take Bramble's and the Hidden Boss's drawings off the first download

Every visitor downloaded these two bosses' drawings before home showed, each through one import. They now load with the match, as every other boss's do.

| Main file (`npx vite build`, same command on both) | main | this PR | less |
| --- | --- | --- | --- |
| bytes | 2,323,221 | 2,226,247 | 96,974 (4.2%) |
| gzip -9 | 805,656 | 770,260 | 35,396 |

**What changed**
- **Bramble:** his hunt (`huntAt`), which reads his drawing, moved unchanged from `bramble-show.ts`, which every board imports, to
  `characters/bramble-hunt.ts`, which only his screens import.
- **The Hidden Boss:** `recluse-phase2.ts` keeps the three lengths it read from his drawing as numbers (`CHANGE_ART`: 880, 400 and 680 ms).
- The boss recipe in `docs/areas/bosses.md` says what may not import a drawing.

**For players:** nothing changes on screen or in sound. No new text.

**Checks changed:** none removed or loosened, and no guard test touched. Added:
- `first-load.test.ts`: nothing the page, `Board.tsx`, `net.ts`, `bramble-show.ts` or `recluse-phase2.ts` imports is a boss's drawing or effects. `solo.ts` isn't followed:
  it loads with the match and imports its screens, so it reaches every boss's drawing by design.
- `recluse-phase2.test.ts`: `CHANGE_ART` equals his drawing's own lengths.
- `bramble-show.test.ts`: import paths only.

**Tested**
- Typecheck of the app and e2e; the unit tests of the touched files.
- Locally, phone and computer: `bramble`, `recluse` and `boss-smoke` for Bramble: 31 passed, 7 skipped by their own screen-size rules (the smoke spec has no test of the Hidden Boss).
- Filmed main and this branch on a phone at 4x CPU slowdown, one run each, every frame read: Bramble's catch on the first move of a battle, and the Hidden Boss's change to phase 2. In
  both versions the first frame is already drawn and no frame is blank. The change's poses start within 20 ms of main's.

Lane: targeted.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRskijQ5KaGsawQkjga
