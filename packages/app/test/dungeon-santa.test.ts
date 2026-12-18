import { describe, expect, it } from "vitest";
import { KING_ATTACK, KING_ATTACKERS, kingAttackHits } from "@chessroyale/chess";
import { BOSS_ROSTER, isMinion, isPlayable } from "@chessroyale/core";
import { pickLine, type Beat } from "../src/characters/boss-beats.ts";
import { BOSS_KITS } from "../src/characters/kits.ts";
import { EFFECTS } from "../src/characters/power-art.ts";
import { SANTA, SANTA_ATTACK, SANTA_PORTRAIT } from "../src/characters/santa.ts";
import { animLength, frameKeys, renderFrame, type Anim, type Frame } from "../src/characters/sprite.ts";
import { KING_MIDDLE } from "../src/components/KingAttack.tsx";
import { SANTA_CHANCE, SANTA_GOODBYES, SANTA_LINES } from "../src/dungeon/holiday/santa-lines.ts";

// Santa, the holiday dungeon's boss, as a plain boss (Eric's brief, Dec 17: "until a power is described he plays without it"; the
// director, Dec 18: his character first, on the path a boss with no powers takes). The shared checks (his face toward the king, his
// place at all 64 squares, his effect his own, his lines' fit in the bar) walk every kit in their own files; these are his own.

const kit = BOSS_KITS.Santa!;
const starts = (a: Anim) => {
  let t = 0;
  return a.frames.map((f) => {
    const s = t;
    t += f.ms;
    return s;
  });
};

describe("Santa on the roster", () => {
  const boss = BOSS_ROSTER.find((b) => b.id === "santa")!;
  it("is met only where the dungeon asks for him by id, with no powers yet, and is on the server's list of attackers", () => {
    expect(boss).toMatchObject({ name: "Santa", kit: "Santa", powers: null });
    expect(isMinion(boss)).toBe(true);
    expect(isPlayable(boss)).toBe(false);
    expect(KING_ATTACKERS).toContain("santa");
    // (His figure by his roster id: an admin's test link and the browser checks open him by it.)
    expect(kit.ch.id).toBe(boss.id);
  });
});

describe("Santa's figure", () => {
  it("has every animation a boss battle plays, each made on first use, the loops looping and the rest playing once", () => {
    const loops = ["idle", "thinking", "smug", "rattled", "victory"];
    const once = ["entrance", "move", "capture", "hurt", "check", "defeat"];
    expect(Object.keys(SANTA.anims).sort()).toEqual([...loops, ...once].sort());
    for (const n of loops) expect(SANTA.anims[n]!.loop, n).toBe(true);
    for (const n of once) expect(SANTA.anims[n]!.loop, n).toBe(false);
    // (The kit's own moment plays an animation he has.)
    for (const a of Object.values(kit.anims ?? {})) expect(SANTA.anims[a as string]).toBeDefined();
    // (A second read gives the same frames: nothing is drawn again.)
    expect(SANTA.anims.idle!.frames).toBe(SANTA.anims.idle!.frames);
    expect(SANTA.boss).toBe(true);
  });

  it("never touches his frame's edge, and every pixel and speck is in his palette", () => {
    for (const [name, a] of Object.entries(SANTA.anims))
      a.frames.forEach((f, i) => {
        const keys = frameKeys(SANTA, f);
        const edge = [...keys[0]!, ...keys[SANTA.h - 1]!, ...keys.map((r) => r[0]), ...keys.map((r) => r[SANTA.w - 1])];
        expect(edge.filter(Boolean), `${name} ${i + 1}`).toEqual([]);
        for (const [, , k] of f.specks ?? []) expect(SANTA.palette[k], `${name} speck ${k}`).toBeDefined();
      });
  });

  it("wears a plain black crown on his gold buckle, only its top (Eric, Dec 18), in every frame", () => {
    const gold = [SANTA.palette.g, SANTA.palette.G];
    const hex = (d: Uint8ClampedArray | Uint8Array, i: number) => `#${[d[i], d[i + 1], d[i + 2]].map((v) => v!.toString(16).padStart(2, "0")).join("")}`;
    for (const [name, a] of Object.entries(SANTA.anims))
      a.frames.forEach((f, n) => {
        const { w, h, data } = renderFrame(SANTA, f);
        // The crown: a black row ten wide with gold either side of it (its band), and its three points two rows above.
        let found = false;
        for (let y = 2; y < h && !found; y++)
          for (let x = 1; x + 10 < w && !found; x++) {
            const row = (yy: number, x0: number, x1: number) => Array.from({ length: x1 - x0 + 1 }, (_, i) => hex(data, (yy * w + x0 + i) * 4));
            if (!row(y, x, x + 9).every((c) => c === SANTA.palette.b)) continue;
            if (!gold.includes(hex(data, (y * w + x - 1) * 4)) || !gold.includes(hex(data, (y * w + x + 10) * 4))) continue;
            const top = row(y - 3, x, x + 9).map((c) => (c === SANTA.palette.b ? "b" : gold.includes(c) ? "." : "?")).join("");
            found = top === "b...bb...b";
          }
        expect(found, `${name} ${n + 1}`).toBe(true);
      });
  });

  it("his defeat ends slumped and holds, and his portrait shows his face", () => {
    const last = SANTA.anims.defeat!.frames.at(-1)!;
    expect(last.ms).toBeGreaterThanOrEqual(600);
    const p = kit.portrait!;
    expect(p).toMatchObject({ ...SANTA_PORTRAIT, anim: "idle", frame: 0 });
    const keys = frameKeys(SANTA, SANTA.anims.idle!.frames[0]!);
    const inside = new Set<string>();
    for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) if (keys[y]![x]) inside.add(keys[y]![x]!);
    // (His eyes, his nose, his beard and his hat's red.)
    for (const k of ["x", "n", "W", "R"]) expect(inside.has(k), k).toBe(true);
    expect(p.x >= 0 && p.y >= 0 && p.x + p.w <= SANTA.w && p.y + p.h <= SANTA.h).toBe(true);
  });
});

