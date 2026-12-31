import { RUSH } from "@chessroyale/core";
import { describe, expect, it, onTestFinished } from "vitest";
import { baseDef, botCommands, deckFor, newBattle, newBotMemory, PIECES, registerCards, step, unitDef, type Battle, type BotSkill, type CardDef, type CardEffect, type Command, type PieceId, type RushEvent } from "../src/rush/index.ts";
import { turnHome } from "../src/rush/acts.ts";
import { HEROES, heroOf } from "../src/rush/heroes.ts";
import { duel, play, spammer, type Outcome, type Sent } from "./rush-duel.ts";

/** Rush's rules: what each piece beats and loses to (the table in docs/areas/rush.md), scoring, cards' parts and the computer. */

// (Put away in the game, still whole here.)
(RUSH.cards as { on: boolean }).on = true;

const card = (id: string, effects: CardEffect[], more: Partial<CardDef> = {}): CardDef =>
  ({ id, family: id, name: id, type: "action", rarity: "common", tier: 1, cost: 0, text: "", aim: "file", effects, ...more });
const at = (o: Outcome, kind: string) => o.b.units.find((u) => u.kind === kind);
const count = (o: Outcome, e: RushEvent["e"]): number => o.events.filter((x) => x.e === e).length;
const line = (piece: PieceId, n: number, file = 3): Sent[] => Array.from({ length: n }, (_, i) => ({ piece, file, at: 1 + i * 16 }));
/** The first gets more points than the second over a few seeds, for the same bar. */
const better = (a: PieceId, c: PieceId): void => {
  let [x, y] = [0, 0];
  for (let seed = 1; seed <= 12; seed++) {
    const [p, q] = duel(a, c, seed);
    x += p;
    y += q;
  }
  expect(x, `${a} ${x}, ${c} ${y}`).toBeGreaterThan(y);
};

describe("a piece alone", () => {
  it("gets across an empty file for its points, with wind to spare", () => {
    for (const piece of PIECES) {
      expect(play([{ piece }], []).points[0], piece).toBeGreaterThanOrEqual(baseDef(piece).points);
      // (A jester wanders, but only sideways: it's as long on its way.)
      const { wind } = baseDef(piece);
      expect(play([{ piece, wind: Math.round(wind * 0.88) }], []).points[0], `${piece} with less`).toBeGreaterThanOrEqual(baseDef(piece).points);
    }
  });
  it("stops when its wind is out and stays there, however long; a hand winds it up again", () => {
    const o = play([{ piece: "pawn", wind: 58 }], [], { steps: 100 });
    expect(at(o, "pawn")).toMatchObject({ wind: 0 });
    // (Eric, Dec 31: a stopped piece never disappears by itself. A minute and a half on, it hasn't moved.)
    expect(at(play([{ piece: "pawn", wind: 58 }], [], { steps: 1800 }), "pawn")).toMatchObject({ wind: 0, x: at(o, "pawn")!.x, y: at(o, "pawn")!.y });
    // (Even then a hand gets it going.)
    expect(play([{ piece: "pawn", wind: 58 }, { piece: "hand", at: 1300 }], [], { steps: 1800 }).crossed.join()).toContain("pawn");
    expect(play([{ piece: "pawn", wind: 87 }, { piece: "hand", at: 60 }], []).crossed[0]).toContain("pawn");
  });
});

