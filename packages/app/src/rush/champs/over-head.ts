import type { Side } from "@chessroyale/chess/rush";

/** A champion's two bars over his head, for draw.ts: his life in his side's color, and his ult in violet under it, white while it's full and waits. */
const LIFE = ["#58c46a", "#e2574c"] as const;
const ULT = "#a78bff";

export interface OverHead {
  side: Side;
  /** 0 to 1. */
  life: number;
  ult: number;
  /** The middle of the bars' top edge, and a square of the board, both in the context's own px. */
  x: number;
  y: number;
  sq: number;
}

export function drawOverHead(g: CanvasRenderingContext2D, { side, life, ult, x, y, sq }: OverHead): void {
  const part = (v: number) => Math.max(0, Math.min(1, v));
  const [w, tall, thin] = [Math.round(sq * 1.05), Math.max(4, Math.round(sq * 0.09)), Math.max(3, Math.round(sq * 0.07))];
  const left = Math.round(x - w / 2);
  const top = Math.round(y);
  g.fillStyle = "#17130e";
  g.fillRect(left - 1, top - 1, w + 2, tall + thin + 3);
  g.fillStyle = LIFE[side];
  g.fillRect(left, top, Math.round(w * part(life)), tall);
  g.fillStyle = ult >= 1 ? "#fff" : ULT;
  g.fillRect(left, top + tall + 1, Math.round(w * part(ult)), thin);
}
