/**
 * Birdie's Station's split-flap board on its back wall (Nov 23; shops/flap-board.ts, the board's box and stops: shops/birdie-art.ts
 * `birdieFlaps`), as part of his room's scene (shops.ts): each frame the board is moved on (drawing only the flaps that move) and its
 * canvas drawn over the art's board piece, smoothed from its own finer pixels. Moved out of ShopRoom.tsx's loop as it was, Dec 9.
 */
import { birdieFlaps } from "./birdie-art.ts";
import type { RoomKit } from "./room-kit.ts";
import type { RoomFx } from "./ShopRoom.tsx";

/** The board, made once a page as his room first shows: each visit its flaps go on from where they were. */
let flaps: ReturnType<typeof birdieFlaps> | null = null;

export function birdieFlapsFx(R: RoomKit): RoomFx {
  const fl = (flaps ??= birdieFlaps(performance.now()));
  const { g } = R;
  return {
    drawn: (u, x, y, s, now) => {
      if (u.name !== fl.piece) return;
      // (Its canvas drawn on again: sent to the GPU again, the engine's layer.)
      if (fl.board.tick(now)) R.touch(fl.board.canvas);
      g.imageSmoothingEnabled = true;
      g.drawImage(fl.board.canvas, x + fl.x * s, y + fl.y * s, fl.w * s, fl.h * s);
      g.imageSmoothingEnabled = false;
    },
    // (Tests) What the board says now: its title and its rows.
    hooks: { __shopFlaps: (): { title: string; rows: string[] } => fl.board.text() },
  };
}
