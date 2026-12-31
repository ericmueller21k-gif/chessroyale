import { RUSH } from "@chessroyale/core";
import { describe, expect, it } from "vitest";
import { CHAMPIONS, championDeck, championDef, newBattle, PIECES, step, type Battle, type RushEvent, type Side } from "../src/rush/index.ts";
import { crowd, HOW, later, LENGTH, play, put, ready, shape, standing, up } from "./rush-champs.ts";

/** Rush's champions: their cards and bar, how one is in the way, and what each does. The numbers are read from the data, so tuning them breaks nothing here. */

describe("the cards and the bar", () => {
  it("shows 5 of the 10, and the next one takes the place of the one that's played", () => {
    const b = ready(championDeck(0));
    const { cards, deck } = structuredClone(b.sides[0].champs);
    expect(cards).toHaveLength(HOW.shown);
    expect([...cards, ...deck].sort()).toEqual([...championDeck(0)].sort());
    const cost = championDef(cards[2]!).cost * 1000;
    const ev = play(b, 0, 3, 2);
    expect(ev).toContainEqual(expect.objectContaining({ e: "champIn", side: 0, champ: cards[2], slot: 2 }));
    expect(b.sides[0].champs.cards).toEqual([cards[0], cards[1], deck[0], cards[3], cards[4]]);
    expect(b.sides[0].champs.deck).toEqual(deck.slice(1));
    expect(b.sides[0].bar).toBe(RUSH.bar.max - cost);
    expect(b.sides[0].champs.bar).toBe(HOW.bar.max - cost);
  });
  it("leaves an empty place once the deck has run out", () => {
    const b = ready(["dash"]);
    play(b, 0);
    expect(b.sides[0].champs.cards).toEqual([null, null, null, null, null]);
  });
  it("refuses, for free, a card either bar can't pay, one who's out already and a third", () => {
    const refused = (b: Battle, slot = 0): string | undefined => {
      const was = [b.sides[0].bar, b.sides[0].champs.bar];
      const no = play(b, 0, 3, slot).find((e) => e.e === "champRefused");
      if (no) expect(b.sides[0].bar >= was[0]! && b.sides[0].champs.bar >= was[1]!).toBe(true);
      return no?.e === "champRefused" ? no.why : undefined;
    };
    const b = ready(["grex", "grex", "grex", "grex", "grex"]);
    b.sides[0].bar = 2000;
    expect(refused(b)).toBe("bar");
    b.sides[0].bar = RUSH.bar.max;
    b.sides[0].champs.bar = 2000;
    expect(refused(b)).toBe("champBar");
    b.sides[0].champs.bar = HOW.bar.max;
    expect(refused(b)).toBeUndefined();
    expect(refused(b, 1)).toBe("same");
    b.sides[0].champs.cards = ["dash", "hopper", null, null, null];
    expect(refused(b, 0)).toBeUndefined();
    expect(refused(b, 1)).toBe("out");
  });
  it("takes no notice of a tap on a card that has gone since", () => {
    const b = ready(["dash", "dash", "dash", "dash", "dash", "grex"]);
    step(b, [0, 1].map(() => ({ side: 0 as const, do: "champ" as const, slot: 0, champ: "dash" })));
    expect(b.champs.map((c) => c.champ)).toEqual(["dash"]);
  });
  it("fills the bar by itself, up to its most", () => {
    const b = newBattle(1, [[], []]);
    later(b, 10);
    expect(b.sides[0].champs.bar).toBe(HOW.bar.start + 10 * HOW.bar.perStep);
    b.sides[0].champs.bar = HOW.bar.max;
    later(b, 5);
    expect(b.sides[0].champs.bar).toBe(HOW.bar.max);
  });
});

