import { describe, expect, it } from "vitest";
import { TICK_MS, type Battle, type PieceId, type RushEvent, type Unit } from "@chessroyale/chess/rush";
import { RUSH } from "@chessroyale/core";
import { COIL_STEPS, GAITS, Meetings, coilOf, Sharpness, reachesOf, recoil, squash, stanceOf } from "../src/rush/feel.ts";
import { PIECES, TRAY, cardDef, newBattle, step, units } from "../src/rush/rules.ts";
import { ARRIVES, Runner } from "../src/rush/runner.ts";

/** How Rush feels (rush/feel.ts): a tap is answered at once, two pieces meet when they touch, and a card shows where it lands. */

const put = (b: Battle, side: 0 | 1, kind: PieceId, y: number): Unit => {
  const u: Unit = { id: b.nextId++, side, kind, x: 3500, y, dir: side ? -1 : 1, dx: 0, hp: 200, maxHp: 200, wind: 400, maxWind: 400, on: [] };
  b.units.push(u);
  return u;
};

describe("a turned piece", () => {
  it("winds itself up over the last second before it turns forward: seen more and more, and heard once", () => {
    const heard: number[] = [];
    const run = new Runner(1, [[], []], "easy", (_e, _met, coils) => heard.push(...coils.map((u) => u.id)));
    const q = Object.assign(put(run.battle, 0, "queen", 4000), { dir: -1, back: RUSH.queen.back });
    const seen: number[] = [];
    while (q.dir === -1 && seen.length < 200) (run.stepOnce(), seen.push(coilOf(q)));
    expect(q.dir).toBe(1);
    expect(seen.filter((c) => c > 0)).toHaveLength(COIL_STEPS - 1);
    expect(seen.slice(0, -1)).toEqual([...seen.slice(0, -1)].sort((a, b) => a - b));
    expect(Math.max(...seen)).toBeGreaterThan(0.9);
    expect(coilOf(q)).toBe(0);
    expect(heard).toEqual([q.id]);
  });
});

describe("a tap on a piece", () => {
  const start = (bar: number) => {
    const heard: RushEvent[] = [];
    const run = new Runner(1, [[], []], "easy", (e) => heard.push(...e));
    run.battle.sides[0].bar = bar;
    run.barWas[0] = bar;
    return { run, heard, tap: (piece: PieceId, at = 0) => run.ask({ side: 0, do: "send", piece }, at) };
  };
  const cost = (p: PieceId) => RUSH.pieces[p].cost;

  it("is on its file's arrow and paid for at once, before the rules' next step, and on the board after it", () => {
    const { run, tap } = start(5000);
    run.say({ side: 0, do: "aim", file: 6 });
    expect(tap("pawn", 77)).toBeNull();
    expect(run.tapped).toEqual([{ piece: "pawn", file: 6, at: 77 }]);
    expect(run.bar).toBe(5000 - cost("pawn"));
    expect(run.battle.units).toHaveLength(0);
    run.stepOnce();
    expect(run.tapped).toEqual([]);
    expect(run.battle.units.map((u) => [u.kind, u.side, u.x])).toEqual([["pawn", 0, 6500]]);
    // (The bar as it's shown goes on from there, with no jump.)
    expect(run.bar).toBe(5000 - cost("pawn"));
  });
  it("five pawns in a second are five pawns, on one file or on five", () => {
    for (const spread of [false, true]) {
      const { run, heard, tap } = start(10_000);
      for (let i = 0; i < 5; i++) {
        if (spread) run.say({ side: 0, do: "aim", file: i });
        expect(tap("pawn"), `pawn ${i + 1}`).toBeNull();
        for (let n = 0; n < 4; n++) run.stepOnce();
      }
      for (let n = 0; n < 60; n++) run.stepOnce();
      expect(heard.filter((e) => e.e === "sent" && e.side === 0)).toHaveLength(5);
    }
  });
  it("two in one step both count, and the second can't spend what the first took", () => {
    const { run, tap } = start(cost("knight") + cost("pawn") + 100);
    expect([tap("knight"), tap("pawn"), tap("pawn")]).toEqual([null, null, "bar"]);
    run.stepOnce();
    expect(run.battle.units.length + run.battle.sides[0].waiting.length).toBe(2);
  });
  it("two on a champion's card play one: the card that comes into its place can't be played for 0.6 seconds, by a tap or by its key", () => {
    const run = new Runner(1, [[], []], "easy", () => {}, false, [["dash"], []]);
    const me = run.battle.sides[0];
    Object.assign(me.champs, { cards: ["dash", "hopper", "dash", "hopper", "dash"], deck: ["bramble"] });
    const full = () => ((me.bar = RUSH.bar.max), (me.champs.bar = RUSH.champs.bar.max));
    const tap = (slot: number) => run.ask({ side: 0, do: "champ", slot, champ: me.champs.cards[slot]! });
    full();
    expect([tap(2), tap(2)]).toEqual([null, "new"]);
    run.stepOnce();
    expect(me.champs.cards[2]).toBe("bramble");
    expect(ARRIVES * TICK_MS).toBe(600);
    for (let i = 0; i < ARRIVES; i++) {
      full();
      expect(tap(2), `${i * TICK_MS} ms`).toBe("new");
      // (Its neighbors answer as ever.)
      expect(tap(0)).toBe("same");
      run.stepOnce();
    }
    full();
    expect(tap(2)).toBeNull();
    run.stepOnce();
    expect(run.battle.champs.filter((c) => c.side === 0).map((c) => c.champ)).toEqual(["dash", "bramble"]);
  });
  it("after the last point, it's refused and takes nothing", () => {
    const { run, heard, tap } = start(5000);
    run.battle.sides[0].points = RUSH.target - 1;
    Object.assign(put(run.battle, 0, "pawn", 7_990), { wind: 400 });
    for (let n = 0; n < 40 && !run.battle.over; n++) run.stepOnce();
    expect(run.battle.over?.winner).toBe(0);
    run.advance(200);
    const bar = run.bar;
    expect(tap("pawn")).toBe("over");
    expect(run.ask({ side: 0, do: "champ", slot: 0, champ: "dash" })).toBe("over");
    run.advance(200);
    expect([run.tapped, run.bar, heard.some((e) => e.e === "sent" && e.side === 0)]).toEqual([[], bar, false]);
  });
  it("too early, it's refused at once and takes nothing", () => {
    const { run, heard, tap } = start(2000);
    expect(tap("queen")).toBe("bar");
    expect([run.tapped, run.bar]).toEqual([[], 2000]);
    run.stepOnce();
    expect(heard.filter((e) => e.e === "refused")).toEqual([]);
  });
});

