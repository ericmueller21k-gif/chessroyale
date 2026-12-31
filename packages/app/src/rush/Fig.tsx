import { useLayoutEffect, useRef } from "preact/hooks";
import type { PieceId } from "@chessroyale/chess/rush";
import { ART, drawFigure } from "./figures/index.ts";

/** A piece's figure, as big as its box (`.rb-fig`). `ready`: the pictures are made, or it waits. */
export function Fig({ piece, ready = true }: { piece: PieceId; ready?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = ref.current;
    if (!c || !ready) return;
    const draw = () => {
      const px = Math.round(Math.min(c.offsetWidth, c.offsetHeight) * Math.min(3, devicePixelRatio || 1));
      if (!px) return;
      c.width = c.height = px;
      // (Its face to us. No piece reaches more than 48 of the drawing's pixels over its feet or 8 under them, so 60 hold any of them whole with a little room.)
      const scale = px / 60;
      drawFigure(c.getContext("2d")!, { kind: piece, side: 0, state: "walk", t: 0, px: ART * scale, x: px / 2, y: 50 * scale, up: false, wind: 0 });
    };
    draw();
    const sized = new ResizeObserver(draw);
    sized.observe(c);
    return () => sized.disconnect();
  }, [piece, ready]);
  return <canvas ref={ref} class="rb-fig" aria-hidden="true" />;
}
