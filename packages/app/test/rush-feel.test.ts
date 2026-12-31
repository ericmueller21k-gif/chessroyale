import { describe, expect, it } from "vitest";
import type { Battle, Command, PieceId, Unit } from "@chessroyale/chess/rush";
import { HOLD_MS, Winder } from "../src/rush/controls.ts";
import { GAITS, Meetings, Sharpness, inHand, reachesOf, recoil, squash, stanceOf } from "../src/rush/feel.ts";
import { cardDef, newBattle, step } from "../src/rush/rules.ts";

/** How Rush feels (rush/feel.ts): the hand answers at once, two pieces meet when they touch, and a card shows where it lands. */

const put = (b: Battle, side: 0 | 1, kind: PieceId, y: number): Unit => {
  const u: Unit = { id: b.nextId++, side, kind, x: 3500, y, dir: side ? -1 : 1, dx: 0, hp: 200, maxHp: 200, wind: 400, maxWind: 400, idle: 0, on: [] };
  b.units.push(u);
  return u;
};

describe("the piece in your hand", () => {
  const start = () => {
    const b = newBattle(1, [[], []]);
    const said: Command[] = [];
    return { b, said, w: new Winder((c) => said.push(c)), heard: () => step(b, said.splice(0)) };
  };

  it("is there with its first notch from the press, before the rules have heard of it, and stays till they have sent it", () => {
    const { b, w, heard } = start();
    w.down("pawn", 1, 1000, 0, 0, true);
    expect(inHand(b, w, 1000)).toEqual({ piece: "pawn", notches: 1 });
    for (let i = 0; i < 9; i++) heard();
    expect(inHand(b, w, 1450)).toEqual({ piece: "pawn", notches: 3 });
    w.up(1, 1460);
    expect(inHand(b, w, 1476), "gone from the hand and not yet on the board").toEqual({ piece: "pawn", notches: 3, gone: 16 });
    heard();
    expect(b.units.map((u) => u.kind)).toEqual(["pawn"]);
  });

  it("isn't there for a swipe of the tray, a piece the bar can't pay for, or one slid off", () => {
    const { b, w } = start();
    w.down("pawn", 1, 0);
    expect(inHand(b, w, 10)).toBeNull();
    w.frame(HOLD_MS);
    expect(inHand(b, w, HOLD_MS)).not.toBeNull();
    w.drop();
    expect(inHand(b, w, HOLD_MS + 1)).toBeNull();
    b.sides[0].bar = 100;
    w.down("queen", 1, 200, 0, 0, true);
    expect(inHand(b, w, 200)).toBeNull();
  });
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
      for (const m of meetings.after(b)) told.push(b.tick), expect([m.a, m.b, m.weight]).toEqual([rook.id, pawn.id, 1]);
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
        const s = stanceOf(kind, went, 0);
        expect(s.up).toBeGreaterThanOrEqual(0);
        expect(Math.abs(s.side) + s.up).toBeLessThan(0.2);
        expect(s.tall).toBeGreaterThan(0.8);
        expect(s.tall).toBeLessThan(1.1);
      }
  });
  it("tired, it steps lower and sags", () => {
    const [fresh, tired] = [stanceOf("pawn", 0.115, 0), stanceOf("pawn", 0.115, 1)];
    expect(tired.up).toBeLessThan(fresh.up / 2);
    expect(tired.tall).toBeLessThan(fresh.tall - 0.05);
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