describe("what beats what", () => {
  it("life follows what the eye expects: a passed pawn falls soonest and a queen last", () => {
    const life = (piece: PieceId): number => baseDef(piece).hp;
    const order: PieceId[][] = [["passer"], ["hand"], ["pawn"], ["jester", "clock", "bishop", "knight", "fork"], ["broker"], ["king"], ["rook"], ["queen"]];
    for (let i = 1; i < order.length; i++) for (const less of order[i - 1]!) for (const more of order[i]!) expect(life(less), `${less} < ${more}`).toBeLessThan(life(more));
    expect(life("queen")).toBeGreaterThanOrEqual(3 * life("pawn"));
    expect(life("rook")).toBeGreaterThanOrEqual(2.5 * life("pawn"));
    expect(life("king")).toBeGreaterThanOrEqual(1.5 * life("pawn"));
    expect(life("passer")).toBeLessThanOrEqual(0.65 * life("pawn"));
  });
  it("pawns hold hands, and three of them stop a knight", () => {
    better("pawn", "hand");
    expect(play(line("pawn", 3), [{ piece: "knight" }]).crossed[1]).toEqual([]);
    expect(play(line("pawn", 2), [{ piece: "knight" }]).crossed[1]).toEqual(["knight"]);
  });
  it("a passed pawn is across an empty file in five seconds, and falls to anything it meets", () => {
    expect(play([{ piece: "passer" }], [], { steps: 100 }).points[0]).toBe(1);
    better("pawn", "passer");
    better("fork", "passer");
  });
  it("a knight and a bishop get past a rook, and the rook past them", () => {
    for (const piece of ["knight", "bishop"] as const) expect(play([{ piece }], [{ piece: "rook" }]).points, piece).toEqual([3, 5]);
  });
  it("a bishop gets past a king, who can't get across then", () => {
    const o = play([{ piece: "bishop" }], [{ piece: "king" }]);
    expect(o.points[0]).toBe(3);
  });
  it("a rook shoves a pawn back, falls to a queen and can't be turned", () => {
    expect(play([{ piece: "rook" }], [{ piece: "pawn" }]).points[1]).toBe(0);
    expect(play([{ piece: "rook" }], [{ piece: "queen" }]).points).toEqual([0, 9]);
    for (const piece of ["jester", "king"] as const) {
      const o = play([{ piece: "rook" }], [{ piece }], { steps: 160 });
      expect(o.events.some((e) => e.e === "turned" && e.unit === 1), piece).toBe(false);
    }
  });
  it("a queen breaks whatever comes at her alone, a rook too, but three clocks or five pawns stop her", () => {
    for (const piece of ["pawn", "fork", "hand", "broker", "king", "passer"] as const) expect(play([{ piece: "queen" }], [{ piece }]).points, piece).toEqual([9, 0]);
    expect(play([{ piece: "queen" }], line("clock", 3)).points[0]).toBe(0);
    expect(play([{ piece: "queen" }], line("pawn", 5)).points[0]).toBe(0);
    expect(play([{ piece: "queen" }], [{ piece: "rook" }]).points).toEqual([9, 0]);
  });
  it("a queen is never stopped by pawns or jesters for less than half of what she costs", () => {
    for (const piece of ["pawn", "jester"] as const) {
      const most = Math.ceil(baseDef("queen").cost / 2 / baseDef(piece).cost) - 1;
      for (let n = 1; n <= most; n++) for (let seed = 1; seed <= 6; seed++) expect(play([{ piece: "queen" }], line(piece, n), { seed }).points[0], `${n} ${piece}, seed ${seed}`).toBe(9);
    }
  });
  it("a queen a jester turns comes back by herself, and nothing turns her a second time", () => {
    for (const side of [0, 1] as const) {
      const [queen, jesters]: [Sent[], Sent[]] = [[{ piece: "queen" }], line("jester", 2)];
      const { b } = side ? play(jesters, queen, { steps: 20 }) : play(queen, jesters, { steps: 20 });
      const her = b.units.find((u) => u.kind === "queen")!;
      const on = her.dir;
      her.y = 4000;
      // Two jesters right in front of her, and one of them is always touching her.
      b.units.filter((u) => u.kind === "jester").forEach((u, i) => Object.assign(u, { x: her.x, y: her.y + on * (900 + i * 800), dx: 0, next: 999 }));
      const back: boolean[] = [];
      for (let i = 0; i < 120; i++) {
        step(b, []);
        back.push(her.dir !== on);
      }
      // (The step she was turned in counts as the first.)
      expect(back.filter(Boolean).length, `side ${side}`).toBe(RUSH.queen.back - 1);
      expect(back.lastIndexOf(true) - back.indexOf(true), `side ${side}`).toBe(RUSH.queen.back - 2);
      expect(b.units.some((u) => u.kind === "jester"), `side ${side}`).toBe(false);
    }
  });
  it("any other piece that's turned walks back more slowly, comes back by itself, and nothing turns it a second time", () => {
    for (const piece of ["pawn", "knight", "bishop", "broker"] as const) {
      const { b } = play([{ piece }], [], { steps: 20 });
      const u = b.units[0]!;
      Object.assign(u, { y: 6000, wind: 999 });
      const on = u.dir;
      expect(turnHome([], u), piece).toBe(true);
      const from = u.y;
      let back = 0;
      while (u.dir !== on && back < 500) {
        step(b, []);
        back++;
      }
      expect(back, piece).toBe(RUSH.turnedFor);
      // (It faces ahead again at the end of the last of them.)
      expect((Math.abs(u.y - from) / back / baseDef(piece).speed) * 100, piece).toBeCloseTo(RUSH.turnedSpeed, -1);
      expect(turnHome([], u), piece).toBe(false);
      expect(u.dir, piece).toBe(on);
    }
  });
  it("a clock that's stomped or touched by a jester goes off where it stands", () => {
    for (const piece of ["king", "jester"] as const) {
      const o = play([{ piece: "clock" }], [{ piece, file: 3 }], { steps: 160 });
      expect(o.events.some((e) => e.e === "burst" && e.unit === 1), piece).toBe(true);
      expect(o.events.some((e) => e.e === "turned" && e.unit === 1), piece).toBe(false);
      expect(o.points, piece).toEqual([0, 0]);
    }
  });
  it("a king turns knights and pawns", () => {
    better("king", "knight");
    expect(count(play([{ piece: "king" }], line("pawn", 3)), "turned")).toBeGreaterThan(0);
    better("king", "hand");
  });
  it("a jester turns a knight, and loses to a fork", () => {
    better("jester", "knight");
    better("fork", "jester");
  });
  it("a clock's burst clears a line of pawns and spares its own side", () => {
    const o = play([{ piece: "clock" }, { piece: "pawn", file: 2, at: 2 }], line("pawn", 3), { steps: 200 });
    expect(o.events.filter((e) => e.e === "gone" && e.kind === "pawn" && e.side === 1).length).toBeGreaterThanOrEqual(2);
    expect(o.events.some((e) => e.e === "gone" && e.kind === "pawn" && e.side === 0)).toBe(false);
  });
  it("a fork beats a line of pawns, and a rook beats the fork", () => {
    better("fork", "pawn");
    expect(play([{ piece: "rook" }], [{ piece: "fork" }]).points).toEqual([5, 0]);
  });
  it("a broker leaves tiny pawns, and a fork clears them", () => {
    expect(play([{ piece: "broker" }], []).crossed[0]).toContain("tiny");
    better("fork", "broker");
  });
});

