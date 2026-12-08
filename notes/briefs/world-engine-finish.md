# World engine: the last red specs and what isn't drawn in 3D yet (Opus, effort high)

Effort high: drawing, animation and the frame loop of the town every player will use.

**Start from** `claude/world-engine` (head ddedfd71 or later) and work on it. Read its `notes/pr-body.md`, `docs/areas/town-square.md`
"The world engine" (and its "Building on the world engine": follow it; anything new goes through the engine, never `new THREE.*`
outside `world/engine.ts`), `.claude/LESSONS.md`, `docs/rules/eric.md`. Run `node scripts/impact.mjs` on what you plan to change.

**Why:** the 3D town can't merge red, and Eric wants it live. The full suite on this branch (run 47968986097 and later) was still red on:
the "zzz" (`town-afk` :76), an item's loop frames (`town` :1912), the ride state hook (`town` :1480, :1805), the lamp and doorway
glow test points (`town` :382, :629), a sky sliver at street level (`town-rows` :101: 0.0095 against 0.005, phone, Fountain Street
west), and `zebra-home` :285 (red on both tries once, green before: find out why; place it in `e2e/areas.json` if it isn't).

**Do, in order, each at its cause (never skip, disable or quarantine a test; never pin a spec to `?engine=old` to get it green):**
1. Build in 3D what each red spec checks, so the spec passes on the engine: the zzz over an idle player, item loop frames, the ride
   state the hook reports, the glow at lamps and doorways at the points the spec reads (if the spec reads an old-renderer detail,
   point it at the engine's equivalent and list it old -> new), and the sky sliver (the row's buildings meet the street).
2. The rest of "not in 3D yet": **check each first** (Eric found clouds already there), then build only what's missing: sun, moon,
   stars; run droplets; ride trails; snow caps on walls. Each through the engine, chunked and culled like the rest, nothing per frame
   that doesn't change.
3. The per-frame allocations left in `town/engine3d.ts` (the last helper's follow-up): remove them.
4. Every key size at dusk and night (`node scripts/key-sizes.mjs notes/assets/world-engine-finish/night.png /town`): look at each
   cell. One phone and one computer still showing the new pieces, under `notes/assets/world-engine-finish/`.
5. `@perf` town specs, phone and computer, night: draws, triangles, our code ms, before and after.

**Lane:** full (the PR carries `full-e2e`). Update the decision note (`2026-12-08-world-engine-lights.md` or a new short one, under 250
words) and the town page. Push at each real step. `node scripts/impact.mjs --diff` before the last push. Update `notes/pr-body.md` (40
lines at most, one body for the whole branch), push and stop. Don't open a PR or wait on CI. Run only the specs you change or that fail,
under the shared e2e lock. Commits end with only `Claude-Session: <your session URL>`, no Co-Authored-By. American English and words.
