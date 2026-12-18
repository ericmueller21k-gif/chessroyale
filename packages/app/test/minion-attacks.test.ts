import { describe, expect, it } from "vitest";
import { KING_ATTACK, KING_ATTACKERS, kingAttackHits } from "@chessroyale/chess";
import { BOSS_ROSTER } from "@chessroyale/core";
import { BOSS_KITS } from "../src/characters/kits.ts";
import { EFFECTS } from "../src/characters/power-art.ts";
import { animLength, frameKeys, type Anim, type Frame } from "../src/characters/sprite.ts";
import { KING_MIDDLE } from "../src/components/KingAttack.tsx";

// The holiday dungeon's minions' attacks on a king (the director, Dec 18: each its own, from its existing poses on the shared beats,
// with one small hit effect each), and its mini boss's, the Abominable Snowman's, in the same form. The shared checks (its face toward the king, its place at all 64 squares, its effect its own) walk
// every kit in king-attack.test.ts; these are the minions' own.

const MINIONS = [
  { name: "Gingerbread Man", effect: "crumbHit", touches: true },
  { name: "Little Snowman", effect: "snowHit", touches: false },
  { name: "Little Reindeer", effect: "hoofHit", touches: true },
  // (The dungeon's mini boss, a minion in a match: his fists on the king, his own powder-snow thump.)
  { name: "Abominable Snowman", effect: "thumpHit", touches: true },
] as const;

const starts = (a: Anim) => {
  let t = 0;
  return a.frames.map((f) => {
    const s = t;
    t += f.ms;
    return s;
  });
};
/** How far right of his feet a frame's pixels go, in squares (`body`: his figure only, without his snowball). */
function reach(name: string, f: Frame, body = false): number {
  const ka = BOSS_KITS[name]!.kingAttack!;
  let most = -Infinity;
  frameKeys(ka.ch, body ? { ...f, specks: [] } : f).forEach((row, y) =>
    row.forEach((k, x) => {
      if (k && y <= ka.ch.foot[1]) most = Math.max(most, (x - ka.ch.foot[0]) / ka.perSquare);
    }),
  );
  return most;
}