describe("a champion on the board", () => {
  it("makes each crossing score one more at level 3, for either side, and only in a battle with champions", () => {
    for (const side of [0, 1] as const)
      for (const deck of [["dash"], []]) {
        const b = newBattle(1, [[], []], [deck, []]);
        step(b, [{ side, do: "send", piece: "pawn" }]);
        b.tick = RUSH.levelSteps[1];
        const points = RUSH.pieces.pawn.points + (deck.length ? HOW.extraPoints[2] : 0);
        expect(later(b, 200).find((e) => e.e === "crossed")).toMatchObject({ side, points });
        expect(b.sides[side].points).toBe(points);
      }
  });
  it("lands and walks out, then wanders in his own three ranks, never far from where he came in and never too near his edge to be seen whole", () => {
    for (const side of [0, 1] as const) {
      const b = ready(["dash"], ["dash"]);
      play(b, side, 6);
      const c = b.champs[0]!;
      const seen = new Set<number>();
      for (let i = 0; i < 1500; i++) {
        step(b, []);
        // (From the moment he lands: nearer to his edge, his head and both bars would be off the board.)
        expect(up(side, c.y)).toBeGreaterThanOrEqual(1700);
        expect(up(side, c.y)).toBeLessThanOrEqual(3000);
        expect(Math.abs(c.x - 6500)).toBeLessThanOrEqual(HOW.wander.side);
        expect(c.x).toBeLessThanOrEqual(LENGTH - HOW.wide);
        seen.add(c.x);
      }
      expect(seen.size).toBeGreaterThan(50);
    }
  });
  it("keeps two of a side apart: 2 squares as they land and walk, 1.5 in a fight, and they part again after it", () => {
    const pairs = Array.from({ length: 88 }, (_, i) => [CHAMPIONS[i % 22]!.id, CHAMPIONS[(i * 5 + 1 + (i >> 1)) % 22]!.id] as const).filter(([p, q]) => p !== q);
    for (const [seed, pair] of pairs.entries()) {
      const side = (seed % 2) as Side;
      const b = ready([], [], seed + 1);
      const said = `${pair}, seed ${seed + 1}, step `;
      const out = (): number => {
        const [p, q] = b.champs.filter((c) => c.side === side);
        for (const c of [p!, q!]) Object.assign(c, { hp: 9999, maxHp: 9999, on: c.on.filter((s) => s.effect === "hopping"), next: 9999, ult: -9999 });
        expect(Math.min(p!.x, q!.x, 8000 - p!.x, 8000 - q!.x), said + b.tick).toBeGreaterThanOrEqual(HOW.wide);
        return Math.abs(p!.x - q!.x);
      };
      const drop = (slot: number, file: number): void => {
        b.sides[side].champs.cards[slot] = pair[slot]!;
        for (const s of b.sides) (s.bar = RUSH.bar.max), (s.champs.bar = HOW.bar.max);
        play(b, side, file, slot);
      };
      drop(0, seed % 8);
      later(b, seed * 3);
      // (On the very file he's in now, or the one beside it.)
      drop(1, Math.min(7, Math.floor(b.champs[0]!.x / 1000) + (seed % 3 ? 0 : 1)));
      expect(b.champs).toHaveLength(2);
      for (let i = 0; i < 400; i++, step(b, [])) expect(out(), said + b.tick).toBeGreaterThanOrEqual(HOW.apart.walks);
      let least = 9999;
      for (let i = 0; i < 600; i++) {
        Object.assign(b.sides[1 - side]!, { bar: RUSH.bar.max, points: 0, aim: (i * 7 + seed) % 8 });
        b.over = null;
        step(b, i % 12 ? [] : [{ side: (1 - side) as Side, do: "send", piece: (["pawn", "knight", "bishop", "rook"] as const)[(i / 12) % 4]! }]);
        least = Math.min(least, out());
      }
      expect(least, said + b.tick).toBeGreaterThanOrEqual(HOW.apart.meets);
      b.units = [];
      later(b, 60);
      expect(out(), said + b.tick).toBeGreaterThanOrEqual(HOW.apart.walks);
    }
  });
  it("lands on the arrow's file when his friend is far enough from it, and on the nearest clear place when not", () => {
    for (const [friend, file, x] of [[1, 5, 5500], [1, 3, 3500], [3, 3, 5500], [4, 4, 2500], [2, 3, 4500], [6, 7, 4500], [7, 7, 5100]] as const) {
      const b = ready([]);
      standing(b, 0, "dash", friend);
      expect(standing(b, 0, "grex", file).x, `${friend}, ${file}`).toBe(x);
    }
  });
  it("stops their pieces, who wear him down with their wind, and lets his own through", () => {
    const b = ready([]);
    const c = standing(b, 0, "bigboy");
    const rook = put(b, 1, "rook", 3, 3800);
    const pawn = put(b, 0, "pawn", 3, 400);
    later(b, 45);
    expect(pawn.y).toBeGreaterThan(c.y - 500);
    b.units = [rook];
    later(b, 40);
    expect(rook.y - c.y).toBeGreaterThanOrEqual(HOW.deep + RUSH.pieces.rook.radius);
    expect(rook.against).toBe(c.id);
    const [wind, hp] = [rook.wind, c.hp];
    later(b, 10);
    expect(rook.wind).toBe(wind - 10);
    expect(c.hp).toBe(hp - 10 * RUSH.pieces.rook.hit);
  });
  it("never holds up his own side: each of the twelve walks past him just as it does with nobody there", () => {
    for (const side of [0, 1] as const)
      for (const piece of PIECES) {
        const walk = (him: boolean): string[] => {
          const b = ready([]);
          if (him) standing(b, side, "birdie");
          else step(b, []);
          b.rng = 7;
          const u = put(b, side, piece, 3, 400);
          return Array.from({ length: 600 }, () => {
            // (He'd throw the battle's dice as he walks, and a jester turns by them.)
            for (const c of b.champs) c.pause = 9999;
            step(b, []);
            return `${u.x} ${u.y} ${u.wind} ${u.hp} ${b.sides[side].points}`;
          });
        };
        expect(walk(true), `${piece}, side ${side}`).toEqual(walk(false));
      }
  });
  it("steps in the way of a piece that comes close, as far as he wanders", () => {
    for (const [file, meets] of [[4, true], [2, true], [6, false]] as const) {
      const b = ready([]);
      const c = standing(b, 0, "timber", 3);
      const pawn = put(b, 1, "pawn", file, 2500);
      let met = false;
      for (let i = 0; i < 80; i++) {
        step(b, []);
        met ||= pawn.against === c.id;
      }
      expect(met, `file ${file}`).toBe(meets);
    }
  });
  it("hits back at what presses on him, unless he's frozen or it's shielded", () => {
    for (const how of ["", "frozen", "shielded"]) {
      const b = ready([]);
      const c = standing(b, 0, "stranger");
      const rook = put(b, 1, "rook", 3, 4600);
      later(b, 20);
      expect(rook.against).toBe(c.id);
      if (how === "frozen") c.on = [{ effect: "frozen", left: 99 }];
      if (how === "shielded") rook.on = [{ effect: "shielded", left: 99 }];
      const { hp } = rook;
      later(b, 10);
      expect(hp - rook.hp, how).toBe(how ? 0 : 10 * HOW.hit[7]);
    }
  });
  it("goes for good once he's beaten, with no points for it, and the piece walks on", () => {
    const b = ready([]);
    const c = standing(b, 0, "dash");
    c.hp = 20;
    const queen = put(b, 1, "queen", 3, 4500);
    const ev = later(b, 60);
    expect(ev.filter((e) => e.e === "champGone")).toEqual([expect.objectContaining({ id: c.id, champ: "dash", side: 0 })]);
    expect(b.champs).toEqual([]);
    expect(b.sides.map((s) => s.points)).toEqual([0, 0]);
    expect(queen.y).toBeLessThan(c.y);
  });
  it("is hopped over by a knight, hurt by a clock's burst and zapped by a fork, and feels a hold half as long", () => {
    const over = ready([]);
    const c = standing(over, 0, "bigboy");
    const knight = put(over, 1, "knight", 3, 4500);
    later(over, 50);
    expect(knight.y).toBeLessThan(c.y);
    for (const [piece, least] of [["clock", RUSH.clock.damage], ["fork", RUSH.fork.damage]] as const) {
      const b = ready([]);
      const him = standing(b, 0, "bigboy");
      const u = put(b, 1, piece, 3, 4500);
      if (piece === "clock") u.wind = 30;
      later(b, 40);
      expect(him.hp, piece).toBeLessThanOrEqual(him.maxHp - least);
    }
    const b = ready([]);
    const him = standing(b, 0, "bigboy");
    b.shots.push({ id: 900, side: 1, by: "grex", look: "t", x: him.x, y: him.y + 100, speed: 100, burst: 0, met: [], each: [{ do: "status", status: "frozen", steps: 40 }] });
    step(b, []);
    expect(him.on).toEqual([{ effect: "frozen", left: 20, by: "grex" }]);
  });
  it("lands and walks where all of his drawing is on the board, at both sides of it, and what fights him stands clear of him", () => {
    for (const { id, drawn } of CHAMPIONS) {
      for (const file of [0, 7]) {
        const b = ready([id]);
        play(b, 0, file);
        const c = b.champs[0]!;
        const [near, far] = [drawn, LENGTH - drawn];
        expect(c.x, id).toBe(file ? Math.min(7500, far) : Math.max(500, near));
        for (let i = 0; i < 900; i++) {
          // (A piece on the outer file every so often, for him to go after.)
          if (i % 150 === 60) put(Object.assign(b, { over: null, units: [] }), 1, "pawn", file, 4500);
          step(b, []);
          c.hp = c.maxHp;
          expect(c.x >= near && c.x <= far, `${id} at ${c.x}`).toBe(true);
        }
      }
      const b = ready([]);
      const c = standing(b, 0, id, 0);
      const pawn = put(b, 1, "pawn", Math.floor(c.x / 1000), 4200);
      later(b, 40);
      expect(pawn.y - c.y, id).toBe(HOW.deep + RUSH.pieces.pawn.radius);
    }
  });
  it("stops a pawn on any of the eight files when he stands as near it as he gets, out to the board's edge, and steps over to it by himself", () => {
    for (const side of [0, 1] as const)
      for (const { id, drawn } of CHAMPIONS)
        for (let file = 0; file < 8; file++) {
          const b = ready([]);
          const c = standing(b, side, id, file);
          const near = Math.max(drawn, Math.min(LENGTH - drawn, file * 1000 + 500));
          expect(c.x, id).toBe(near);
          // (He starts a square to the inside of it.)
          c.x += file < 4 ? 1000 : -1000;
          const pawn = put(b, (1 - side) as Side, "pawn", file, 2500);
          later(b, 70);
          expect([pawn.x, up(side, pawn.y) - up(side, c.y)], `${id}, file ${file}, side ${side}`).toEqual([file * 1000 + 500, HOW.deep + RUSH.pieces.pawn.radius]);
          expect(pawn.against, id).toBe(c.id);
          expect(pawn.hp, id).toBeLessThan(pawn.maxHp);
        }
  });
  it("once he has stopped walking, lets no piece past on the outer file, whenever in his walk there it was sent", () => {
    let runs = 0;
    let held = 0;
    for (const piece of ["pawn", "king", "broker", "queen", "rook"] as const)
      for (const side of [0, 1] as const)
        for (const { id } of CHAMPIONS)
          for (const file of [0, 7])
            // How far he still has to go, and how far off it is. (An odd length each time, so every walk ends in another last step.)
            for (let i = 0; i < 24; i++) {
              const b = ready([]);
              const c = standing(b, side, id, file);
              c.x += (file ? -1 : 1) * (i * 67 + 1);
              const u = put(b, (1 - side) as Side, piece, file, 0);
              u.y = up(side, up(side, c.y) + 1450 + ((i * 7) % 24) * 80);
              runs++;
              let on = 0;
              // (Once he has held it a while it stays held. A broker goes on making small pawns.)
              for (let n = 0; n < 200 && !b.over && (on < 5 || piece === "broker"); n++) {
                const [x, was] = [c.x, new Map(b.units.map((v) => [v.id, up(side, v.y)]))];
                for (const v of b.units) v.wind = v.maxWind;
                step(b, []);
                if (u.against === c.id) on++;
                // (A broker's small pawns too.)
                for (const v of b.units) {
                  if ((was.get(v.id) ?? 0) <= up(side, c.y) || up(side, v.y) > up(side, c.y)) continue;
                  expect(c.x, `${id}, side ${side}, file ${file}, a ${v.kind}, ${i}: he stood at ${x} and it went by`).not.toBe(x);
                }
              }
              if (on) held++;
            }
    // (The others came while he was still on his way, or a broker stayed behind its own.)
    expect(held / runs).toBeGreaterThan(0.9);
  });
  it("lets a piece on the outer file by when he stands clear of his outermost place", () => {
    const b = ready([]);
    const c = standing(b, 0, "chandy", 0);
    c.x += 100;
    c.on = [{ effect: "stuck", left: 9999 }];
    const pawn = put(b, 1, "pawn", 0, 4500);
    later(b, 50);
    expect(pawn.y).toBeLessThan(c.y);
  });
  it("a block in front of a piece is always whole on the board, and never a second one", () => {
    const b = ready([]);
    const c = standing(b, 0, "bigboy", 6);
    const pawn = put(b, 1, "pawn", 1, 6900);
    c.next = 1;
    expect(later(b, 10).some((e) => e.e === "passive")).toBe(false);
    pawn.y = 4000;
    later(b, 2);
    expect(b.walls).toHaveLength(1);
    c.next = 1;
    later(b, 30);
    expect(b.walls).toHaveLength(1);
    expect(b.walls[0]!.y).toBeGreaterThanOrEqual(700);
  });
  it("sets nothing down under his own feet", () => {
    for (let seed = 1; seed <= 40; seed++)
      for (const side of [0, 1] as const) {
        const b = ready([], [], seed);
        const c = standing(b, side, "zebra");
        put(b, (1 - side) as Side, "rook", 0, 800);
        c.next = 1;
        later(b, 3);
        expect(b.fields).toHaveLength(1);
        for (const f of b.fields) expect(Math.abs(f.x - c.x) >= HOW.wide || Math.abs(f.y - c.y) >= HOW.deep, `seed ${seed}`).toBe(true);
      }
  });
  it("his ult starts at 75%, waits until it has something to do, and starts again from 0", () => {
    const b = ready(["gingerbread"]);
    play(b, 0);
    const c = b.champs[0]!;
    const { fills } = championDef("gingerbread").ult;
    expect(c.ult).toBe(Math.round((fills * HOW.ultStart) / 100));
    expect(later(b, fills).some((e) => e.e === "ult")).toBe(false);
    expect(c.ult).toBe(fills);
    put(b, 1, "rook", 0, 5000);
    const ev = later(b, HOW.windup + 1);
    expect(ev.filter((e) => e.e === "ult")).toHaveLength(1);
    expect(b.units[0]!.on).toEqual([expect.objectContaining({ effect: "frozen", by: "gingerbread" })]);
    expect(c.ult).toBeLessThan(5);
  });
});

