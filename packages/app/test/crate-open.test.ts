import { describe, expect, it } from "vitest";
import { BOSS_CRATES, BOSS_CRATE_RIDERS, CRATES, CRATE_OPEN, FISCHER, RIDER, TIERS, liveStrip, mulberry32 } from "@chessroyale/core";
import { RIDER_FILL, SETTLE_MS, STRIPS, TILE_STEP, clickTimes, cues, tickLevel, timeline } from "../src/crate-open/timeline.ts";
import { TEASE, TEASES, pathClicks, rollTease, rollTeaseWay, teasePath, teaseRider, teaseTiles, travel } from "../src/crate-open/tease.ts";
import { CRATE_SOUNDS, TIER_SOUNDS, crateSound, renderCues } from "../src/crate-open/sounds.ts";
import { holdOpening, onOpeningUp, openingUp } from "../src/crate-open/cover.ts";

/** The crate opening (Nov 24; docs/decisions/2026-11-24-crate-open-build.md): its timeline, its clicks and its sounds. */
describe("the crate opening", () => {
  const T = timeline();
  const clicks = clickTimes(T.spinMs, 360, STRIPS.crate.land);

  it("spins for CRATE_OPEN.spinMs, its beats in order, the box's only with a box", () => {
    expect(T.spinMs).toBe(CRATE_OPEN.spinMs);
    expect([T.stop, T.dropAt, T.landAt, T.burstAt, T.riseAt, T.cardAt]).toEqual([T.stop, T.dropAt, T.landAt, T.burstAt, T.riseAt, T.cardAt].sort((a, b) => a - b));
    const beam = timeline(undefined, false);
    expect(beam.burstAt).toBeLessThan(T.burstAt);
  });

  it("the pull-back first (Eric, Nov 27: a rubber band): CRATE_OPEN.pullMs before the spin, silent; the second strip has none; every beat after the spin as before", () => {
    expect([T.pullMs, T.spinAt, T.pullPx]).toEqual([CRATE_OPEN.pullMs, CRATE_OPEN.pullMs, CRATE_OPEN.pullPx]);
    expect(CRATE_OPEN.pullPx).toBeGreaterThan(0);
    expect(CRATE_OPEN.pullPx).toBeLessThanOrEqual(24);
    const none = timeline(undefined, true, false);
    expect(none.spinAt).toBe(0);
    for (const k of ["stop", "dropAt", "landAt", "burstAt", "riseAt", "cardAt", "bannerAt"] as const) expect(T[k] - T.spinAt).toBe(none[k]);
    expect(timeline(undefined, false).pullMs).toBe(0);
    const all = cues(T, clicks, "rare");
    expect(Math.min(...all.map((c) => c.at))).toBe(T.spinAt);
    // Starting back, the strip has further to go: each edge a little later, the last still in the spin.
    const pulled = clickTimes(T.spinMs, 360, STRIPS.crate.land, CRATE_OPEN.pullPx);
    expect(pulled).toHaveLength(clicks.length);
    pulled.forEach((ms, i) => expect(ms).toBeGreaterThan(clicks[i]!));
    expect(pulled.at(-1)!).toBeLessThanOrEqual(T.spinMs);
  });

  it("clicks at every tile edge, slower and slower, the last late in the spin (the near-edge creep), none after the overshoot", () => {
    expect(clicks.length).toBeGreaterThan(30);
    for (let i = 1; i < clicks.length; i++) expect(clicks[i]! - clicks[i - 1]!).toBeGreaterThan(0);
    const gaps = clicks.slice(1).map((c, i) => c - clicks[i]!);
    expect(gaps.at(-1)!).toBeGreaterThan(gaps[0]! * 5);
    expect(clicks.at(-1)! / T.spinMs).toBeGreaterThan(0.7);
    expect(clicks.at(-1)!).toBeLessThanOrEqual(T.spinMs);
  });

  it("cues every click and the lock (no swell: Eric, Nov 24), and (with an item) the box and the tier's sting; Transcendent's first strip none of those, its own sound as its banner comes up", () => {
    const all = cues(T, clicks, "rare");
    expect(all.filter((c) => c.sound.startsWith("tick"))).toHaveLength(clicks.length);
    expect(all.map((c) => c.sound)).toEqual(expect.arrayContaining(["whirr", "lock", "land", "shake-rare", "sting-rare"]));
    expect(all.find((c) => c.sound === "sting-rare")!.at).toBe(T.burstAt);
    const first = cues(T, clicks, null).map((c) => c.sound);
    expect(first.some((s) => /land|shake|sting|transcendent/.test(s))).toBe(false);
    const landed = cues(T, clicks, "transcendent");
    expect(landed.find((c) => c.sound === "transcendent")!.at).toBe(T.bannerAt);
    expect(landed.some((c) => /land|shake|sting/.test(c.sound))).toBe(false);
    expect(all.some((c) => c.sound === "swell")).toBe(false);
    const beam = cues(timeline(undefined, false), clicks, "mythic").map((c) => c.sound);
    expect(beam).toContain("sting-mythic");
    expect(beam.some((s) => /land|shake/.test(s))).toBe(false);
    expect([tickLevel(10), tickLevel(300)]).toEqual([0, 5]);
  });

  it("the shockwave's thuds (Dec 6): under the lock on Transcendent and on a rider tile, a rider's second as its shadow fills in, and none on any other landing", () => {
    const at = (list: { at: number; sound: string }[]) => list.filter((c) => c.sound === "impact").map((c) => c.at);
    expect(at(cues(T, clicks, "transcendent"))).toEqual([T.stop - 40]);
    expect(T.bannerAt - T.stop).toBe(700);
    const R = timeline(undefined, false, true, RIDER_FILL.holdMs);
    expect(at(cues(R, clicks, "mythic", true))).toEqual([R.stop - 40, R.stop + RIDER_FILL.afterMs + RIDER_FILL.shockMs]);
    // (The second thud while the fill runs, the fill done before the beam.)
    expect(RIDER_FILL.shockMs).toBeLessThan(RIDER_FILL.fillMs);
    expect(R.stop + RIDER_FILL.afterMs + RIDER_FILL.fillMs).toBeLessThan(R.burstAt);
    for (const tier of ["common", "epic", "mythic", null] as const) expect(at(cues(T, clicks, tier)), String(tier)).toEqual([]);
    expect(at(cues(timeline(undefined, false), clicks, "mythic"))).toEqual([]);
  });

  it("makes every piece, finite and under its ceiling; every ending quieter than the spin's ticks (Eric, Nov 24), the stings still climbing", () => {
    const rate = 48000;
    const peakOf = (x: Float32Array) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    const peak = (n: string) => peakOf(crateSound(n, rate));
    // The loudest 400 ms in LUFS (EBU R128's momentary loudness: ITU BS.1770's K-weighting at 48 kHz), as measured for the decision note.
    const kWeight = (x: Float32Array) => {
      const stage = (v: Float32Array, b: number[], a: number[]) => {
        const y = new Float32Array(v.length);
        let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
        for (let i = 0; i < v.length; i++) {
          const o = b[0]! * v[i]! + b[1]! * x1 + b[2]! * x2 - a[0]! * y1 - a[1]! * y2;
          [x2, x1, y2, y1] = [x1, v[i]!, y1, o];
          y[i] = o;
        }
        return y;
      };
      const shelf = stage(x, [1.53512485958697, -2.69169618940638, 1.19839281085285], [-1.69065929318241, 0.73248077421585]);
      return stage(shelf, [1, -2, 1], [-1.99004745483398, 0.99007225036621]);
    };
    const loud = (x: Float32Array) => {
      const k = kWeight(x);
      const w = Math.round(rate * 0.4);
      let best = 0;
      for (let i = 0; i < Math.max(1, k.length - w + 1); i += Math.round(rate * 0.1)) {
        let s = 0;
        for (let j = i; j < Math.min(k.length, i + w); j++) s += k[j]! * k[j]!;
        best = Math.max(best, s / w);
      }
      return -0.691 + 10 * Math.log10(best);
    };
    for (const n of [...CRATE_SOUNDS, ...TIER_SOUNDS]) {
      const x = crateSound(n, rate);
      expect(x.length, n).toBeGreaterThan(0);
      expect(x.every(Number.isFinite), n).toBe(true);
      expect(peak(n), n).toBeLessThan(0.6);
    }
    expect(TIER_SOUNDS).toHaveLength(TIERS.length * 2);
    const ticks = renderCues(rate, cues(T, clicks, null).filter((c) => c.sound.startsWith("tick")), T.stop);
    const endings = ["land", "impact", "transcendent", ...TIER_SOUNDS];
    for (const n of endings) {
      expect(peak(n), n).toBeLessThan(peakOf(ticks) * 0.8);
      expect(loud(crateSound(n, rate)), n).toBeLessThan(loud(ticks) - 2.5);
    }
    const sting = (t: string) => loud(crateSound(`sting-${t}`, rate));
    expect(sting("common")).toBeLessThan(sting("rare"));
    expect(sting("rare")).toBeLessThan(sting("legendary"));
    expect(sting("legendary")).toBeLessThan(sting("mythic"));
  });
});