describe("the holiday dungeon's minions attack a king", () => {
  it("each is on the roster as a minion, with a kit, and on the server's list (it waits for the attack at a minion's mate)", () => {
    for (const m of MINIONS) {
      const boss = BOSS_ROSTER.find((b) => b.kit === m.name)!;
      expect(boss.minion).toBe(true);
      expect(KING_ATTACKERS).toContain(boss.id);
    }
  });

  for (const m of MINIONS)
    describe(m.name, () => {
      const kit = BOSS_KITS[m.name]!;
      const ka = kit.kingAttack!;
      const anim = ka.ch.anims[ka.anim]!;

      it("is his own figure: the same parts, palette and look, nothing redrawn, in a wider frame", () => {
        expect(ka.ch.parts).toBe(kit.ch.parts);
        expect(ka.ch.palette).toBe(kit.ch.palette);
        expect(ka.ch.w).toBeGreaterThan(kit.ch.w);
        expect(ka.ch.id).toBe(`${kit.ch.id}-attack`);
        // (A still for the preview.)
        expect(ka.ch.anims.idle!.frames).toHaveLength(1);
      });

      it("is on the shared beats: empty first and last, landed by landAt, a hit frame on each of the ten lashes, gone at the end", () => {
        expect(anim.loop).toBe(false);
        expect(animLength(anim)).toBe(KING_ATTACK.ms);
        expect(anim.frames[0]!.layers).toEqual([]);
        expect(anim.frames.at(-1)!.layers).toEqual([]);
        const s = starts(anim);
        for (const t of [KING_ATTACK.landAt, ...kingAttackHits(), KING_ATTACK.leaveAt]) expect(s, `a frame starts at ${t}`).toContain(t);
        // (Silent, like the rest of him: his sounds come later.)
        expect(anim.frames.filter((f) => f.cue)).toEqual([]);
        expect(ka.sounds).toBeUndefined();
      });

      it("never touches his frame's edge", () => {
        anim.frames.forEach((f, i) => {
          const keys = frameKeys(ka.ch, f);
          const edge = [...keys[0]!, ...keys[ka.ch.h - 1]!, ...keys.map((r) => r[0]), ...keys.map((r) => r[ka.ch.w - 1])];
          expect(edge.filter(Boolean), `frame ${i + 1}`).toEqual([]);
        });
      });

      it(m.touches ? "reaches the king at every hit and steps back between" : "stays clear of the king: only his snowball reaches it, on its square", () => {
        const s = starts(anim);
        const hits = anim.frames.filter((_, i) => kingAttackHits().includes(s[i]!));
        const between = anim.frames.filter((_, i) => s[i]! > KING_ATTACK.lashAt && s[i]! < KING_ATTACK.leaveAt - 200 && !kingAttackHits().includes(s[i]!));
        for (const f of hits) {
          // Past the king's middle, and inside its square.
          expect(reach(m.name, f)).toBeGreaterThan(ka.stand);
          expect(reach(m.name, f)).toBeLessThan(ka.stand + 0.5);
          if (m.touches) expect(reach(m.name, f, true)).toBe(reach(m.name, f));
          else expect(f.specks!.length).toBeGreaterThan(0);
        }
        // (The little snowman's figure never comes onto the king's middle; the others are off it again after each hit.)
        const figure = m.touches ? between : anim.frames.filter((f) => f.layers.length);
        expect(figure.length).toBeGreaterThan(0);
        if (m.touches) for (const f of figure) expect(reach(m.name, f, true)).toBeLessThan(ka.stand);
        else for (const f of figure) expect(reach(m.name, f, true)).toBeLessThan(ka.stand - KING_MIDDLE);
      });

      it("hits the king's square with his own small effect, from his side, high then low, each about 200 ms and ending empty", () => {
        expect(ka.hit("e1", 0, "L", 7)).toEqual({ square: "e1", name: m.effect, anim: "hitHL", since: 7 });
        expect(ka.hit("a3", 1, "R", 7).anim).toBe("hitLR");
        const fx = EFFECTS[m.effect];
        expect(fx.covers).toBe("square");
        for (let i = 0; i < KING_ATTACK.lashes; i++)
          for (const side of ["L", "R"] as const) {
            const a = fx.ch.anims[ka.hit("e1", i, side, 0).anim!]!;
            expect(a.loop).toBe(false);
            expect(animLength(a)).toBeLessThanOrEqual(KING_ATTACK.lashEveryMs + 50);
            expect(a.frames.at(-1)!.specks ?? []).toEqual([]);
            for (const fr of a.frames) {
              expect(fr.layers).toEqual([]);
              for (const [x, y, k] of fr.specks ?? []) {
                expect(x >= 1 && x <= 30 && y >= 1 && y <= 30, `${m.effect} (${x}, ${y})`).toBe(true);
                expect(fx.ch.palette[k], `${m.effect} key ${k}`).toBeDefined();
              }
            }
            // (Something to see in each of its three steps.)
            for (const fr of a.frames.slice(0, 3)) expect(fr.specks!.length).toBeGreaterThanOrEqual(5);
          }
      });

      it("says one of three lines of his own as he lands, every time", () => {
        const lines = kit.lines.kingAttack!;
        expect(lines.length).toBeGreaterThanOrEqual(3);
        expect(new Set(lines).size).toBe(lines.length);
        // (His own: no other boss or minion says them.)
        for (const [other, k] of Object.entries(BOSS_KITS)) if (other !== m.name) for (const l of lines) expect(k.lines.kingAttack ?? [], other).not.toContain(l);
        expect(kit.chance.kingAttack).toBe(1);
      });
    });
});
