/**
 * Sawyer's Woodshed (Dec 17; docs/areas/town-square.md, "Sawyer's Woodshed"): Chip, the Shopkeeper, on the workbench as the art has it;
 * the room's way to him and its battle circle; his intro's beats in order. Pure: the art, the room (room.ts), the timeline.
 */
import { describe, expect, it } from "vitest";
import { SHOP_SAWYER_CRATE_AT, SHOP_SAWYER_LAYOUT, SHOP_SAWYER_MARKS, SHOP_SAWYER_PIECES } from "../src/town/shops/sawyer-art.ts";
import { SHOPS } from "../src/town/shops/shops.ts";
import { inTalkRange, makeRoom, tapTarget, walkable } from "../src/town/shops/room.ts";
import { SAWYER_INTRO } from "../src/town/shops/intros/sawyer.ts";
import { timelineBeats, timelineCues } from "../src/town/shops/timeline.ts";

const def = SHOPS.sawyer!;
const room = makeRoom(SHOP_SAWYER_LAYOUT, def.keeper);

describe("Sawyer's Woodshed", () => {
  it("Chip stands on the workbench's top, on its middle (its own row, raised from its foot to its top); his squares behind it; no crate, a line instead", () => {
    expect(def).toMatchObject({ home: "sawyer", boss: "Sawyer", crate: null, kid: "sawyer", at: [9.5, 3], keeper: [{ c: 9, r: 2 }, { c: 10, r: 2 }], roof: "lodge", chatTone: "day" });
    expect(def.says?.length).toBeGreaterThan(0);
    const counter = SHOP_SAWYER_LAYOUT.find((p) => p.name === "counter")!;
    expect(counter).toMatchObject({ col: 8, row: 3, w: 4, solid: true });
    expect(def.lift).toBe(SHOP_SAWYER_PIECES.counter!.foot[1] - SHOP_SAWYER_CRATE_AT[1]);
    expect(def.at[0]).toBe(counter.col + (counter.w! - 1) / 2);
    expect(def.at[1]).toBe(counter.row);
    for (const k of def.keeper) expect(walkable(room, k.c, k.r), `keeper ${k.c},${k.r}`).toBe(false);
    const there = tapTarget(room, room.start, def.keeper[0]!.c, def.keeper[0]!.r);
    expect(there.kind).toBe("keeper");
    expect(inTalkRange(room, there.dest!.c, there.dest!.r)).toBe(true);
  });

  it("the aisle from the door to the bench, the circle's middle and both marks are walkable; his blades, stumps and logs are solid; Timber's showroom is gone", () => {
    for (let r = 4; r <= 18; r++) for (const c of [9, 10]) expect(walkable(room, c, r), `aisle ${c},${r}`).toBe(true);
    for (const m of [SHOP_SAWYER_MARKS.boss, SHOP_SAWYER_MARKS.you]) expect(walkable(room, m[0], Math.floor(m[1])) && walkable(room, m[0], Math.ceil(m[1]))).toBe(true);
    for (const [c, r] of [[6, 1], [13, 1], [18, 6], [3, 9], [16, 9], [15, 3], [16, 3], [2, 12], [2, 14]] as const) expect(walkable(room, c, r), `prop ${c},${r}`).toBe(false);
    for (const gone of ["king-big", "showpiece", "sale-sign", "display-table", "crate"]) expect(SHOP_SAWYER_LAYOUT.some((p) => p.name === gone), gone).toBe(false);
  });

  it("his intro: on the marks, the tape out, his line, the tape back, his rev, the table's pop, the table; the tape's sound out and back", () => {
    expect(timelineBeats(SAWYER_INTRO.timeline).map((b) => b.step)).toEqual(["face", "tape", "line", "snap", "rev", "pop", "table", "done"]);
    const cues = timelineCues(SAWYER_INTRO.timeline).map((c) => c.cue);
    expect(cues.filter((c) => c === "tape")).toHaveLength(2);
    expect(cues).toContain("rev");
    expect(cues).toContain("table");
  });
});
