import type { Side, UnitKind } from "@chessroyale/chess/rush";
import bb from "../board/pieces/hunchess/bb.svg";
import bk from "../board/pieces/hunchess/bk.svg";
import bn from "../board/pieces/hunchess/bn.svg";
import bp from "../board/pieces/hunchess/bp.svg";
import bq from "../board/pieces/hunchess/bq.svg";
import br from "../board/pieces/hunchess/br.svg";
import wb from "../board/pieces/hunchess/wb.svg";
import wk from "../board/pieces/hunchess/wk.svg";
import wn from "../board/pieces/hunchess/wn.svg";
import wp from "../board/pieces/hunchess/wp.svg";
import wq from "../board/pieces/hunchess/wq.svg";
import wr from "../board/pieces/hunchess/wr.svg";

/** Rush's figures until its own come: our board's pieces, the ones chess doesn't have as a pawn with a sign on it. */
const ART: Record<string, [string, string]> = { pawn: [wp, bp], knight: [wn, bn], bishop: [wb, bb], rook: [wr, br], queen: [wq, bq], king: [wk, bk] };
const SIGN: Record<string, string> = { passer: "»", jester: "J", clock: "C", hand: "H", fork: "F", broker: "$" };

const images = new Map<string, HTMLImageElement>();
const drawn = new Map<string, HTMLCanvasElement>();

export async function loadFigures(): Promise<void> {
  await Promise.all(
    Object.values(ART).flat().map(async (src) => {
      if (images.has(src)) return;
      const img = new Image();
      img.src = src;
      await img.decode().catch(() => undefined);
      images.set(src, img);
    }),
  );
}

/** A figure `size` px of the screen across, drawn once and then only copied. */
export function figure(kind: UnitKind, side: Side, size: number): HTMLCanvasElement {
  const key = `${kind} ${side} ${size}`;
  let c = drawn.get(key);
  if (!c) {
    c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d")!;
    const img = images.get((ART[kind] ?? ART.pawn!)[side]);
    if (img) g.drawImage(img, 0, 0, size, size);
    const sign = SIGN[kind];
    if (sign) {
      g.fillStyle = side ? "#e8c35a" : "#8a4b12";
      g.beginPath();
      g.arc(size / 2, size * 0.62, size * 0.2, 0, 7);
      g.fill();
      g.fillStyle = side ? "#111" : "#fff";
      g.font = `900 ${Math.round(size * 0.3)}px Archivo, sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(sign, size / 2, size * 0.635);
    }
    drawn.set(key, c);
  }
  return c;
}
/** A window that changed size draws them again. */
export const forgetFigures = (): void => drawn.clear();