describe("the battle", () => {
  it("stands touching pieces of a side about three quarters of a square apart", () => {
    const o = play([{ piece: "pawn", at: 1 }, { piece: "pawn", at: 20 }], [{ piece: "pawn" }], { steps: 110 });
    const [front, behind] = o.b.units.filter((u) => u.side === 0).sort((p, q) => q.y - p.y);
    expect(front!.y - behind!.y).toBeGreaterThanOrEqual(750);
    expect(front!.y - behind!.y).toBeLessThanOrEqual(800);
  });
  it("gives the points of a piece pushed or turned home to the other side", () => {
    registerCards([card("t-turn", [{ do: "turn", who: "theirs", where: "board" }])]);
    const b = newBattle(1, [["t-turn"], []]);
    step(b, [{ side: 1, do: "send", piece: "pawn" }]);
    for (let i = 0; i < 20; i++) step(b, []);
    step(b, [{ side: 0, do: "card", card: "t-turn" }]);
    for (let i = 0; i < 120; i++) step(b, []);
    expect(b.sides.map((s) => s.points)).toEqual([1, 0]);
  });
  it("is the same for both sides", () => {
    for (const a of PIECES) for (const c of PIECES) {
      if ([a, c].some((p) => ["passer", "jester", "bishop"].includes(p))) continue;
      expect(duel(a, c), `${a} ${c}`).toEqual([...duel(c, a)].reverse());
    }
  });
  it("is the same for both sides at every step, whichever side's piece is asked first", () => {
    const sent = (a: PieceId, c: PieceId): Battle => {
      const b = newBattle(1, [[], []]);
      for (const side of [0, 1] as const) b.sides[side].bar = RUSH.bar.max;
      step(b, [{ side: 0, do: "send", piece: a }, { side: 1, do: "send", piece: c }]);
      return b;
    };
    const seen = (b: Battle, over: boolean): string[] =>
      b.units.map((u) => `${over ? 1 - u.side : u.side} ${u.kind} at ${over ? 8000 - u.y : u.y}, wind ${u.wind}, strength ${u.hp}`).sort();
    // (These three choose their way by chance.)
    const sure = PIECES.filter((p) => !["passer", "jester", "bishop"].includes(p));
    for (const a of sure) for (const c of sure) {
      const [one, two] = [sent(a, c), sent(c, a)];
      for (let t = 0; t < 400; t++) {
        step(one, []);
        step(two, []);
        expect(seen(two, true), `${a} against ${c}, step ${t}`).toEqual(seen(one, false));
      }
    }
  });
  it("is the same for both sides with heroes and their tricks, whoever's comes first", () => {
    const own = Object.keys(HEROES).filter((id) => HEROES[id]!.trick);
    registerCards(own.map((id) => card(`m-${id}`, [{ do: "hero", hero: id }])));
    const start = (a: string, c: string): Battle => {
      const b = newBattle(1, [[], []]);
      for (const side of [0, 1] as const) Object.assign(b.sides[side], { bar: RUSH.bar.max, hand: [`m-${side ? c : a}`] });
      step(b, [{ side: 0, do: "card", card: `m-${a}` }, { side: 1, do: "card", card: `m-${c}` }]);
      // A line of pawns behind each, for the tricks to help and to harm.
      for (let i = 0; i < 60; i++) {
        step(b, i % 30 === 20 ? ([0, 1] as const).map((side): Command => ({ side, do: "send", piece: "pawn" })) : []);
      }
      return b;
    };
    const seen = (b: Battle, over: boolean): string => {
      const side = (s: 0 | 1): 0 | 1 => (over ? ((1 - s) as 0 | 1) : s);
      return JSON.stringify([
        b.units.map((u) => `${side(u.side)} ${u.kind} at ${over ? 8000 - u.y : u.y}, wind ${u.wind}, strength ${u.hp}, ${u.on.map((o) => `${o.effect} ${o.left}`).sort()}`).sort(),
        [0, 1].map((s) => [b.sides[side(s as 0 | 1)].points, b.sides[side(s as 0 | 1)].bar]),
        b.walls.map((w) => `${side(w.side)} ${over ? 8000 - w.y : w.y} ${w.left} ${w.hp}`).sort(),
      ]);
    };
    // (The Bunny's passed pawns choose their way by chance.)
    const sure = own.filter((id) => id !== "bunny");
    for (const a of sure)
      for (const c of new Set([a, "turtle", "ninja", "reina", "timber", "goose"])) {
        const [one, two] = [start(a, c), start(c, a)];
        for (let t = 0; t < 220; t++) {
          step(one, []);
          step(two, []);
          if (seen(two, true) !== seen(one, false)) expect(seen(two, true), `${a} against ${c}, step ${t}`).toBe(seen(one, false));
        }
      }
  });
  it("sends a piece at a tap for its cost, on the arrow's file and with all its wind, and takes nothing for one the bar can't pay", () => {
    const b = newBattle(1, [[], []]);
    const fills = Math.round((RUSH.bar.perStep * RUSH.bar.byLevel[0]) / 100);
    b.sides[0].bar = baseDef("queen").cost - 2 * fills;
    expect(step(b, [{ side: 0, do: "send", piece: "queen" }])).toEqual([{ e: "refused", side: 0, why: "bar" }]);
    expect(b.sides[0].bar).toBe(baseDef("queen").cost - fills);
    step(b, [{ side: 0, do: "aim", file: 5 }, { side: 0, do: "send", piece: "queen" }]);
    expect(b.sides[0].bar).toBe(0);
    const { wind } = baseDef("queen");
    expect(b.units).toEqual([expect.objectContaining({ side: 0, kind: "queen", x: 5500, wind: wind - 1, maxWind: wind })]);
  });
  it("keeps pieces in the strip until their home square is clear, a few at most, and they go by themselves in the order they were sent", () => {
    const b = newBattle(1, [[], []]);
    b.sides[0].bar = RUSH.bar.max;
    const taps = RUSH.waits + 2;
    const events = step(b, Array.from({ length: taps }, (_, i): Command => ({ side: 0, do: "send", piece: i === 1 ? "passer" : "pawn" })));
    // One is out, five wait, and the last is refused with nothing taken for it.
    const queue = ["passer", ...Array<PieceId>(RUSH.waits - 1).fill("pawn")];
    expect(b.units).toHaveLength(1);
    expect(b.sides[0].waiting).toEqual(queue.map((piece) => ({ piece, file: 3 })));
    expect(events.at(-1)).toEqual({ e: "refused", side: 0, why: "full" });
    expect(b.sides[0].bar).toBe(RUSH.bar.max - RUSH.waits * baseDef("pawn").cost - baseDef("passer").cost);
    // Another file is still free to go up at once, and a hand walks through its friends, so it never waits.
    step(b, [{ side: 0, do: "send", piece: "hand" }, { side: 0, do: "aim", file: 6 }, { side: 0, do: "send", piece: "pawn" }]);
    expect(b.units.map((u) => [u.kind, u.x])).toEqual([["pawn", 3500], ["hand", 3500], ["pawn", 6500]]);
    for (let i = 0; i < 100; i++) step(b, []);
    expect(b.sides[0].waiting).toEqual([]);
    expect(b.units.filter((u) => u.id > 3).map((u) => u.kind)).toEqual(queue);
    expect(b.units.at(-1)).toMatchObject({ maxWind: baseDef("pawn").wind });
  });
  it("never stands one friend on another's spot, however fast they're sent, by hand or by card", () => {
    registerCards([card("three", [{ do: "send", kind: "tiny", count: 3, where: "file" }]), card("big", [{ do: "hero", hero: "sumo" }])]);
    for (const side of [0, 1] as const) {
      const b = newBattle(1, [[], []]);
      for (let i = 0; i < 120; i++) {
        b.sides[side].bar = RUSH.bar.max;
        if (i === 30) b.sides[side].hand = ["three", "big"];
        // A new pawn whenever the last has gone.
        const go: Command[] = i === 31 ? [{ side, do: "card", card: "three" }] : i === 32 ? [{ side, do: "card", card: "big" }]
          : !b.sides[side].waiting.length ? [{ side, do: "send", piece: "pawn" }] : [];
        step(b, go);
        for (const u of b.units) for (const o of b.units)
          if (u.id < o.id) expect(Math.abs(u.y - o.y), `step ${i}: ${u.kind} and ${o.kind}`).toBeGreaterThan((unitDef(b, side, u.kind).radius + unitDef(b, side, o.kind).radius) * 0.6);
      }
      expect(b.units.length).toBeGreaterThan(5);
    }
  });
  it("never has more than its most pieces, one that waits going when there's room", () => {
    const b = newBattle(1, [[], []]);
    b.sides[0].aim = 0;
    const { units } = play([{ piece: "pawn", file: 0 }], [], { steps: 1 }).b;
    b.units = Array.from({ length: RUSH.maxUnits - 1 }, (_, i) => ({ ...structuredClone(units[0]!), id: 100 + i, x: 500 + (i % 6) * 1000, y: 500 + Math.floor(i / 6) * 800 }));
    step(b, [{ side: 0, do: "send", piece: "pawn" }]);
    expect(b.sides[0].waiting).toHaveLength(1);
    // The one that waits has the last place.
    expect(step(b, [{ side: 0, do: "aim", file: 7 }, { side: 0, do: "send", piece: "pawn" }])).toContainEqual({ e: "refused", side: 0, why: "full" });
    for (let i = 0; i < 20; i++) step(b, []);
    expect(b.units).toHaveLength(RUSH.maxUnits);
    expect(b.sides[0].waiting).toEqual([]);
  });
  it("fills the bar faster for pieces past the middle, for both sides alike and up to a most, when that's switched on", () => {
    const bar = RUSH.bar as { forward: number };
    const was = bar.forward;
    const gain = (side: 0 | 1, own: number, more: { kind?: "hero:sumo"; dir?: 1 | -1; back?: true } = {}): number => {
      const b = newBattle(1, [[], []]);
      const way = side === 0 ? 1 : -1;
      for (let i = 0; i < own; i++)
        b.units.push({ id: 100 + i, side, kind: more.kind ?? "pawn", x: 500 + 1000 * i, y: 4000 + (more.back ? -1500 : 1500) * way, dir: more.dir ?? (way as 1 | -1), dx: 0, hp: 60, maxHp: 60, wind: 99, maxWind: 99, on: [], next: 50 });
      b.sides[side].bar = 0;
      step(b, []);
      return b.sides[side].bar;
    };
    try {
      bar.forward = 0;
      const plain = gain(0, 0);
      expect(gain(0, 3)).toBe(plain);
      bar.forward = 20;
      for (const side of [0, 1] as const) {
        expect(gain(side, 0)).toBe(plain);
        expect(gain(side, 3)).toBe(Math.round((RUSH.bar.perStep * (RUSH.bar.byLevel[0] + 60)) / 100));
        expect(gain(side, 7)).toBe(gain(side, RUSH.bar.forwardMost));
        expect(gain(side, 3, { kind: "hero:sumo" })).toBe(plain);
        expect(gain(side, 3, { back: true })).toBe(plain);
        expect(gain(side, 3, { dir: side === 0 ? -1 : 1 })).toBe(plain);
      }
    } finally {
      bar.forward = was;
    }
  });
  it("ends at the target, and at the whistle for the side ahead; tied, the next to cross wins", () => {
    const b = newBattle(1, [[], []]);
    b.tick = RUSH.endStep - 1;
    step(b, []);
    expect(b.over).toBeNull();
    b.sides[1].points = 1;
    expect(step(b, [])).toContainEqual({ e: "over", winner: 1 });
    expect(b.over).toEqual({ winner: 1, why: "time" });
  });
  it("plays the same battle from the same seed", () => {
    const run = (): Battle => fight(7, "normal", "hard");
    expect(run()).toEqual(run());
  });
});

