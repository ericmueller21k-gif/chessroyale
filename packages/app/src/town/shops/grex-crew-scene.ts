/**
 * Grex's crew in his warehouse (Nov 4; shops/grex-crew.ts, grex-crew-sheets.ts), as his room's scene.
 */
import { CREW_SHEETS, type CrewName } from "./grex-crew-sheets.ts";
import type { RoomKit } from "./room-kit.ts";

/** (Tests) The crew drawn last frame: each one's sheet's row's animation, where (squares), mirrored, raised. */
export const crewSeen = (R: RoomKit) =>
  R.figsDrawn().map((fg) => {
    const { loaded } = R;
    const name = fg.img === loaded.kid.img ? "dealer" : (Object.keys(CREW_SHEETS) as CrewName[]).find((k) => loaded.crew?.[k] === fg.img) ?? "?";
    const anims = name === "dealer" ? { idle: { row: 0 }, walk: { row: 1 } } : (CREW_SHEETS[name as CrewName].anims as Record<string, { row: number }>);
    const anim = Object.entries(anims).find(([, a]) => a.row * fg.h === fg.sy)?.[0] ?? "?";
    return { name, anim, frame: Math.round(fg.sx / fg.w), at: [Math.round(fg.c * 100) / 100, Math.round(fg.r * 100) / 100], flip: fg.flip, up: fg.up };
  });
