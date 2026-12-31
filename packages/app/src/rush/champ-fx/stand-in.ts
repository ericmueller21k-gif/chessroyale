/** What a champion's part looks like while he has no drawing for it: plain shapes in his side's color, so what happens can still be seen. */
import { EDGE, along, easeOut, mix } from "./stamp.ts";
import { BODY, CHEST, type Look } from "./types.ts";

export const STAND_IN: Required<Omit<Look, "worn">> = {
  touch: {
    ms: 500,
    draw({ ctx, sq, ms, side }, from, to) {
      ctx.strokeStyle = ctx.fillStyle = EDGE[side];
      ctx.lineWidth = Math.max(2, sq * 0.08);
      const t = along(ms, 0, 160);
      for (const p of to) {
        const [x, y] = [mix(from.x, p.x, t), mix(from.y + sq * CHEST, p.y + sq * BODY, t)];
        ctx.beginPath();
        if (t < 1) ctx.arc(x, y, sq * 0.14, 0, 7), ctx.fill();
        else ctx.arc(x, y, sq * (0.2 + 0.35 * easeOut(along(ms, 160, 500))), 0, 7), ctx.stroke();
      }
    },
  },
  shot({ ctx, sq, side }, at) {
    ctx.fillStyle = EDGE[side];
    ctx.fillRect(at.x - sq * 0.1, at.y - sq * 0.3, sq * 0.2, sq * 0.6);
  },
  field: {
    under: true,
    draw({ ctx, sq, side }, at, half, left) {
      ctx.fillStyle = `${EDGE[side]}55`;
      ctx.fillRect(at.x - half.w, at.y - half.h, half.w * 2, half.h * 2);
      ctx.fillStyle = EDGE[side];
      ctx.fillRect(at.x - half.w, at.y + half.h - sq * 0.08, half.w * 2 * left, sq * 0.08);
    },
  },
  wall({ ctx, sq, side }, at, width, life) {
    ctx.fillStyle = "#6b3b1e";
    ctx.fillRect(at.x, at.y - sq * 0.5, width, sq * 0.7);
    ctx.fillStyle = EDGE[side];
    ctx.fillRect(at.x, at.y - sq * 0.5, width * life, sq * 0.14);
  },
  end: {
    ms: 300,
    draw({ ctx, sq, ms, side }, at) {
      ctx.strokeStyle = EDGE[side];
      ctx.lineWidth = Math.max(2, sq * 0.08);
      ctx.beginPath();
      ctx.arc(at.x, at.y, sq * (0.2 + 0.6 * easeOut(ms / 300)), 0, 7);
      ctx.stroke();
    },
  },
};
