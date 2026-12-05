import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AUTOCHESS, mulberry32 } from "@chessroyale/core";
import { bez, firers, particleCounts, particleFrames, planHits, splitDamage, type FireKind, type Pt } from "../src/autochess/hit.ts";

// The key sizes (Eric, Dec 4): read from scripts/key-sizes.mjs, the one list, so a size added there is checked here too.
const KEY_SIZES = [...readFileSync(new URL("../../../scripts/key-sizes.mjs", import.meta.url), "utf8").matchAll(/name: "([^"]+)", width: (\d+), height: (\d+)/g)].map((m) => ({ name: m[1]!, w: Number(m[2]), h: Number(m[3]) }));

const V = AUTOCHESS.hit.values;
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe("auto chess: the round's damage split across the winner's pieces (Dec 5)", () => {
  it("adds up to the damage, by value, whole numbers", () => {
    // 6 HP over a queen (9), a rook (5) and a pawn (1), 15 in all: 3.6, 2, 0.4 → 4, 2, 0, then the pawn gets 1 from the queen (damage ≥ pieces).
    expect(splitDamage(["q", "r", "p"], 6)).toEqual([3, 2, 1]);
    expect(splitDamage(["n", "b"], 3)).toEqual([2, 1]);
    expect(splitDamage(["p", "p", "p"], 3)).toEqual([1, 1, 1]);
    expect(splitDamage(["r", "p"], 7)).toEqual([6, 1]);
    const rng = mulberry32(7);
    const kinds: FireKind[] = ["p", "n", "b", "r", "q"];
    for (let i = 0; i < 4000; i++) {
      const n = 1 + Math.floor(rng() * 12);
      const ks = Array.from({ length: n }, () => kinds[Math.floor(rng() * 5)]!);
      const damage = 1 + Math.floor(rng() * 16);
      const s = splitDamage(ks, damage);
      expect(sum(s), `${ks} ${damage}`).toBe(damage);
      expect(s.every((x) => Number.isInteger(x) && x >= 0)).toBe(true);
      // A dearer piece never gets less than a cheaper one.
      for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (V[ks[a]!] > V[ks[b]!]) expect(s[a]!, `${ks} ${damage}: ${s}`).toBeGreaterThanOrEqual(s[b]!);
      // Every piece at least 1 when the damage is at least the number of pieces.
      if (damage >= n) expect(Math.min(...s), `${ks} ${damage}: ${s}`).toBeGreaterThanOrEqual(1);
    }
  });

  it("edge cases: one piece takes it all, the king alone takes it all, less damage than pieces leaves the cheapest at 0", () => {
    expect(splitDamage(["p"], 5)).toEqual([5]);
    expect(splitDamage(["k"], 3)).toEqual([3]);
    // 2 HP over a rook and three pawns (8 in all: 1.25 for the rook, 0.25 a pawn): the rook takes both, the pawns 0 (they still fire, with no number).
    expect(splitDamage(["p", "r", "p", "p"], 2)).toEqual([0, 2, 0, 0]);
    // 3 HP over four pawns: three get 1, the last 0.
    expect(splitDamage(["p", "p", "p", "p"], 3)).toEqual([1, 1, 1, 0]);
    expect(splitDamage([], 3)).toEqual([]);
  });

  it("the pieces that fire: the winner's pieces but the king, or the king when it stands alone", () => {
    expect(firers("4k3/8/8/8/8/8/1P6/R3K3 w - - 0 1", "w")).toEqual([
      { square: "b2", kind: "p" },
      { square: "a1", kind: "r" },
    ]);
    expect(firers("4k3/8/8/8/8/8/1P6/R3K3 w - - 0 1", "b")).toEqual([{ square: "e8", kind: "k" }]);
    expect(firers("8/8/8/8/8/8/8/8 w - - 0 1", "b")).toEqual([]);
  });

  it("particles: about 5 a HP, at least 3 a piece (also with no share), at most 14, at most 60 in all", () => {
    expect(particleCounts([1, 0, 2])).toEqual([5, 3, 10]);
    expect(particleCounts([9])).toEqual([14]);
    const many = particleCounts(Array.from({ length: 12 }, () => 2));
    expect(sum(many)).toBeLessThanOrEqual(AUTOCHESS.hit.maxAll);
    expect(Math.min(...many)).toBeGreaterThanOrEqual(1);
  });
});

