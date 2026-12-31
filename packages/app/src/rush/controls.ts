import type { Command, PieceId } from "@chessroyale/chess/rush";

/**
 * Holding a piece to wind it and letting go: the heart of Rush, for a finger, a mouse and a key alike. No DOM here, so a test can play it.
 *
 * A finger that lands on a tray that scrolls may be about to swipe it, so the wind starts HOLD_MS after it lands (the piece shows the press at once).
 * A tap shorter than that winds and sends together, one notch. Once it's winding, the tray no longer swipes, and only leaving the piece by
 * OFF_PX drops it: a thumb rolls while it holds.
 */
export const HOLD_MS = 90;
export const OFF_PX = 30;
/** A finger that moves this far sideways before the wind starts is swiping the tray. */
export const SWIPE_PX = 9;

export interface Press {
  piece: PieceId;
  /** The pointer's id, or the key's name. */
  by: number | string;
  at: number;
  x: number;
  y: number;
  winding: boolean;
}

export class Winder {
  press: Press | null = null;
  /** The last one let go, until the rules have sent it (or it's too long ago to matter): it's in your hand till then. */
  sent: { piece: PieceId; at: number } | null = null;
  constructor(private say: (c: Command) => void) {}

  /** `now`: it can't be a swipe (a mouse, a key, or a tray with nothing more to show), so it winds at once. */
  down(piece: PieceId, by: number | string, at: number, x = 0, y = 0, now = false): boolean {
    if (this.press) return false;
    this.press = { piece, by, at, x, y, winding: false };
    this.sent = null;
    if (now) this.start();
    return true;
  }

  private start(): void {
    this.press!.winding = true;
    this.say({ side: 0, do: "wind", piece: this.press!.piece });
  }

  /** Every frame: a press held long enough starts to wind. `ready`: nothing is winding and the bar has the piece's first notch, so one held
   *  since before the bar had it starts now. */
  frame(at: number, ready = false): void {
    const p = this.press;
    if (p && (p.winding ? ready : at - p.at >= HOLD_MS)) this.start();
  }

  /** `off`: how far outside the piece's box the pointer is (0 inside). */
  move(by: number | string, x: number, _y: number, off: number): void {
    const p = this.press;
    if (!p || p.by !== by) return;
    if (!p.winding) {
      if (Math.abs(x - p.x) > SWIPE_PX || off > 0) this.press = null;
    } else if (off > OFF_PX) this.drop();
  }

  up(by: number | string, at = 0): boolean {
    const p = this.press;
    if (!p || p.by !== by) return false;
    if (!p.winding) this.start();
    this.press = null;
    this.sent = { piece: p.piece, at };
    this.say({ side: 0, do: "send" });
    return true;
  }

  /** The browser took the pointer (a swipe, a call, another window), or the player let it go: nothing is sent. */
  drop(by?: number | string): void {
    const p = this.press;
    if (!p || (by !== undefined && p.by !== by)) return;
    this.press = null;
    if (p.winding) this.say({ side: 0, do: "drop" });
  }
}

/** How far a point is outside a box, px (0 inside). */
export const outside = (r: { left: number; right: number; top: number; bottom: number }, x: number, y: number): number => Math.max(0, r.left - x, x - r.right, r.top - y, y - r.bottom);
