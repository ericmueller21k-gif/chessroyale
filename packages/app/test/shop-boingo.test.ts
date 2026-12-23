import { beforeAll, describe, expect, it } from "vitest";
import { loadWords } from "../src/i18n/index.ts";
import { BOSS_CRATES, BOSS_CRATE_PRICE, bossCrateOf, itemDef } from "@chessroyale/core";
import { RACE, SHOP_BOINGO_CLAW_AT, SHOP_BOINGO_CLAW_SPOT, SHOP_BOINGO_LAYOUT, SHOP_BOINGO_LIGHTS, SHOP_BOINGO_MARKS, SHOP_BOINGO_N, SHOP_BOINGO_PIECES, SHOP_BOINGO_POOLS, SIGN_LINES, POGO_SIGN, pogoSign, raceAt, MAT } from "../src/town/shops/boingo-art.ts";
import { findPath, lightsAt, makeRoom, walkable } from "../src/town/shops/room.ts";
import { cabinetOf, slotOf } from "../src/town/shops/claw-cabinet.ts";
import { prizeRows, shopOf } from "../src/town/shops/shops.ts";
import { CHALLENGE_FEEL, introOf } from "../src/town/shops/challenge.ts";
import { CLOWN_INTRO } from "../src/town/shops/intros/clown.ts";
import { timelineAt, timelineBeats, timelineCues } from "../src/town/shops/timeline.ts";

beforeAll(() => loadWords(["town"]));

/** Boingo's Funhouse (Nov 6): docs/decisions/2026-11-06-boingo-home.md. */
const def = shopOf("clown")!;
const room = makeRoom(SHOP_BOINGO_LAYOUT, def.keeper, SHOP_BOINGO_N);

describe("Boingo's Funhouse: the room", () => {
  it("is 24 x 24, every piece drawn, the floor whole; every free square reached from the door", () => {
    expect(room.n).toBe(24);
    for (const p of SHOP_BOINGO_LAYOUT) expect(SHOP_BOINGO_PIECES[p.name], p.name).toBeDefined();
    const floor = SHOP_BOINGO_LAYOUT.filter((p) => /^(floor|ring)/.test(p.name));
    expect(floor).toHaveLength(24 * 24);
    expect(room.doors.map((s) => `${s.c},${s.r}`)).toEqual(["11,22", "12,22"]);
    for (let r = 0; r < 24; r++) for (let c = 0; c < 24; c++) if (walkable(room, c, r)) expect(findPath(room, room.start, { c, r }), `${c},${r}`).not.toBeNull();
  });

  it("the battle mat: 6 x 6 open squares in the middle, the marks on it, Boingo's west", () => {
    for (let r = MAT.r0; r <= MAT.r1; r++) for (let c = MAT.c0; c <= MAT.c1; c++) expect(walkable(room, c, r), `${c},${r}`).toBe(true);
    const [bc, br] = SHOP_BOINGO_MARKS.boss;
    const [yc, yr] = SHOP_BOINGO_MARKS.you;
    expect(bc).toBeLessThan(yc);
    expect(br).toBe(yr);
    for (const [c, r] of [SHOP_BOINGO_MARKS.boss, SHOP_BOINGO_MARKS.you]) expect(c >= MAT.c0 && c <= MAT.c1 && r >= MAT.r0 && r <= MAT.r1).toBe(true);
  });

  it("the counter and the keeper: the attendant behind the glass counter, 'Shopkeeper', talked to from in front", () => {
    expect(def).toMatchObject({ home: "clown", boss: "Boingo", crate: "Boingo's Boss Crate", kid: "funkeeper", roof: "arcade", chatTone: "night" });
    expect(room.counter.map((s) => s.c)).toEqual([9, 10, 11, 12]);
    for (const k of def.keeper) expect(k.r).toBeLessThan(room.counter[0]!.r);
    expect(def.keeper.every((k) => k.c >= 9 && k.c <= 12)).toBe(true);
  });

  it("the claw machine: a solid cabinet of 2 x 2 squares, its play spot in front of its coin slot, open and reachable", () => {
    const { col, row, w, d } = SHOP_BOINGO_CLAW_AT;
    for (let r = row - d + 1; r <= row; r++) for (let c = col; c < col + w; c++) expect(walkable(room, c, r), `${c},${r}`).toBe(false);
    expect(SHOP_BOINGO_CLAW_SPOT.r).toBe(row + 1);
    expect(SHOP_BOINGO_CLAW_SPOT.c >= col && SHOP_BOINGO_CLAW_SPOT.c < col + w).toBe(true);
    expect(walkable(room, SHOP_BOINGO_CLAW_SPOT.c, SHOP_BOINGO_CLAW_SPOT.r)).toBe(true);
    expect(findPath(room, room.start, SHOP_BOINGO_CLAW_SPOT)).not.toBeNull();
    // The coin slot is on the front's half before the spot.
    const cab = cabinetOf(col, row, w, d);
    const slot = slotOf(cab);
    expect(Math.abs(slot.x - SHOP_BOINGO_CLAW_SPOT.c)).toBeLessThan(0.5);
    expect(cab.z1).toBeLessThan(SHOP_BOINGO_CLAW_SPOT.r);
  });

  it("the price sign's words: the crate's price, on two lines", () => {
    expect(SIGN_LINES()).toEqual(["BOINGO'S POGO", `${BOSS_CRATE_PRICE.tokens} Boingo tokens`]);
  });

  it("the squirt race: five knights, one wins each race (a different lane next time), and the loop starts again", () => {
    for (let race = 0; race < RACE.players; race++) {
      const end = raceAt(RACE.winAt, race);
      expect(end).toHaveLength(5);
      expect(end[race % RACE.players]).toBe(1);
      expect(end.filter((x) => x >= 1)).toHaveLength(1);
      expect(raceAt(0, race).every((x) => x === 0)).toBe(true);
    }
    expect(SHOP_BOINGO_PIECES["squirt-race"]!.anims.idle!.frames).toHaveLength(RACE.frames * 2);
  });

  it("lights at every placement: every wall's bulbs, every lane's lights, the games, the pogo's spotlight", () => {
    const lit = lightsAt(SHOP_BOINGO_LIGHTS, SHOP_BOINGO_LAYOUT);
    for (const p of SHOP_BOINGO_LAYOUT.filter((p) => /^(wall|lane|spin|squirt|pogo)/.test(p.name))) expect(lit.some((x) => x.at === p), `${p.name} at ${p.col},${p.row}`).toBe(true);
    for (const l of [...SHOP_BOINGO_LIGHTS, ...SHOP_BOINGO_POOLS]) expect(SHOP_BOINGO_LAYOUT.some((p) => p.name === l.piece), l.piece).toBe(true);
  });
});

