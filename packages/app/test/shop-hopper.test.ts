/**
 * Chub & Chirp's burrow (Dec 17; docs/areas/town-square.md, "Chub & Chirp's burrow"): Hollow's cave recolored as theirs, Bun & Bug behind
 * the counter in the dog's spot, their intro as data. Pure: the art, the room (room.ts), the timeline.
 */
import { describe, expect, it } from "vitest";
import * as A from "../src/town/shops/hopper-art.ts";
import { SHOP_HOLLOW_LAYOUT, SHOP_HOLLOW_PIECES } from "../src/town/shops/hollow-art.ts";
import { inTalkRange, makeRoom, stepsFrom, tapTarget, walkable } from "../src/town/shops/room.ts";
import { SHOPS } from "../src/town/shops/shops.ts";
import { introOf } from "../src/town/shops/challenge.ts";
import { SIDEKICK_SHEETS } from "../src/town/sidekick-sheets.ts";
import { HOPPER_INTRO } from "../src/town/shops/intros/hopper.ts";
import { timelineAt, timelineBeats, timelineCues } from "../src/town/shops/timeline.ts";

const def = SHOPS.hopper!;
const room = makeRoom(A.SHOP_HOPPER_LAYOUT, def.keeper, 20, A.SHOP_HOPPER_FLOOR);

describe("Chub & Chirp's burrow (Dec 17)", () => {
  it("Bun & Bug keep the shop where Hollow's dog does: behind the counter, on squares nobody walks; Talk from the floor in front of it", () => {
    expect(def).toMatchObject({ home: "hopper", boss: "Chub & Chirp", crate: null, kid: "chubchirp", roof: "burrow", chatTone: "night" });
    expect(SIDEKICK_SHEETS[def.kid]).toBeDefined();
    expect([def.at, def.keeper]).toEqual([SHOPS.hollow!.at, SHOPS.hollow!.keeper]);
    expect(def.says!.length).toBeGreaterThan(0);
    for (let c = 4; c <= 7; c++) expect(walkable(room, c, 4), `counter ${c},4`).toBe(false);
    for (const k of def.keeper) expect(walkable(room, k.c, k.r), `keeper ${k.c},${k.r}`).toBe(false);
    const talk = tapTarget(room, room.start, def.keeper[0]!.c, def.keeper[0]!.r);
    expect(talk.kind).toBe("keeper");
    expect(talk.dest!.r).toBe(5);
    expect(inTalkRange(room, talk.dest!.c, 5)).toBe(true);
    expect(stepsFrom(room, room.start)[5 * 20 + talk.dest!.c]).toBeGreaterThan(0);
  });

  it("is theirs: Hollow's tree, sled, heap, stocking, bulbs, crack and crate gone, his calendar off the backdrop; their knoll, carrots and shamrocks in", () => {
    const names = new Set(A.SHOP_HOPPER_LAYOUT.map((p) => p.name));
    for (const n of ["showpiece", "sled", "pile", "stocking-rock", "crate", "bulbs", "bulbs-b", "bulbs-c", "bulbs-step", "rock-crack"]) expect(names.has(n), n).toBe(false);
    for (const n of ["knoll", "carrot-crate", "carrot-pile", "shamrocks-w", "blooms-e", "counter", "armchair", "fire-pit", "lantern", "entrance"]) expect(names.has(n), n).toBe(true);
    for (const p of A.SHOP_HOPPER_LAYOUT) expect(A.SHOP_HOPPER_PIECES[p.name], p.name).toBeDefined();
    // (Every floor tile is Hollow's, in the same squares: the cave's shape, its mouth, its pond the lawn.)
    expect(A.SHOP_HOPPER_LAYOUT.filter((p) => /^(floor|circle)-/.test(p.name))).toEqual(SHOP_HOLLOW_LAYOUT.filter((p) => /^(floor|circle)-/.test(p.name)));
    expect(A.SHOP_HOPPER_PIECES.backdrop!.anims.idle!.frames[0]!.layers.length).toBeLessThan(SHOP_HOLLOW_PIECES.backdrop!.anims.idle!.frames[0]!.layers.length);
    // (Every piece its own picture: recolored ones named apart from Hollow's.)
    const ids = Object.values(A.SHOP_HOPPER_PIECES).map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(Object.values(SHOP_HOLLOW_PIECES).some((c) => c.id === id), id).toBe(false);
    expect(A.SHOP_HOPPER_LIGHTS.every((l) => ["lantern", "lantern-b", "fire-pit", "backdrop"].includes(l.piece))).toBe(true);
  });

  it("their challenge: a carrot at Chirp's feet, the line with a chirp, the kick (its toss and thunk), the table popping up, their rising wipe", () => {
    expect(introOf("hopper")).toMatchObject({ custom: true, name: "Chub & Chirp", layout: "across", cues: { chirp: "hopperChirp", toss: "hopperToss", thunk: "hopperThunk", table: "pop", storm: "hopperHop" } });
    const tl = HOPPER_INTRO.timeline;
    expect(timelineBeats(tl).map((b) => b.step)).toEqual(["face", "line", "pause", "kick", "land", "pop", "table", "swing", "done"]);
    expect(timelineCues(tl).map((c) => c.cue)).toEqual(["chirp", "toss", "thunk", "table"]);
    const at = (step: string) => timelineBeats(tl).find((b) => b.step === step)!;
    expect(timelineAt(tl, 0).cast.carrot).toMatchObject({ on: true, anim: "lie", lift: 0 });
    // (Up over its flight and down on the table's spot by the time it lands, stuck there; gone as the table comes up.)
    const mid = timelineAt(tl, (at("kick").at + at("kick").end) / 2 + 65).cast.carrot!;
    expect(mid.anim).toBe("spin");
    expect(mid.lift).toBeGreaterThan(0.8);
    expect(timelineAt(tl, at("land").at).cast.carrot).toMatchObject({ anim: "stuck", lift: 0, to: "table", u: 1 });
    expect(timelineAt(tl, at("pop").at).cast.carrot!.on).toBe(false);
    expect(timelineAt(tl, at("pop").at).cast.table!.on).toBe(true);
    expect(HOPPER_INTRO.storm?.rise).toBe(true);
  });
});