describe("Santa's lines", () => {
  it("has at least three for every moment of a battle, none said twice, none another boss's", () => {
    const beats = ["entrance", "move", "capture", "check", "hurt", "thinking", "smug", "rattled", "defeat", "victory", "strike", "kingAttack"] as const;
    for (const b of beats satisfies readonly Beat[]) {
      // (The battle's own picker finds one of his.)
      expect(SANTA_LINES[b]).toContain(pickLine({ lines: kit.lines, chance: { [b]: 1 } }, b, "a match"));
      const lines = SANTA_LINES[b]!;
      expect(lines.length, b).toBeGreaterThanOrEqual(3);
      expect(new Set(lines).size, b).toBe(lines.length);
      expect(SANTA_CHANCE[b], b).toBeGreaterThan(0);
      for (const [other, k] of Object.entries(BOSS_KITS)) if (other !== "Santa") for (const l of lines) expect(k.lines[b] ?? [], `${other} ${b}`).not.toContain(l);
    }
    expect(kit.lines).toBe(SANTA_LINES);
    // (No power yet, so no power or ultimate lines: each comes with its power.)
    expect(Object.keys(SANTA_LINES).sort()).toEqual([...beats].sort());
    expect(SANTA_CHANCE.entrance).toBe(1);
    expect(SANTA_CHANCE.defeat).toBe(1);
    expect(SANTA_CHANCE.kingAttack).toBe(1);
  });

  it("says goodbye in under 60 characters", () => {
    expect(SANTA_GOODBYES.santa!.length).toBeGreaterThanOrEqual(3);
    for (const l of SANTA_GOODBYES.santa!) expect(l.length).toBeLessThan(60);
  });
});

