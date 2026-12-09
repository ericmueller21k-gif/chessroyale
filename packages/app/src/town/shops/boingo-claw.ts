/**
 * Boingo's claw machine in his Funhouse (Nov 6; the cabinet: shops/claw-cabinet.ts, the play: claw/), as his room's scene: the solid
 * cabinet drawn in 3D in its piece's place, its own claw posed from the play; standing still at its spot the camera glides in on it
 * (the statue's longer lens), and a tap on its coin slot opens its controls (`openClawMachine`); a tap on the machine from anywhere
 * else walks you up to it. Moved out of ShopRoom.tsx's loop as it was, Dec 9.
 */
import { closeClawMachine, openClawMachine } from "../../claw/index.ts";
import { CLAW_PLAY, clawPose, newPose as newClawPose } from "../../claw/view.ts";
import { newPt, proj, type Pt } from "../camera.ts";
import { SHOP_FEEL } from "../feel.ts";
import { SHOP_BOINGO_CLAW_AT, SHOP_BOINGO_CLAW_SPOT } from "./boingo-art.ts";
import { CAB_H, cabinetOf, drawCabinet, newHits } from "./claw-cabinet.ts";
import type { RoomKit } from "./room-kit.ts";
import type { Sq } from "./room.ts";
import type { RoomFx } from "./ShopRoom.tsx";

export function boingoClawFx(R: RoomKit): RoomFx {
  const { g, v, you } = R;
  const S = SHOP_FEEL;
  /** Its square and the square in front where you play it. */
  const claw = { at: SHOP_BOINGO_CLAW_AT, spot: SHOP_BOINGO_CLAW_SPOT };
  // ---- The cabinet, its claw's pose this frame, its coin slot's box on screen.
  const cab = cabinetOf(claw.at.col, claw.at.row, claw.at.w, claw.at.d);
  const clawNow = newClawPose();
  /** The close-up on the cabinet (the statue's): gliding in (0 to 1) while you stand still at its spot, eased into `clawE`. */
  let clawT = 0;
  let clawE = 0;
  const cabHits = newHits();
  const p3 = (x: number, z: number, y: number, out: Pt) => proj(v, x - R.camX, R.camY - z, y, out);
  const drawClaw = (now: number) => {
    clawPose(CLAW_PLAY, now, clawNow);
    drawCabinet(g, p3, R.camX, cab, clawNow, now, cabHits, clawE > 0.5 && !CLAW_PLAY.open, R.DPR);
  };
  /**
   * The close-up's lens (the statue's longer lens, camera.ts `mag` and `oy`): the cabinet `SHOP_FEEL.claw.tall` of the screen's height
   * (or `wide` of its width), its middle `atY` down the screen, blended in by `clawE`. Worked out from the cabinet as the plain camera
   * sees it this frame, so it frames the same on every screen.
   */
  const lensA = newPt();
  const lensB = newPt();
  const clawLens = () => {
    const c = cab;
    const mx = (c.x0 + c.x1) / 2;
    // (Its whole extent on screen: from the front's foot up to the back of its glass ceiling.)
    if (!p3(mx, c.z1 + 0.2, 0, lensA) || !p3(mx, c.z0, CAB_H.top, lensB)) return;
    const tall = Math.max(1, lensA.y - lensB.y);
    const wide = Math.max(1, (c.x1 - c.x0) * lensA.k);
    const magT = Math.max(1, Math.min(S.claw.maxMag, (S.claw.tall * R.H) / tall, (S.claw.wide * R.W) / wide));
    const mag = 1 + (magT - 1) * clawE;
    R.setLens(mag, 0);
    if (!p3(mx, c.z1 + 0.2, 0, lensA) || !p3(mx, c.z0, CAB_H.top, lensB)) return;
    R.setLens(mag, (S.claw.atY * R.H - (lensA.y + lensB.y) / 2) * clawE);
  };
  /**
   * On the claw machine's coin slot (Boingo's Funhouse), zoomed in at it: its box on screen as drawn this frame, grown to a finger's
   * 44 px at least.
   */
  const onSlot = (x: number, y: number): boolean => {
    const b = cabHits.slot;
    if (!b.on || clawE < 0.5 || R.ci) return false;
    const cx = (b.x0 + b.x1) / 2;
    const cy = (b.y0 + b.y1) / 2;
    const hw = Math.max(22, (b.x1 - b.x0) / 2);
    const hh = Math.max(22, (b.y1 - b.y0) / 2);
    return Math.abs(x - cx) <= hw && Math.abs(y - cy) <= hh;
  };
  /** A square of the claw machine's (a tap there walks you up to it, to its spot). */
  const onCabinet = (sq: Sq | null): boolean => {
    const cl = claw;
    return !!cl && !!sq && sq.c >= cl.at.col && sq.c < cl.at.col + cl.at.w && sq.r > cl.at.row - cl.at.d && sq.r <= cl.at.row;
  };
  return {
    drawsPiece: (u, now) => {
      if (u.name !== "claw") return false;
      drawClaw(now);
      return true;
    },
    // (Standing still at its spot (and the view on you), the camera glides in on the cabinet; out as you leave.)
    step: (dtMs) => {
      const h = you.here();
      const at = !R.ci && R.following && !you.moving() && h.c === claw.spot.c && h.r === claw.spot.r;
      clawT = Math.max(0, Math.min(1, clawT + ((at ? 1 : -1) * dtMs) / S.claw.glideMs));
      clawE = clawT * clawT * (3 - 2 * clawT);
    },
    // (Toward the cabinet's front middle.)
    closeUp: { e: () => clawE, x: (cab.x0 + cab.x1) / 2, y: cab.z1, lens: clawLens },
    tapKey: (x, y) => (onSlot(x, y) ? "claw-slot" : null),
    tap: (x, y) => {
      if (!onSlot(x, y)) return false;
      openClawMachine();
      return true;
    },
    tapSquare: (sq) => (onCabinet(sq) ? { c: claw.spot.c, r: claw.spot.r } : null),
    busy: () => CLAW_PLAY.open,
    // (Out of the Funhouse: its controls close; any play is already done on the server.)
    stop: closeClawMachine,
    // (Its coin slot, as drawn this frame: null unless you're zoomed in at it.)
    hookAt: (kind) => {
      if (kind !== "slot") return undefined;
      const b = cabHits.slot;
      return b.on && clawE >= 0.5 ? { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 } : null;
    },
    // (The close-up (0 to 1), with the claw's pose and the play's stage.)
    hookCam: () => ({ claw: Math.round(clawE * 1000) / 1000, clawPlay: { stage: CLAW_PLAY.stage, held: clawNow.held, fall: clawNow.fall?.into ?? null, inTray: clawNow.inTray, down: Math.round(clawNow.down * 100) / 100 } }),
  };
}