describe("a hand and the friend it walks through", () => {
  it("press the same piece together, never by turns", () => {
    for (const [friend, foe] of [["pawn", "pawn"], ["rook", "rook"], ["queen", "rook"]] as const) {
      const { b } = play([{ piece: friend, file: 3 }, { piece: "hand", file: 3, at: 14 }], [{ piece: foe, file: 3, at: 2 }], { steps: 14 });
      // (The hand comes up as they meet, however slow its friend is.)
      const [first, their] = [b.units.find((u) => u.id === 1)!, b.units.find((u) => u.kind === foe && u.side === 1)!];
      [first.y, their.y] = [2600, 4600];
      b.units.find((u) => u.kind === "hand")!.y = 1800;
      // Letting go and pressing again a step later, over and over, is taking turns.
      let turns = 0;
      const pressed = new Map<number, number>();
      for (let i = 0; i < 160; i++) {
        step(b, []);
        for (const u of b.units) {
          if (u.against === undefined) continue;
          if (b.tick - (pressed.get(u.id) ?? b.tick) === 2) turns++;
          pressed.set(u.id, b.tick);
        }
      }
      expect(turns, `${friend} and a hand against a ${foe}`).toBeLessThan(3);
    }
  });
  it("the screen is told which hand wound it", () => {
    const o = play([{ piece: "pawn", file: 3, wind: 29 }, { piece: "hand", file: 3, at: 10 }], [], { steps: 80 });
    const hand = o.events.find((e) => e.e === "sent" && e.kind === "hand") as Extract<RushEvent, { e: "sent" }>;
    expect(o.events.filter((e) => e.e === "wound")).toEqual([{ e: "wound", unit: 1, by: hand.unit }]);
  });
});

