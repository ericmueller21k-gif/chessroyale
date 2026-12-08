# World engine: Eric's lights, section 6, and "efficient by default" (Opus, effort high)

Effort high: drawing, the frame loop and the engine's structure, for the town every player will use.

**Start from** `claude/world-engine` once the director has merged `claude/world-engine-audit` into it (the director tells you the head).
Read `notes/world-engine-audit-neon.md` (on `claude/director-notes`) sections 5-6, `docs/areas/town-square.md` "The world engine",
`.claude/LESSONS.md`, `docs/rules/eric.md`. Run `node scripts/impact.mjs` on what you plan to change.

**Eric, Dec 7 (his words, short):**
- Night "is way too many lights ... just the street lights is probably enough, and a couple windows in a couple of the buildings lit is
  plenty ... like how the Battle Tower just has a few lights on." He asked whether every window is its own light ("that would be really dumb").
- Audit section 6: items **1, 3, 4 yes**; item **2 (DPR cap) no**: keep full sharpness.
- "I want to be able to say, let's build a new building, or this new dungeon, and it gets built, and it doesn't have sloppy, slow code."

**Do, each verified (a unit check for logic, a measurement for cost):**
1. **A handful of lit windows.** A fixed, seeded handful lit (one share number in `feel.ts`, a few percent; a couple of buildings, not
   all); every other window a dark pane: no glow, no pool share, no halo. Same in the old renderer only if it's one line; otherwise 3D only.
2. **Halos only on real lights** (lamps, lanterns, torches, candles, doors' lamps): none on windows. Report the halo quad count before
   (about 7,550) and after.
3. **Section 6 item 1** (depth write off on smooth batches, glows before smooth, back-to-front within a shared batch, the clamp), **item 3**
   (lamp flames flicker), **item 4** (`uNear` lowered; pick the value by looking at corners and fences; say which).
4. **Efficient by default, in the structure:** the engine owns every GPU object it makes (made through it, freed by it on leave; a
   world never calls `new THREE.*` for something drawn), culling and batching are the engine's (a new block or light is chunked and
   culled without the world doing anything), uploads are ranged, nothing allocates in the frame loop. Add a unit check that fails if
   a world-side file makes a drawn Three.js object directly. Write "Building on the world engine" on the town page (a short list: how
   to add a building, a light, a figure, a room, and what you get for free) and one line in `.claude/LESSONS.md`.
5. Dusk and night stills, before and after, phone and computer, under `notes/assets/world-engine-lights/`; the key-sizes sheet at
   night (`node scripts/key-sizes.mjs notes/assets/world-engine-lights/night.png /town`): look at every cell.
6. `@perf` town specs (phone and computer), night, looks on: draws, triangles, our code ms, before and after.

**Lane:** full (the world-engine PR carries `full-e2e`). Decision note under 250 words. Push at each real step. `node scripts/impact.mjs
--diff` before the last push. PR body (40 lines at most) in `notes/pr-body.md` ON YOUR BRANCH, push, stop. Don't open a PR or wait on CI.
Run only the specs you change, under the shared e2e lock. Commits end with only `Claude-Session: <your session URL>`, no
Co-Authored-By. American English and American words.