it("the tray goes from the least to the most a piece costs, and holds all of them", () => {
  const costs = TRAY.map((p) => RUSH.pieces[p].cost);
  expect(costs).toEqual([...costs].sort((a, b) => a - b));
  expect([...TRAY].sort()).toEqual([...PIECES].sort());
  expect([units(1000), units(2500), units(10_000)]).toEqual(["1", "2.5", "10"]);
});

describe("two pieces meeting", () => {
  it("is told in the step they touch, once, however long they push", () => {
    const b = newBattle(1, [[], []]);
    const [rook, pawn] = [put(b, 0, "rook", 2000), put(b, 1, "pawn", 4000)];
    const meetings = new Meetings();
    const told: number[] = [];
    let touched = 0;
    for (let i = 0; i < 80; i++) {
      step(b, []);
      if (!touched && rook.against === pawn.id) touched = b.tick;
      for (const m of meetings.after(b)) told.push(b.tick), expect([m.a, m.b, m.weight > 0.9]).toEqual([rook.id, pawn.id, true]);
    }
    expect(touched).toBeGreaterThan(0);
    expect(told).toEqual([touched]);
  });
});

describe("how a piece moves", () => {
  it("each has a gait of its own, and none leaves its place by it", () => {
    expect(new Set(Object.values(GAITS).map((g) => JSON.stringify(g))).size).toBe(Object.keys(GAITS).length);
    for (const kind of Object.keys(GAITS) as (keyof typeof GAITS)[])
      for (let went = 0; went < 2; went += 0.01) {
        const s = stanceOf(kind, went);
        expect(s.up).toBeGreaterThanOrEqual(0);
        expect(Math.abs(s.side) + s.up).toBeLessThan(0.2);
        expect(s.tall).toBeGreaterThan(0.8);
        expect(s.tall).toBeLessThan(1.1);
      }
  });
  it("a blow squashes it at once, more for a harder one, and it's as it was soon after", () => {
    expect(squash(0, 1)).toBeLessThan(squash(0, 0.4));
    expect(squash(0, 0.4)).toBeLessThan(1);
    expect([squash(321, 1), recoil(241, 1), recoil(0, 1)]).toEqual([1, 0, 0]);
  });
});

it("a card lights the files it reaches, and what it drops there", () => {
  expect(reachesOf(cardDef("funhouse"), 5)).toMatchObject({ from: 5, to: 5 });
  expect(reachesOf(cardDef("hero-grex"), 0)).toEqual({ from: 0, to: 1, drops: "hero:grex", wall: undefined });
  expect(reachesOf(cardDef("toy-wall"), 3)).toMatchObject({ from: 0, to: 7, wall: 2 });
});

describe("how sharp it's drawn", () => {
  /** A second of frames each `ms` long, on a screen three times as sharp as the page. */
  const second = (s: Sharpness, ms: number) => Array.from({ length: 60 }, () => s.frame(ms, Math.min(3, s.most))).filter(Boolean).length;

  it("stays as sharp as the screen while frames are quick, one slow frame or not", () => {
    const s = new Sharpness();
    for (let i = 0; i < 300; i++) s.frame(i % 5 ? 16.7 : 90, 3);
    expect(s.most).toBe(3);
  });
  it("goes down a step at a time while frames stay slow, and stays there once they're quicker", () => {
    const s = new Sharpness();
    expect([second(s, 40), s.most]).toEqual([1, 2]);
    expect([second(s, 28), s.most]).toEqual([1, 1.5]);
    expect([second(s, 17), second(s, 60), s.most]).toEqual([0, 0, 1.5]);
  });
  it("is sharp again for good where less made no difference (a phone that holds the page to 30 a second)", () => {
    const s = new Sharpness();
    for (let i = 0; i < 5; i++) second(s, 33.3);
    expect(s.most).toBe(3);
  });
  it("leaves a computer's own screen alone", () => {
    const s = new Sharpness();
    for (let i = 0; i < 180; i++) expect(s.frame(50, 1)).toBe(false);
  });
});