describe("Boingo's Boss Crate and his pogo", () => {
  it("in BOSS_CRATES with his ride, Boingo's Pogo, first; its sign's price the crate's", () => {
    const crate = bossCrateOf("clown")!;
    expect(BOSS_CRATES).toContain(crate);
    expect([crate.id, crate.name, crate.ride]).toEqual(["boss-clown", "Boingo's Boss Crate", "boingo-pogo"]);
    expect(itemDef("boingo-pogo")).toMatchObject({ name: "Boingo's Pogo", slot: "ride" });
    expect(prizeRows(def)[0]).toMatchObject({ id: "boingo-pogo", name: "Boingo's Pogo" });
    expect(POGO_SIGN).toBe(`BOINGO'S POGO: ${BOSS_CRATE_PRICE.tokens} Boingo tokens`);
    expect(pogoSign(1)).toBe("BOINGO'S POGO: 1 Boingo token");
  });

  it("its crate's drawing: below the lid, every frame's stripes inside the box, x 3 to 28 (Eric, Nov 12: no yellow past its right edge)", () => {
    const ch = SHOP_BOINGO_PIECES["crate"]!;
    const xs = new Set<number>();
    for (const anim of Object.values(ch.anims))
      for (const fr of anim.frames)
        for (const L of fr.layers)
          ch.parts[L.part]!.grid.forEach((row, y) => [...row].forEach((k, x) => k !== "." && L.y + y >= 12 && xs.add(L.x + x)));
    expect([Math.min(...xs), Math.max(...xs)]).toEqual([3, 28]);
  });

  it("his challenge, his own (Dec 17): two honks with his line, the table drops onto his mat and bounces in (a boing each landing), his swing, the default wipe (his slide whistle)", () => {
    expect(introOf("clown")).toMatchObject({ custom: true, name: "Boingo", line: "Step right up! Honk honk!", layout: "across" });
    expect(introOf("clown")!.cues).toEqual({ honk: "clownHonk", boing: "clownBoing", wipe: "clownSlideUp" });
    const tl = CLOWN_INTRO.timeline;
    const beats = timelineBeats(tl);
    expect(beats.map((b) => b.step)).toEqual(["face", "line", "pause", "drop", "bounce", "settle", "table", "swing", "done"]);
    const at = (s: string) => beats.find((b) => b.step === s)!.at;
    const cues = timelineCues(tl);
    expect(cues.filter((c) => c.cue === "honk").map((c) => c.at)).toEqual(CHALLENGE_FEEL.boingo.honkAt.map((ms) => at("line") + ms));
    expect(cues.filter((c) => c.cue === "boing").map((c) => c.at)).toEqual([at("bounce"), at("settle"), at("table")]);
    // (Nothing on the mat until the drop; the table and its board fall together, land, bounce and settle; then the room's table.)
    expect(timelineAt(tl, at("drop") - 1).cast.board?.on ?? false).toBe(false);
    for (const t of [at("drop") + 50, at("bounce") + CHALLENGE_FEEL.boingo.bounceMs[0] / 2, at("settle") + 60]) {
      const c = timelineAt(tl, t).cast;
      expect(c.bounce!.lift, `${t}`).toBeGreaterThan(0);
      expect(c.board!.lift, `${t}`).toBe(c.bounce!.lift);
    }
    const settled = timelineAt(tl, at("table") + 1).cast;
    expect([settled.bounce!.on, settled.table!.on, settled.board!.on, settled.board!.lift]).toEqual([false, true, true, 0]);
    // (His swing until the default flash and wipe cover the screen, as the default intro's.)
    expect(at("done") - at("swing")).toBe(CHALLENGE_FEEL.swingMs - CHALLENGE_FEEL.flashMs - CHALLENGE_FEEL.wipeMs);
  });
});
