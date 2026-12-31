import { RUSH } from "@chessroyale/core";
import { describe, expect, it } from "vitest";
import { baseDef, botCommands, newBattle, newBotMemory, PIECES, registerCards, step, unitDef, type Battle, type BotSkill, type CardDef, type CardEffect, type PieceId, type RushEvent } from "../src/rush/index.ts";
import { duel, play, spammer, type Outcome, type Sent } from "./rush-duel.ts";

/** Rush's rules: what each piece beats and loses to (the table in docs/areas/rush.md), scoring, cards' parts and the computer. */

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
  it("gets across an empty file for its points, all but the rook and the clock on a short fuse", () => {
    for (const piece of PIECES) {
      const o = play([{ piece, notches: 9 }], []);
      if (piece === "rook") {
        expect(o.points).toEqual([0, 0]);
        expect(play([{ piece }, { piece: "hand", at: 100 }], []).crossed[0]).toContain("rook");
      } else expect(o.points[0], piece).toBeGreaterThanOrEqual(baseDef(piece).points);
    }
  });
  it("stops when its wind is out, then goes; a hand winds it up again", () => {
    const o = play([{ piece: "pawn", notches: 2 }], [], { steps: 100 });
    expect(at(o, "pawn")).toMatchObject({ wind: 0 });
    expect(play([{ piece: "pawn", notches: 2 }], [], { steps: 300 }).b.units).toHaveLength(0);
    expect(play([{ piece: "pawn", notches: 3 }, { piece: "hand", at: 60 }], []).crossed[0]).toContain("pawn");
  });
});

