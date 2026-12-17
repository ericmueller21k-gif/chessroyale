/**
 * Puddles' intro (Dec 17, shops/intros/gardener.ts): his line with his hello; a seed tossed from his side onto the table's place, its
 * plop, a sprout, a bud that pops, and his table there from the pop (you both hop back); the table a beat; his attack; the default
 * flash and wipe, his splash. Pure: the timeline alone.
 */
import { describe, expect, it } from "vitest";
import { CHALLENGE_FEEL, coverMs, introOf } from "../src/town/shops/challenge.ts";
import { GARDENER_INTRO } from "../src/town/shops/intros/gardener.ts";
import { frameStart, standAt, timelineAt, timelineBeats, timelineCues } from "../src/town/shops/timeline.ts";
import { GARDEN_PLANT } from "../src/characters/effects/gardener.ts";
import { clipsOf } from "../src/town/shops/timeline.ts";
import { bossKit } from "../src/characters/kits.ts";

const F = CHALLENGE_FEEL;
const tl = GARDENER_INTRO.timeline;
const beats = timelineBeats(tl);
const beat = (s: string) => beats.find((b) => b.step === s)!;
const at = (t: number) => timelineAt(tl, t).cast;

describe("Puddles' intro (his own, Dec 17)", () => {
  it("is his own, in his room's across layout, with his hello, the seed's, the sprout's and the bud's sounds and his splash as the wipe", () => {
    const def = introOf("gardener")!;
    expect(def).toMatchObject({ custom: true, name: "Puddles", layout: "across" });
    expect(def.cues).toEqual({ hello: "gardenerHello", toss: "gardenerToss", plop: "gardenerPlip", sprout: "gardenerRustle", swell: "gardenerSwell", pop: "gardenerPop", wipe: "gardenerWhoosh" });
    // (Every cue the timeline plays has a sound.)
    for (const c of timelineCues(tl)) expect(def.cues[c.cue], c.cue).toBeDefined();
    // (The default's flash and wipe, and his attack swung before it: his kit has one.)
    expect(GARDENER_INTRO.storm).toBeUndefined();
    expect(GARDENER_INTRO.noAttack).toBeUndefined();
    expect(bossKit("Puddles")?.kingAttack).toBeDefined();
  });

  it("beat by beat: face, line, pause, the toss, the plop, the sprout, the bud, the table, the swing", () => {
    expect(beats.map((b) => b.step)).toEqual(["face", "line", "pause", "toss", "plop", "sprout", "bud", "table", "swing", "done"]);
    const cues = timelineCues(tl);
    const first = (c: string) => cues.find((x) => x.cue === c)?.at;
    expect(first("hello")).toBe(beat("line").at);
    expect(first("toss")).toBe(beat("toss").at);
    expect(first("plop")).toBe(beat("plop").at);
    expect(first("sprout")).toBe(beat("sprout").at);
    expect(first("swell")).toBe(beat("bud").at);
    const pop = beat("bud").at + frameStart(clipsOf(GARDEN_PLANT).bud!, "pop");
    expect(first("pop")).toBe(pop);
    // (The line long enough to read; the swing as the default's: a couple of seconds before the wipe has covered the screen.)
    expect(beat("line").end - beat("line").at).toBe(F.lineMs);
    expect(beat("done").at + coverMs(false) - beat("swing").at).toBe(F.swingMs);
    // (About the others' length: longer than the default's 5 s, well under the heavy intros' 12 s.)
    expect(beat("done").at).toBeGreaterThanOrEqual(6000);
    expect(beat("done").at).toBeLessThanOrEqual(8000);
  });

  it("the seed flies from his side to the table's place and lands there; the table, its board and stools are there from the bud's pop on, and you both hop back clear by the swing", () => {
    const m = { table: { c: 10, r: 11 }, bossStool: { c: 9, r: 11 }, youStool: { c: 11, r: 11 } };
    const mine = { mark: m.table, clear: m.table };
    const toss = beat("toss");
    const start = at(toss.at + 1).seed!;
    expect(start.on).toBe(true);
    expect(standAt(start, m, mine).c).toBeLessThan(m.table.c);
    expect(start.lift).toBeGreaterThan(0.9);
    // (It arcs: up from his hand first, then down onto the table, its height its lift and its hop.)
    const h = (t: number) => at(t).seed!.lift + at(t).seed!.hop;
    expect(h(toss.at + F.gardener.tossMs * 0.3)).toBeGreaterThan(h(toss.at + 1) + 0.3);
    expect(h(toss.end - 1)).toBeLessThan(0.05);
    const end = at(toss.end - 1).seed!;
    expect(standAt(end, m, mine).c).toBeCloseTo(m.table.c, 1);
    expect(end.lift).toBeLessThan(0.05);
    expect(at(beat("plop").at + 1).seed!.on).toBe(false);
    const pop = beat("bud").at + frameStart(clipsOf(GARDEN_PLANT).bud!, "pop");
    for (const k of ["table", "board", "stools"]) {
      expect(at(pop - 1)[k]?.on ?? false, k).toBe(false);
      expect(at(pop)[k]!.on, k).toBe(true);
    }
    expect(at(pop - 1).you?.u ?? 0).toBe(0);
    expect(at(beat("swing").at).you).toMatchObject({ to: "clear", u: 1, hop: 0 });
    expect(at(beat("swing").at).boss).toMatchObject({ to: "clear", u: 1, hop: 0 });
    // (The bud's last frame is empty: nothing of the plant stands on the table.)
    expect(GARDENER_INTRO.view!(at(beat("table").at))).toMatchObject({ plant: null, seed: false, table: true });
  });

  it("the seed and the plant are drawn at his town figure's pixels, so they keep their size against him; the plant over the table", () => {
    expect(Object.keys(GARDENER_INTRO.props)).toEqual(["seed", "plop", "table", "board", "plant"]);
    for (const k of ["seed", "plop", "plant"]) expect(GARDENER_INTRO.props[k]!.scale, k).toBe("boss");
  });
});