describe("the cards' parts", () => {
  /** A pawn of each side on file 3, 40 steps along, then the card. */
  const with_ = (effects: CardEffect[], more?: Partial<CardDef>): Battle => {
    registerCards([card("t", effects, more)]);
    const { b } = play([{ piece: "pawn", file: 1 }], [{ piece: "pawn", file: 3 }], { steps: 40 });
    b.sides[0].hand = ["t"];
    b.sides[0].aim = 3;
    step(b, [{ side: 0, do: "card", card: "t" }]);
    return b;
  };
  const theirs = (b: Battle) => b.units.find((u) => u.id === 2);
  const later = (b: Battle, steps: number): Battle => {
    for (let i = 0; i < steps; i++) step(b, []);
    return b;
  };
  it("freezes, slows, shoves, hurts, winds, walls, pulls, takes over and sends", () => {
    const frozen = with_([{ do: "status", who: "theirs", where: "file", status: "frozen", steps: 40 }]);
    const y = theirs(frozen)!.y;
    expect(theirs(later(frozen, 30))!.y).toBe(y);
    expect(theirs(later(frozen, 30))!.y).toBeLessThan(y);
    const shoved = with_([{ do: "shove", who: "theirs", where: "file", squares: 2 }]);
    const from = theirs(shoved)!.y;
    expect(theirs(later(shoved, 18))!.y).toBeGreaterThan(from);
    expect(theirs(later(shoved, 1))!.y).toBeLessThan(8000);
    expect(theirs(with_([{ do: "damage", who: "theirs", where: "file", amount: baseDef("pawn").hp }]))).toBeUndefined();
    expect(theirs(with_([{ do: "zapSame", where: "file", amount: 20 }]))!.hp).toBe(baseDef("pawn").hp - 20);
    expect(with_([{ do: "wall", ranks: 2, steps: 90, hp: 50 }]).walls).toHaveLength(2);
    expect(theirs(later(with_([{ do: "pull", steps: 60 }]), 50))).toMatchObject({ x: 4000 });
    expect(theirs(with_([{ do: "swap", who: "theirs", where: "file", count: 1 }]))).toMatchObject({ side: 0, dir: 1 });
    expect(with_([{ do: "send", kind: "pawn", count: 8, where: "spread" }]).units).toHaveLength(10);
    expect(with_([{ do: "hero", hero: "sumo" }]).units.at(-1)!.kind).toBe("hero:sumo");
    const un = with_([{ do: "unwind", who: "theirs", where: "board", percent: 100 }]);
    expect(theirs(un)!.wind).toBe(0);
  });
  it("takes over the nearest or the best of theirs, never a hero, and turns only as many as it says", () => {
    registerCards([
      card("h1", [{ do: "hero", hero: "sumo" }]),
      card("near", [{ do: "swap", who: "theirs", where: "board", count: 1 }]),
      card("best", [{ do: "swap", who: "theirs", where: "board", count: 1, best: true }]),
      card("one", [{ do: "turn", who: "theirs", where: "board", count: 1 }]),
    ]);
    const after = (id: string): Battle => {
      const { b } = play([], [{ piece: "pawn", file: 1 }, { piece: "queen", file: 6, at: 20 }], { steps: 40 });
      b.sides[1].hand = ["h1"];
      b.sides[0].hand = [id];
      step(b, [{ side: 1, do: "card", card: "h1" }]);
      step(b, [{ side: 0, do: "card", card: id }]);
      return b;
    };
    const mine = (b: Battle) => b.units.filter((u) => u.side === 0).map((u) => u.kind);
    expect(mine(after("near"))).toEqual(["pawn"]);
    expect(mine(after("best"))).toEqual(["queen"]);
    expect(after("one").units.filter((u) => u.dir === 1).map((u) => u.kind)).toEqual(["pawn"]);
  });
  it("spreads pieces out as a pull ends, none of them leaping", () => {
    const { b } = play(line("pawn", 5), line("king", 5), { steps: 90 });
    b.pull = 80;
    later(b, 80);
    for (let i = 0; i < 40; i++) {
      const was = new Map(b.units.map((u) => [u.id, u.y]));
      step(b, []);
      for (const u of b.units) expect(Math.abs(u.y - (was.get(u.id) ?? u.y)), `${u.kind} at step ${i}`).toBeLessThan(200);
    }
  });
  it("eases a straight walker to the middle of a file after a pull", () => {
    const { b } = play([{ piece: "pawn", file: 1 }, { piece: "rook", file: 6, at: 3 }], [{ piece: "pawn", file: 5 }], { steps: 10 });
    b.pull = 60;
    later(b, 60);
    expect(b.units.some((u) => u.x % 1000 !== 500)).toBe(true);
    later(b, 12);
    expect(b.units.length).toBeGreaterThan(1);
    expect(b.units.map((u) => u.x % 1000)).toEqual(b.units.map(() => 500));
  });
  it("stops the other side at a wall until it's worn down", () => {
    const b = with_([{ do: "wall", ranks: 1, steps: 400, hp: 30 }]);
    later(b, 60);
    expect(theirs(b)!.y).toBe(2000 + baseDef("pawn").radius);
    later(b, 60);
    expect(b.walls).toHaveLength(0);
  });
  it("tells a zap's whole chain in the order it jumps, and who it finished", () => {
    const o = play([{ piece: "fork" }], line("pawn", 3), { steps: 140 });
    const zaps = o.events.flatMap((e) => (e.e === "zapped" ? [e] : []));
    expect(zaps[0]).toMatchObject({ side: 0, by: 1 });
    const first = zaps[0]!.units;
    expect(first.length).toBeGreaterThanOrEqual(2);
    expect(first[0]!.from).toBeNull();
    first.slice(1).forEach((u, i) => expect(first.slice(0, i + 1).map((v) => v.id)).toContain(u.from));
    expect(o.events.some((e) => e.e === "gone" && e.why === "zapped" && e.kind === "pawn")).toBe(true);
    registerCards([card("z", [{ do: "zapSame", where: "file", amount: 99 }])]);
    const { b } = play([], line("pawn", 2), { steps: 60 });
    b.sides[0].hand = ["z"];
    b.sides[0].aim = 3;
    const ev = step(b, [{ side: 0, do: "card", card: "z" }]);
    const zap = ev.find((e) => e.e === "zapped");
    expect(zap).toMatchObject({ side: 0, by: null });
    expect(zap?.e === "zapped" && zap.units.length).toBe(2);
    expect(ev.filter((e) => e.e === "gone").map((e) => e.e === "gone" && e.why)).toEqual(["zapped", "zapped"]);
  });
  it("adds upgrades up for its own side alone", () => {
    const b = with_([{ do: "upgrade", kinds: ["pawn"], stat: "hp", percent: 50 }], { type: "passive" });
    expect(unitDef(b, 0, "pawn").hp).toBe(Math.round(baseDef("pawn").hp * 1.5));
    expect(unitDef(b, 0, "rook").hp).toBe(baseDef("rook").hp);
    expect(unitDef(b, 1, "pawn").hp).toBe(baseDef("pawn").hp);
  });
  it("draws only what the level allows, and lower ones still at level 3", () => {
    registerCards([card("one", []), card("three", [], { tier: 3 })]);
    const b = newBattle(1, [["three", "one"], []]);
    expect(b.sides[0].hand).toEqual(["one"]);
    b.tick = RUSH.levelSteps[1] - 1;
    step(b, []);
    b.sides[0].drawIn = 1;
    step(b, [{ side: 0, do: "card", card: "one" }]);
    expect(b.sides[0].hand).toEqual(["three"]);
    b.sides[0].drawIn = 1;
    step(b, []);
    expect(b.sides[0].hand).toEqual(["three", "one"]);
  });
  it("says when a hero does his trick", () => {
    registerCards([card("h", [{ do: "hero", hero: "sumo" }])]);
    const b = newBattle(1, [["h"], []]);
    step(b, [{ side: 0, do: "card", card: "h" }]);
    const acted: RushEvent[] = [];
    for (let i = 0; i < 2 * RUSH.hero.every; i++) acted.push(...step(b, []).filter((e) => e.e === "acted"));
    const said = { e: "acted", unit: 1, side: 0, hero: "sumo", file: 3, trick: heroOf("hero:sumo").trick, units: [] };
    expect(acted).toEqual([said, said]);
  });
  it("gives each hero his own trick, for either side, and says which pieces it reached", () => {
    const own = Object.keys(HEROES).filter((id) => HEROES[id]!.trick);
    expect(own).toHaveLength(34);
    expect(new Set(own.map((id) => JSON.stringify(heroOf(`hero:${id}`).trick))).size).toBe(34);
    for (const id of own)
      for (const side of [0, 1] as const) {
        const them = side ? 0 : 1;
        const hero = heroOf(`hero:${id}`);
        const [trick] = hero.trick;
        const b = newBattle(1, [[], []]);
        registerCards([card("h", [{ do: "hero", hero: id }])]);
        b.sides[side].hand = ["h"];
        b.sides[side].deck = ["h", "h", "h"];
        b.sides[side].aim = b.sides[them].aim = 3;
        step(b, [{ side, do: "card", card: "h" }]);
        const his = b.units[0]!.id;
        // A pawn of each side on his file, far from him, just before the trick.
        for (let i = 3; i < hero.every; i++) step(b, []);
        for (const s of [0, 1] as const) b.sides[s].bar = 5000;
        step(b, [{ side: 0, do: "send", piece: "pawn" }, { side: 1, do: "send", piece: "pawn" }]);
        // (Partly run down, so winding one shows.)
        for (const u of b.units) if (u.kind === "pawn") u.wind = 116;
        const [mine, theirs] = ([side, them] as const).map((s) => b.units.find((u) => u.kind === "pawn" && u.side === s)!) as [Battle["units"][0], Battle["units"][0]];
        const before = JSON.stringify([mine, theirs, b.sides[side].bar]);
        const events = step(b, []);
        const acted = events.find((e) => e.e === "acted")!;
        const name = `${id}, side ${side}`;
        expect(acted, name).toMatchObject({ unit: his, side, hero: id, file: 3, trick: hero.trick });
        const units = acted.e === "acted" ? acted.units : [];
        if (trick!.do === "wall") expect(b.walls, name).toHaveLength(1);
        else if (trick!.do === "bar") expect(b.sides[side].bar - JSON.parse(before)[2], name).toBeGreaterThanOrEqual(1000);
        else if (trick!.do === "draw") expect(events.filter((e) => e.e === "drew" && e.side === side), name).toHaveLength(1);
        else if (trick!.do === "send") expect(units, name).toEqual(events.flatMap((e) => (e.e === "sent" ? [e.unit] : [])));
        else {
          const helps = "who" in trick! && trick.who === "yours";
          expect(units.sort(), name).toEqual((helps ? [his, mine.id] : [theirs.id]).sort());
          const [was, now] = helps ? [JSON.parse(before)[0], mine] : [JSON.parse(before)[1], theirs];
          expect([now.hp, now.dir, now.on, now.wind > was.wind - 2 && now.wind <= was.wind], name).not.toEqual([was.hp, was.dir, was.on, true]);
        }
      }
  });
  it("takes a hero about two thirds of the way, and across with a hand behind it", () => {
    for (const hero of ["sumo", "birdie", "nobody"]) {
      registerCards([card("h", [{ do: "hero", hero }])]);
      const run = (hand: boolean): Battle => {
        const b = newBattle(1, [["h"], []]);
        step(b, [{ side: 0, do: "card", card: "h" }]);
        for (let t = 0; t < 700; t++) {
          b.sides[0].bar = 10000;
          step(b, hand && t === 124 ? [{ side: 0, do: "send", piece: "hand" }] : []);
          if (!hand && b.units[0]?.wind === 0) break;
        }
        return b;
      };
      const y = run(false).units[0]!.y;
      expect(y, hero).toBeGreaterThan(5000);
      expect(y, hero).toBeLessThan(6300);
      expect(run(true).sides[0].points, hero).toBeGreaterThanOrEqual(5);
    }
  });
});

