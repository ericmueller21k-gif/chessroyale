# Split the town's area page: the world engine gets its own page, its history goes to docs/history

Docs only (light lane). Bloat sweep of Dec 10 (H2): `docs/areas/town-square.md` was 2,451 lines (about 70k tokens), read by every helper working in the town.

**What moved where** (verbatim; only some heading levels changed):
- **To the new `docs/areas/world-engine.md` (535 lines):** "The world engine" (how it works, the module map, who owns what, a full-size map or a dungeon), "Rooms on the engine" and "Frame rate inside" (from "Inside a shop"), the old renderer's "The drawing" and "WebGL" (from "How it works"), "Frame-rate pill" and "Frame report" (the loading screen, the bake, the districts, the picture service, the town doubled, the render pass), and the test note "The street town's specs run on WebGL".
- **To the new `docs/history/town-square.md` (290 lines):** "How the world engine got here", Eric's three tries, the look pass, "What changes in the look", "Calls made along the way", "Local runs", and the street town's rounds 2 to 5 and the north edge (Nov 5 to 6).
- **Left on the town page:** a pointer where each part was, naming the moved sections, so code comments that cite them ("By district", "The town doubled") still lead there; a new "Music" heading for the town's music lines that sat inside the frame report; a 17-line "Today, in short" summary of the street town in place of its rounds (the plan, rows, boxes, walking, the view, its tests). The "Every figure whole" rule (Eric, Nov 4) is kept in that summary and on the engine page.

**Line counts:** town-square.md 2,451 → 1,689. The target was under 1,200; what's left is today's behavior (the bosses' rooms and challenges, the chat log, the bots, the tests). To get under 1,200, a follow-up could move the town's chat log and its tests to `chat.md`, and the old 46 × 46 town's story still told in "How it works" ("The layout", parts of "The camera") to the history page once someone checks each line against the code.

**Also:** `docs/areas/README.md` lists the new page; `scripts/impact.mjs` maps `packages/app/src/world/` to it (fallback), gives it the town's rules section ("The town square") and its words (world engine, Three.js, lightmap, the pen, old renderer). Links that named moved sections now point to the new page: `docs/decisions/2026-11-27-town-hitches-2.md`, `2026-12-06-town-render-pass.md`, `2026-12-06-world-engine.md`, `.claude/LESSONS.md` ("Every window its own light"). Every relative link on the three pages resolves except three that were already broken on main (town-square.md, "Inside a shop": `2026-11-02-building-interiors.md`, `shop-zoom.md`, `bigger-showpieces.md`, which live on the art branch).

**Player-visible changes:** none. **Changed checks:** none (no test or guard edited; every guard test `docs/rules/eric.md` names that was on the page is still on the town page or the engine page).

**Lane:** light (docs, plus three lines in the impact map's tables). Check: every non-blank line of the old page is on one of the three pages (only heading levels differ).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRs8X8NSstLwEaiYizn