describe.each(CHAMPIONS.map((c) => [c.name, c] as const))("%s", (_, def) => {
  it("costs 1 to 8, and says what he does in one sentence each", () => {
    expect(def.cost).toBeGreaterThanOrEqual(1);
    expect(def.cost).toBeLessThanOrEqual(8);
    for (const { name, text } of [def.passive, def.ult]) {
      expect(name.length).toBeGreaterThan(2);
      expect(text).toMatch(/^[A-Z0-9][^.!?]+\.$/);
    }
  });
  it.each([0, 1] as const)("does something with his passive and with his ult, for side %i", (side) => {
    for (const what of ["passive", "ult"] as const) {
      const b = ready([]);
      const c = standing(b, side, def.id);
      crowd(b, side);
      // (One who bites needs something to bite.)
      if (what === "passive") put(b, (1 - side) as Side, "pawn", 3, LENGTH - HOW.walksTo - 1400);
      Object.assign(c, what === "passive" ? { next: 1 } : { ult: def.ult.fills });
      const twin = structuredClone(b);
      Object.assign(twin.champs[0]!, { next: 99999, ult: -99999 });
      const ev: RushEvent[] = [];
      let changed = false;
      for (let i = 0; i < 60; i++) {
        ev.push(...step(b, []));
        step(twin, []);
        changed ||= shape(b) !== shape(twin) || b.units.some((u, n) => u.wind !== twin.units[n]?.wind);
      }
      expect(ev.some((e) => e.e === what && e.champ === def.id), what).toBe(true);
      expect(ev.some((e) => e.e === "part" && e.by === def.id && e.side === side), what).toBe(true);
      expect(changed, what).toBe(true);
    }
  });
});
