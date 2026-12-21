/**
 * A champion's animations on the God King's beats (champions.ts): the same frames, each for the same time with the same cue
 * and shudder, so every timing in a battle holds whoever is on. The champion draws each from what the King does in it.
 */
import { GOD_KING, kingBeat, type GodKingAnim, type KingBeat } from "./god-king.ts";
import type { Anim, Frame } from "./sprite.ts";

/** One of the King's animations, its frames drawn by `draw` (from the King's pose there and the frame's number), made as first read. */
export function likeKing(name: GodKingAnim, draw: (beat: KingBeat, i: number) => Omit<Frame, "ms" | "cue">): Anim {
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
        ours = his.map((f, i) => ({ ms: f.ms, ...(f.cue ? { cue: f.cue } : {}), ...(f.shake ? { shake: f.shake } : {}), ...draw(kingBeat(f), i) }));
        made.set(his, ours);
      }
      return ours;
    },
  };
}