describe("what beats what", () => {
  it("pawns hold hands and brokers, and three of them stop a knight", () => {
    better("pawn", "hand");
    better("pawn", "broker");
    expect(play(line("pawn", 3), [{ piece: "knight" }]).crossed[1]).toEqual([]);
    expect(play(line("pawn", 2), [{ piece: "knight" }]).crossed[1]).toEqual(["knight"]);
  });
  it("a passed pawn is across an empty file in five seconds, and falls to anything it meets", () => {
    expect(play([{ piece: "passer" }], [], { steps: 100 }).points[0]).toBe(1);
    better("pawn", "passer");
    better("fork", "passer");
  });
  it("a knight and a bishop get past a rook, and the rook never gets there", () => {
    for (const piece of ["knight", "bishop"] as const) expect(play([{ piece }], [{ piece: "rook" }]).points, piece).toEqual([3, 0]);
  });
  it("a bishop gets past a king, who can't get across then", () => {
    const o = play([{ piece: "bishop" }], [{ piece: "king" }]);
    expect(o.points[0]).toBe(3);
  });
  it("a rook shoves a pawn back, holds a queen and can't be turned", () => {
    expect(play([{ piece: "rook" }], [{ piece: "pawn" }]).points[1]).toBe(0);
    expect(play([{ piece: "rook" }], [{ piece: "queen" }]).points[1]).toBe(0);
    for (const piece of ["jester", "king"] as const) {
      const o = play([{ piece: "rook" }], [{ piece }], { steps: 160 });
      expect(o.events.some((e) => e.e === "turned" && e.unit === 1), piece).toBe(false);
    }
  });
  it("a queen breaks whatever comes at her alone, but a jester turns her and two clocks finish her", () => {
    for (const piece of ["pawn", "fork", "hand", "broker", "king", "passer"] as const) expect(play([{ piece: "queen" }], [{ piece }]).points, piece).toEqual([9, 0]);
    better("jester", "queen");
    expect(play([{ piece: "queen" }], [{ piece: "clock" }, { piece: "clock", at: 30 }]).points[0]).toBe(0);
  });
  it("a king turns knights and pawns", () => {
    better("king", "knight");
    expect(count(play([{ piece: "king" }], line("pawn", 3)), "turned")).toBeGreaterThan(0);
    better("king", "hand");
  });
  it("a jester turns a knight and a line of pawns, and loses to a fork", () => {
    better("jester", "knight");
    better("jester", "pawn");
    better("fork", "jester");
  });
  it("a clock's burst clears a line of pawns and spares its own side", () => {
    const o = play([{ piece: "clock" }, { piece: "pawn", file: 2, at: 2 }], line("pawn", 3), { steps: 200 });
    expect(o.events.filter((e) => e.e === "gone" && e.kind === "pawn" && e.side === 1).length).toBeGreaterThanOrEqual(2);
    expect(o.events.some((e) => e.e === "gone" && e.kind === "pawn" && e.side === 0)).toBe(false);
  });
  it("a fork beats a line of pawns, and a rook beats the fork", () => {
    better("fork", "pawn");
    expect(play([{ piece: "rook" }], [{ piece: "fork" }]).points[1]).toBe(0);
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
    step(b, [{ side: 1, do: "wind", piece: "pawn" }]);
    for (let i = 0; i < 30; i++) step(b, []);
    step(b, [{ side: 1, do: "send" }]);
    for (let i = 0; i < 40; i++) step(b, []);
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
      step(b, [{ side: 0, do: "wind", piece: a }, { side: 1, do: "wind", piece: c }]);
      for (let i = 0; i < 30; i++) step(b, []);
      step(b, [{ side: 0, do: "send" }, { side: 1, do: "send" }]);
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
  it("winds a notch at the touch and one every so often, and gives them back when it's dropped", () => {
    const b = newBattle(1, [[], []]);
    b.sides[0].bar = 5000;
    step(b, [{ side: 0, do: "wind", piece: "pawn" }]);
    expect(b.sides[0].winding).toMatchObject({ piece: "pawn", notches: 1 });
    for (let i = 0; i < RUSH.notchSteps; i++) step(b, []);
    expect(b.sides[0].winding).toMatchObject({ notches: 2 });
    step(b, [{ side: 0, do: "drop" }]);
    expect(b.sides[0].bar).toBe(5000 + (RUSH.notchSteps + 2) * RUSH.bar.perStep);
    expect(b.units).toHaveLength(0);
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
      const { b } = play([{ piece: friend, file: 3, notches: 9 }, { piece: "hand", file: 3, at: 14, notches: 6 }], [{ piece: foe, file: 3, at: 2, notches: 9 }], { steps: 14 });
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
    const o = play([{ piece: "pawn", file: 3, notches: 1 }, { piece: "hand", file: 3, at: 10 }], [], { steps: 80 });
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
    expect(theirs(with_([{ do: "damage", who: "theirs", where: "file", amount: 60 }]))).toBeUndefined();
    expect(theirs(with_([{ do: "zapSame", where: "file", amount: 20 }]))!.hp).toBe(baseDef("pawn").hp - 20);
    expect(with_([{ do: "wall", ranks: 2, steps: 90, hp: 50 }]).walls).toHaveLength(2);
    expect(theirs(later(with_([{ do: "pull", steps: 60 }]), 50))).toMatchObject({ x: 4000 });
    expect(theirs(with_([{ do: "swap", who: "theirs", where: "file", count: 1 }]))).toMatchObject({ side: 0, dir: 1 });
    expect(with_([{ do: "send", kind: "pawn", count: 8, where: "spread", notches: 5 }]).units).toHaveLength(10);
    expect(with_([{ do: "hero", hero: "sumo", notches: 8 }]).units.at(-1)!.kind).toBe("hero:sumo");
    const un = with_([{ do: "unwind", who: "theirs", where: "board", notches: 9 }]);
    expect(theirs(un)!.wind).toBe(0);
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
  it("stops the other side at a wall until it's worn down", () => {
    const b = with_([{ do: "wall", ranks: 1, steps: 400, hp: 30 }]);
    later(b, 85);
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
    expect(unitDef(b, 0, "pawn").hp).toBe(90);
    expect(unitDef(b, 0, "rook").hp).toBe(baseDef("rook").hp);
    expect(unitDef(b, 1, "pawn").hp).toBe(60);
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
    registerCards([card("h", [{ do: "hero", hero: "sumo", notches: 6 }])]);
    const b = newBattle(1, [["h"], []]);
    step(b, [{ side: 0, do: "card", card: "h" }]);
    const acted: number[] = [];
    for (let i = 0; i < 2 * RUSH.hero.every; i++) for (const e of step(b, [])) if (e.e === "acted") acted.push(e.unit);
    expect(acted).toEqual([1, 1]);
  });
  it("takes a hero about three quarters of the way, and across with a hand behind it", () => {
    for (const hero of ["sumo", "dash", "nobody"]) {
      registerCards([card("h", [{ do: "hero", hero, notches: 8 }])]);
      const run = (hand: boolean): Battle => {
        const b = newBattle(1, [["h"], []]);
        step(b, [{ side: 0, do: "card", card: "h" }]);
        for (let t = 0; t < 700; t++) {
          b.sides[0].bar = 10000;
          step(b, hand && t === 100 ? [{ side: 0, do: "wind", piece: "hand" }] : hand && t === 124 ? [{ side: 0, do: "send" }] : []);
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
  while (!b.over && b.tick < 9000) step(b, [...botCommands(b, 0, up, m), ...botCommands(b, 1, down, n)]);
  return b;
}

describe("the computer", () => {
  it.each(["easy", "normal", "hard"] as const)("%s against itself takes 2.5 to 4.5 minutes, in the middle", (skill) => {
    const minutes = Array.from({ length: 40 }, (_, i) => fight(i + 1, skill, skill).tick / 1200).sort((a, c) => a - c);
    expect(minutes[20]).toBeGreaterThan(2.3);
    expect(minutes[20]).toBeLessThan(4.5);
  });
  it("takes its time with someone who does nothing: longest on easy", () => {
    const alone = (skill: BotSkill): number => {
      const minutes = Array.from({ length: 20 }, (_, i) => {
        const b = newBattle(i + 1, [[], []]);
        const m = newBotMemory(i + 501);
        while (!b.over) step(b, botCommands(b, 1, skill, m));
        return b.tick / 1200;
      }).sort((a, c) => a - c);
      return minutes[10]!;
    };
    expect(alone("normal")).toBeGreaterThan(1.7);
    expect(alone("easy")).toBeGreaterThan(alone("normal"));
  });
  it("gets better with its level", () => {
    const wins = (a: BotSkill, c: BotSkill): number => Array.from({ length: 30 }, (_, i) => fight(i + 1, a, c)).filter((b) => b.over?.winner === 0).length;
    expect(wins("normal", "easy")).toBeGreaterThan(18);
    expect(wins("hard", "normal")).toBeGreaterThan(18);
  });
  it.each(PIECES)("isn't beaten by nothing but the %s, over and over", (piece) => {
    const spam = spammer(piece);
    let lost = 0;
    for (let seed = 1; seed <= 24; seed++) {
      const b = newBattle(seed, [[], []]);
      const m = newBotMemory(seed + 500);
      while (!b.over && b.tick < 9000) step(b, [...spam(b, 0), ...botCommands(b, 1, "normal", m)]);
      if (b.over?.winner === 0) lost++;
    }
    expect(lost).toBeLessThan(10);
  });
  it("never looks for a hidden piece", () => {
    const b = play([], [{ piece: "queen" }], { steps: 60 }).b;
    b.units[0]!.on.push({ effect: "hidden", left: 999 });
    const m = newBotMemory(1);
    for (let i = 0; i < 100; i++) step(b, botCommands(b, 0, "hard", m));
    expect(m.seen).toEqual({});
  });
});