describe("auto chess: the particles' paths (Dec 5)", () => {
  it("lands the closest piece first and the others after it, each burst together, all within about 2 s", () => {
    const groups = planHits({
      pieces: [
        { kind: "r", at: { x: 50, y: 300 } },
        { kind: "p", at: { x: 300, y: 600 } },
        { kind: "n", at: { x: 150, y: 450 } },
      ],
      target: { x: 100, y: 780 },
      damage: 5,
      cell: 46,
      win: { w: 390, h: 844 },
      rng: mulberry32(3),
    });
    expect(groups.map((g) => g.piece)).toEqual([1, 2, 0]);
    expect(sum(groups.map((g) => g.share))).toBe(5);
    for (let i = 1; i < groups.length; i++) expect(groups[i]!.at).toBeGreaterThan(groups[i - 1]!.at);
    for (const g of groups) {
      for (const p of g.particles) {
        const land = p.delay + p.lob + p.hang + p.dart;
        expect(land).toBeGreaterThanOrEqual(g.at - 1);
        expect(land).toBeLessThanOrEqual(g.at + AUTOCHESS.hit.landMs + 1);
        expect(land).toBeLessThan(2000);
      }
    }
  });

  it("launches toward the pawn's side: a piece left of the pawn lobs out to its right, one right of it to its left", () => {
    const win = { w: 1366, h: 768 };
    for (const [from, to, sign] of [
      [{ x: 400, y: 400 }, { x: 900, y: 120 }, 1],
      [{ x: 900, y: 400 }, { x: 400, y: 700 }, -1],
    ] as const) {
      const g = planHits({ pieces: [{ kind: "q", at: from }], target: to, damage: 4, cell: 60, win, rng: mulberry32(11) })[0]!;
      for (const p of g.particles) {
        expect(Math.sign(p.p1.x - from.x)).toBe(sign);
        expect(p.q.y).toBeLessThan(from.y);
      }
    }
  });

  it("every particle's whole path stays inside the window at every key size, for pieces and pawns anywhere on it, edges included", () => {
    expect(KEY_SIZES.length).toBeGreaterThanOrEqual(8);
    const rng = mulberry32(42);
    const out: string[] = [];
    let checked = 0;
    const inside = (where: string, x: number, y: number, r: number, w: number, h: number, m: number) => {
      checked++;
      if (x - r < m || y - r < m || x + r > w - m || y + r > h - m) out.push(`${where}: (${x.toFixed(1)}, ${y.toFixed(1)}) r ${r}`);
    };
    for (const s of KEY_SIZES) {
      const win = { w: s.w, h: s.h };
      // A board square as the screens draw it (the board is at most the window's width or height less its rows).
      const cell = Math.min(s.w, s.h * 0.6) / 8;
      const xs = [cell / 2, s.w * 0.25, s.w / 2, s.w * 0.75, s.w - cell / 2];
      const ys = [cell / 2, s.h * 0.2, s.h / 2, s.h * 0.8, s.h - cell / 2];
      const spots: Pt[] = xs.flatMap((x) => ys.map((y) => ({ x, y })));
      for (const target of spots) {
        const pieces = spots.filter((_, i) => i % 3 === 0).map((at) => ({ kind: "r" as FireKind, at }));
        for (const g of planHits({ pieces, target, damage: 9, cell, win, rng })) {
          for (const p of g.particles) {
            const where = `${s.name} ${s.w}x${s.h}, piece ${p.from.x},${p.from.y} to ${target.x},${target.y}`;
            const r = p.size / 2;
            for (let i = 0; i <= 40; i++) {
              const pt = bez(p.from, p.q, p.p1, i / 40);
              inside(where, pt.x, pt.y, r, s.w, s.h, 2);
            }
            for (let i = 0; i <= 10; i++) inside(where, p.p1.x + ((p.p2.x - p.p1.x) * i) / 10, p.p1.y + ((p.p2.y - p.p1.y) * i) / 10, r, s.w, s.h, 2);
            for (let i = 0; i <= 20; i++) inside(where, p.p2.x + ((p.to.x - p.p2.x) * i) / 20, p.p2.y + ((p.to.y - p.p2.y) * i) / 20, r, s.w, s.h, 2);
            // The keyframes say the same path (each the particle's top-left corner): every one inside the window too.
            for (const f of particleFrames(p, { x: 0, y: 0 }).frames) {
              const [x, y] = String(f.transform).match(/-?[\d.]+/g)!.map(Number);
              inside(`${where}, keyframe`, x! + r, y! + r, r, s.w, s.h, 0);
            }
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(100_000);
    expect(out.slice(0, 5)).toEqual([]);
  });
});