describe("Santa attacks a king", () => {
  const ka = kit.kingAttack!;
  const anim = ka.ch.anims[ka.anim]!;
  /** How far right of his feet a frame's pixels go, in squares (`body`: his figure only, without the present in the air). */
  const reach = (f: Frame, body = false): number => {
    let most = -Infinity;
    frameKeys(ka.ch, body ? { ...f, specks: [] } : f).forEach((row, y) =>
      row.forEach((k, x) => {
        if (k && y <= ka.ch.foot[1]) most = Math.max(most, (x - ka.ch.foot[0]) / ka.perSquare);
      }),
    );
    return most;
  };

  it("is his own figure: the same parts, palette and look, nothing redrawn, in a wider and taller frame", () => {
    expect(ka.ch).toBe(SANTA_ATTACK);
    expect(ka.ch.parts).toBe(kit.ch.parts);
    expect(ka.ch.palette).toBe(kit.ch.palette);
    expect(ka.ch.w).toBeGreaterThan(kit.ch.w);
    expect(ka.ch.h).toBeGreaterThan(kit.ch.h);
    expect(ka.ch.id).toBe("santa-attack");
    expect(ka.ch.anims.idle!.frames).toHaveLength(1);
  });

  it("is on the shared beats: empty first and last, landed by landAt, a throw on each of the ten lashes, gone at the end", () => {
    expect(anim.loop).toBe(false);
    expect(animLength(anim)).toBe(KING_ATTACK.ms);
    expect(anim.frames[0]!.layers).toEqual([]);
    expect(anim.frames.at(-1)!.layers).toEqual([]);
    const s = starts(anim);
    for (const t of [KING_ATTACK.landAt, ...kingAttackHits(), KING_ATTACK.leaveAt]) expect(s, `a frame starts at ${t}`).toContain(t);
    // (Silent, like the rest of him: his sounds come in their own change.)
    expect(anim.frames.filter((f) => f.cue)).toEqual([]);
    expect(ka.sounds).toBeUndefined();
  });

  it("never touches his frame's edge, and every speck is in his palette", () => {
    anim.frames.forEach((f, i) => {
      const keys = frameKeys(ka.ch, f);
      const edge = [...keys[0]!, ...keys[ka.ch.h - 1]!, ...keys.map((r) => r[0]), ...keys.map((r) => r[ka.ch.w - 1])];
      expect(edge.filter(Boolean), `frame ${i + 1}`).toEqual([]);
      for (const [, , k] of f.specks ?? []) expect(ka.ch.palette[k], `speck ${k}`).toBeDefined();
    });
  });

  it("stays clear of the king: only his present reaches it, on its square, one at every hit", () => {
    const s = starts(anim);
    const hits = anim.frames.filter((_, i) => kingAttackHits().includes(s[i]!));
    expect(hits).toHaveLength(KING_ATTACK.lashes);
    for (const f of hits) {
      // Past the king's middle, and inside its square.
      expect(reach(f)).toBeGreaterThan(ka.stand);
      expect(reach(f)).toBeLessThan(ka.stand + 0.5);
      expect(f.specks!.length).toBeGreaterThan(20);
    }
    // (His figure and his bag never come onto the king's middle, landed.)
    const landed = anim.frames.filter((f, i) => f.layers.length && s[i]! >= KING_ATTACK.landAt - 110 && s[i]! <= KING_ATTACK.leaveAt);
    expect(landed.length).toBeGreaterThan(KING_ATTACK.lashes);
    for (const f of landed) expect(reach(f, true)).toBeLessThan(ka.stand - KING_MIDDLE);
  });

  it("hits the king's square with his own small effect, from his side, high then low, each about 200 ms and ending empty", () => {
    expect(ka.hit("e1", 0, "L", 7)).toEqual({ square: "e1", name: "giftHit", anim: "hitHL", since: 7 });
    expect(ka.hit("a3", 1, "R", 7).anim).toBe("hitLR");
    const fx = EFFECTS.giftHit;
    expect(fx.covers).toBe("square");
    expect(fx.ch.id).toBe("santa-gift-hit");
    for (let i = 0; i < KING_ATTACK.lashes; i++)
      for (const side of ["L", "R"] as const) {
        const a = fx.ch.anims[ka.hit("e1", i, side, 0).anim!]!;
        expect(a.loop).toBe(false);
        expect(animLength(a)).toBeLessThanOrEqual(KING_ATTACK.lashEveryMs + 50);
        expect(a.frames.at(-1)!.specks ?? []).toEqual([]);
        for (const fr of a.frames) {
          expect(fr.layers).toEqual([]);
          for (const [x, y, k] of fr.specks ?? []) {
            expect(x >= 1 && x <= 30 && y >= 1 && y <= 30, `(${x}, ${y})`).toBe(true);
            expect(fx.ch.palette[k], `key ${k}`).toBeDefined();
          }
        }
        // (Something to see in each of its three steps.)
        for (const fr of a.frames.slice(0, 3)) expect(fr.specks!.length).toBeGreaterThanOrEqual(5);
      }
  });
});
