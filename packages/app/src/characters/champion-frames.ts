/**
 * A champion's animations on the God King's beats (champions.ts): the same frames, each for the same time with the same cue
 * and shudder, so every timing in a battle holds whoever is on. The champion draws each from what the King does in it.
 */
import { GOD_KING, kingBeat, type GodKingAnim, type KingBeat } from "./god-king.ts";
import type { Anim, Frame } from "./sprite.ts";

/** Deterministic noise (no trig, so every browser draws the same pixels). */
export function hash(a: number, b: number): number {
  let h = Math.imul(a + 7, 374761393) ^ Math.imul(b + 13, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * One of the King's animations, its frames drawn by `draw` (from the King's pose there and the frame's number), made as first read.
 * `split`: how many pictures the champion shows in the King's frame `i` (1 unless given), for a quicker move inside the same time:
 * `k` is the picture's number in it. The cue stays on the first.
 */
export function likeKing(name: GodKingAnim, draw: (beat: KingBeat, i: number, k: number) => Omit<Frame, "ms" | "cue">, split: (i: number) => number = () => 1): Anim {
  // (The King's Last Stand is made for the banners' length now, so it's read each time: a new one is drawn anew.)
  const made = new WeakMap<Anim["frames"], Anim["frames"]>();
  return {
    get loop() {
      return GOD_KING.anims[name]!.loop;
    },
    get frames() {
      const his = GOD_KING.anims[name]!.frames;
      let ours = made.get(his);
      if (!ours) {
        ours = his.flatMap((f, i) => {
          const n = split(i);
          const each = Math.floor(f.ms / n);
          return Array.from({ length: n }, (_, k) => ({
            ms: k < n - 1 ? each : f.ms - each * (n - 1),
            ...(f.cue && !k ? { cue: f.cue } : {}),
            ...(f.shake ? { shake: f.shake } : {}),
            ...draw(kingBeat(f), i, k),
          }));
        });
        made.set(his, ours);
      }
      return ours;
    },
  };
}