/** What's under an opening (Dec 2; cover.ts): the town and the shop rooms are told as the first opening comes up and the last closes. */
describe("the opening's cover", () => {
  it("says up once for openings that overlap, down once when the last closes, and a release twice counts once", () => {
    const said: boolean[] = [];
    const off = onOpeningUp((on) => said.push(on));
    expect(openingUp()).toBe(false);
    const a = holdOpening();
    const b = holdOpening();
    expect([openingUp(), said]).toEqual([true, [true]]);
    a();
    a();
    expect([openingUp(), said]).toEqual([true, [true]]);
    b();
    expect([openingUp(), said]).toEqual([false, [true, false]]);
    off();
    holdOpening()();
    expect(said).toEqual([true, false]);
  });
});

/** A boss crate's tease (Eric, Dec 5; docs/decisions/2026-12-05-boss-crate-riders.md): when it happens, its path and its clicks. */
describe("the boss crates' tease", () => {
  const boss = BOSS_CRATES[0]!;
  const beta = CRATES.find((c) => c.id === "beta-001")!;

  it("only a crate with a rider tile, only on a box (never Transcendent or the rider); 10% of all its opens; the three ways evenly", () => {
    const at = (v: number) => () => v;
    expect(rollTease(beta, "common", at(0))).toBeNull();
    expect(rollTease(boss, FISCHER, at(0))).toBeNull();
    expect(rollTease(boss, RIDER, at(0))).toBeNull();
    expect(rollTease(boss, "epic", at(0))).not.toBeNull();
    // (Over seeded dice: about 10% of all opens tease, landings by the crate's odds; each way about a third of them.)
    const rng = mulberry32(12);
    const strip = liveStrip(boss);
    const total = strip.reduce((t, x) => t + x.weight, 0);
    const ways = { shoot: 0, back: 0, miss: 0 };
    const N = 20_000;
    let teased = 0;
    for (let i = 0; i < N; i++) {
      let r = rng() * total;
      const landed = strip.find((x) => (r -= x.weight) < 0)?.tier ?? "common";
      const t = rollTease(boss, landed, rng);
      if (t) (teased++, ways[t]++);
    }
    expect(Math.abs(teased / N - BOSS_CRATE_RIDERS.tease)).toBeLessThan(0.008);
    for (const k of TEASES) expect(Math.abs(ways[k] / teased - 1 / 3), k).toBeLessThan(0.04);
  });

  it("each way ends on the winner, a rider tile beside it; one click a tile edge, however the strip rocks or slides back", () => {
    const land = STRIPS.crate.land;
    const width = 360;
    for (const t of TEASES) {
      const path = teasePath(t, land);
      const end = path.at(CRATE_OPEN.spinMs + path.extraMs + 400, width);
      // (At rest, the line is on the winner: its tile holds the window's middle.)
      const line = (end + width / 2) / TILE_STEP;
      expect(Math.floor(line), t).toBe(land);
      expect(Math.abs(teaseRider(t, land) - land), t).toBe(1);
      const clicks = pathClicks(path, width, CRATE_OPEN.spinMs + path.extraMs);
      // No edge twice: as many clicks as tile edges the line passed at its furthest.
      let far = -Infinity;
      for (let ms = 0; ms <= CRATE_OPEN.spinMs + path.extraMs; ms++) far = Math.max(far, path.at(ms, width));
      const edges = Math.floor((far + width / 2) / TILE_STEP) - Math.floor((Math.max(0, path.at(0, width)) + width / 2) / TILE_STEP);
      expect(clicks.length, t).toBe(edges);
      expect(clicks).toEqual([...clicks].sort((a, b) => a - b));
    }
  });

  it("every tease and every rider landing rests with the whole line on its tile's visible part, at every width", () => {
    // (The review, Dec 5: the miss rested in the gap, its line on the rider's border. The 4 px line (.cox-line), center ± 2 px, lies in the
    // 96 px tile (0 to 96 px of its 102 px step), never in the gap after it.)
    const land = STRIPS.crate.land;
    for (const width of [300, 360, 390, 430, 768, 1000]) {
      for (const t of TEASES) {
        for (const lands of [false, true]) {
          const path = teasePath(t, land, undefined, undefined, lands);
          const x = path.at(CRATE_OPEN.spinMs + path.extraMs + 400, width) + width / 2 - land * TILE_STEP;
          expect(x - 2, `${t} ${lands} ${width}`).toBeGreaterThanOrEqual(0);
          expect(x + 2, `${t} ${lands} ${width}`).toBeLessThanOrEqual(96);
        }
      }
    }
  });

  it("every tease's path goes one way through its plain spin (`plainMs`), then stays on its two tiles (`span`), as the e2e opening check reads them (Dec 6)", () => {
    const land = STRIPS.crate.land;
    const width = 390;
    for (const t of TEASES) {
      for (const lands of [false, true]) {
        const path = teasePath(t, land, undefined, undefined, lands);
        for (let ms = 1; ms <= path.plainMs; ms += 4) expect(path.at(ms, width), `${t} ${lands} ${ms}`).toBeGreaterThanOrEqual(path.at(ms - 4, width) - 1e-9);
        const [lo, hi] = path.span.map((p) => travel(p, width));
        for (let ms = path.plainMs; ms <= path.plainMs + path.extraMs + SETTLE_MS + 200; ms += 4) {
          const x = path.at(ms, width);
          expect(x >= lo! && x <= hi!, `${t} ${lands} ${ms}: ${x} in ${lo} to ${hi}`).toBe(true);
        }
      }
    }
  });

  it("a rider landing plays as the tease until its last move, then rests on the rider; the box beside it; one click a tile edge", () => {
    const land = STRIPS.crate.land;
    const width = 360;
    const line = (x: number) => (x + width / 2) / TILE_STEP;
    for (const t of TEASES) {
      const tease = teasePath(t, land);
      const win = teasePath(t, land, undefined, undefined, true);
      expect(win.extraMs, t).toBe(tease.extraMs);
      const a = teaseTiles(t, land);
      const b = teaseTiles(t, land, true);
      expect(b.rider, t).toBe(land);
      expect(Math.abs(b.box - land), t).toBe(1);
      // (Eric, Dec 5: "most of the same animation... then it instead at the last second hits it": from the slow-down onto the rider through
      // its teeter, the line sits on the rider exactly as the tease's does.)
      for (let ms = CRATE_OPEN.spinMs + 1; ms <= CRATE_OPEN.spinMs + TEASE.teeterMs; ms += 5) {
        expect(line(win.at(ms, width)) - b.rider, `${t} ${ms}`).toBeCloseTo(line(tease.at(ms, width)) - a.rider, 9);
      }
      // (At rest, the line is on the rider.)
      expect(Math.floor(line(win.at(CRATE_OPEN.spinMs + win.extraMs + 400, width))), t).toBe(land);
      const clicks = pathClicks(win, width, CRATE_OPEN.spinMs + win.extraMs);
      let far = -Infinity;
      for (let ms = 0; ms <= CRATE_OPEN.spinMs + win.extraMs; ms++) far = Math.max(far, win.at(ms, width));
      expect(clicks.length, t).toBe(Math.floor(line(far)) - Math.floor(line(Math.max(0, win.at(0, width)))));
    }
    // (The way, by the teases' weights.)
    expect(rollTeaseWay(() => 0)).toBe("shoot");
    expect(rollTeaseWay(() => 0.99)).toBe("miss");
  });
});