function fight(seed: number, up: BotSkill, down: BotSkill): Battle {
  const b = newBattle(seed, [[], []]);
  const [m, n] = [newBotMemory(seed), newBotMemory(seed + 500)];
  while (!b.over && b.tick < 2 * RUSH.endStep) step(b, [...botCommands(b, 0, up, m), ...botCommands(b, 1, down, n)]);
  return b;
}

/** Steps in a minute on the clock. */
const A_MINUTE = 12 * RUSH.pace;

describe("the computer", () => {
  // (Hard, against a good player, is in packages/sim/test/rush.test.ts.)
  it.each(["easy", "normal"] as const)("%s against itself takes 5 to 10 minutes, in the middle", (skill) => {
    const minutes = Array.from({ length: 40 }, (_, i) => fight(i + 1, skill, skill).tick / A_MINUTE).sort((a, c) => a - c);
    expect(minutes[20]).toBeGreaterThan(5);
    expect(minutes[20]).toBeLessThanOrEqual(10.1);
  });
  it("takes its time with someone who does nothing: longest on easy", () => {
    const alone = (skill: BotSkill): number => {
      const minutes = Array.from({ length: 20 }, (_, i) => {
        const b = newBattle(i + 1, [[], []]);
        const m = newBotMemory(i + 501);
        while (!b.over) step(b, botCommands(b, 1, skill, m));
        return b.tick / A_MINUTE;
      }).sort((a, c) => a - c);
      return minutes[10]!;
    };
    expect(alone("normal")).toBeGreaterThan(1.7);
    expect(alone("easy")).toBeGreaterThan(alone("normal"));
  });
  it.each(["easy", "normal", "hard"] as const)("%s sends its first piece 3 to 5 seconds in, and is never quiet for much over 6 while its bar can pay", (skill) => {
    for (let seed = 1; seed <= 20; seed++) {
      const b = newBattle(seed, [[], deckFor(seed)]);
      const m = newBotMemory(seed + 500);
      let first = 0;
      let quiet = 0;
      while (!b.over) {
        const ev = step(b, botCommands(b, 1, skill, m));
        const acted = ev.some((e) => (e.e === "sent" && e.kind !== "tiny") || e.e === "card");
        if (acted && !first) first = b.tick;
        quiet = acted ? 0 : b.sides[1].bar >= baseDef("pawn").cost ? quiet + 1 : quiet;
        if (first) expect(quiet, `seed ${seed}, step ${b.tick}`).toBeLessThan(160);
      }
      expect(first, `seed ${seed}`).toBeGreaterThanOrEqual(60);
      expect(first, `seed ${seed}`).toBeLessThanOrEqual(100);
    }
  });
  it("gets better with its level", () => {
    const wins = (a: BotSkill, c: BotSkill): number => Array.from({ length: 30 }, (_, i) => fight(i + 1, a, c)).filter((b) => b.over?.winner === 0).length;
    expect(wins("normal", "easy")).toBeGreaterThan(18);
    expect(wins("hard", "normal")).toBeGreaterThan(18);
  });
  it.each(PIECES)("isn't beaten by nothing but the %s, over and over", (piece) => {
    const spam = spammer(piece);
    let lost = 0;
    for (let seed = 1; seed <= 48; seed++) {
      const b = newBattle(seed, [[], []]);
      const m = newBotMemory(seed + 500);
      while (!b.over && b.tick < 2 * RUSH.endStep) step(b, [...spam(b, 0), ...botCommands(b, 1, "normal", m)]);
      if (b.over?.winner === 0) lost++;
    }
    expect(lost).toBeLessThan(20);
  });
  // (Both computers kept at it on a level score, their clocks only ever meeting each other: 3 battles in 3,000 never ended.)
  it("doesn't pour clocks onto the file beside a pile of stopped pawns", () => {
    const clocks = (there: number): number => {
      const own: Sent[] = Array.from({ length: there }, (_, i) => ({ piece: "clock" as const, file: 2, at: 150 + i * 24 }));
      const { b } = play(own, [1, 40, 80].map((n) => ({ piece: "broker" as const, at: n })), { steps: 230 });
      for (const u of b.units) if (u.kind !== "clock") u.wind = 0;
      // Two of its own wait on that file, so it looks at the one beside it.
      b.sides[0].waiting = [{ piece: "pawn", file: 3 }, { piece: "pawn", file: 3 }];
      let sent = 0;
      for (let seed = 1; seed <= 20; seed++) {
        const m = newBotMemory(seed);
        b.sides[0].bar = RUSH.bar.max;
        for (let t = 0; t < 60; t++, b.tick++) for (const c of botCommands(b, 0, "hard", m)) if (c.do === "aim") b.sides[0].aim = c.file; else if (c.do === "send" && c.piece === "clock" && b.sides[0].aim === 2) sent++;
      }
      return sent;
    };
    expect(clocks(0)).toBeGreaterThan(20);
    expect(clocks(3)).toBeLessThan(5);
  });
  it("moves its arrow one file at a time at its own speed, for a card as for a piece", () => {
    // (Two computers send few enough pieces to ease off against each other, and then neither plays its cards.)
    const how = RUSH.bot as Record<BotSkill, { match: number }>;
    const was = { easy: how.easy.match, normal: how.normal.match, hard: how.hard.match };
    onTestFinished(() => { for (const k of ["easy", "normal", "hard"] as const) how[k].match = was[k]; });
    for (const skill of ["easy", "normal", "hard"] as const) {
      how[skill].match = 0;
      let cards = 0;
      for (let seed = 1; seed <= 3; seed++) {
        const b = newBattle(seed, [deckFor(seed), deckFor(seed + 9)]);
        const minds = [newBotMemory(seed), newBotMemory(seed + 5)] as const;
        const moved = [-99, -99];
        while (!b.over && b.tick < 4000) {
          const was = b.sides.map((s) => s.aim);
          const now = ([0, 1] as const).flatMap((side) => botCommands(b, side, skill, minds[side]));
          cards += now.filter((c) => c.do === "card").length;
          step(b, now);
          for (const side of [0, 1] as const) {
            if (b.sides[side].aim === was[side]) continue;
            expect(Math.abs(b.sides[side].aim - was[side]!), `${skill}, step ${b.tick}`).toBe(1);
            expect(b.tick - moved[side]!, `${skill}, step ${b.tick}`).toBeGreaterThanOrEqual(RUSH.bot[skill].aim);
            moved[side] = b.tick;
          }
        }
      }
      expect(cards, skill).toBeGreaterThan(5);
    }
  });
  it("never looks for a hidden piece", () => {
    const b = play([], [{ piece: "queen" }], { steps: 60 }).b;
    b.units[0]!.on.push({ effect: "hidden", left: 999 });
    const m = newBotMemory(1);
    for (let i = 0; i < 100; i++) step(b, botCommands(b, 0, "hard", m));
    expect(m.seen).toEqual({});
  });
});
