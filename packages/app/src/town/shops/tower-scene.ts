/**
 * The Battle Tower's lobby as a scene (Nov 19): its side walls, each one surface (side-walls.ts), as the walk-up's hall's are, and (Dec 9)
 * the two staff walls; and (PR 11b)
 * your best floor written on the "Best floors" board (solo), once the clerk's card or the tower has read it; and (Dec 20) the clerk's two
 * lines as a climb ends, in his bubble (`ClerkSay`, kept by Town.tsx). Loaded with the room, given to it as its `fx` (Town.tsx).
 */
import { SHOP_TOWER_N, SHOP_TOWER_SIDE_WALL_GRID, SHOP_TOWER_STAFF_WALL_GRID, SHOP_TOWER_STAFF_WALLS, SHOP_TOWER_WALL_H } from "./tower-art.ts";
import type { RoomFx } from "./ShopRoom.tsx";
import type { RoomKit } from "./room-kit.ts";
import { innerWall, sideWalls } from "./side-walls.ts";
import { SHOP_FEEL } from "../feel.ts";
import { testSwitchesAllowed } from "../../test-switches.ts";

const walls = { z: 0.01, draw: sideWalls(SHOP_TOWER_SIDE_WALL_GRID, SHOP_TOWER_N, SHOP_TOWER_WALL_H) };
// (Dec 9: the staff walls closing off the clerk's and the seal's areas, each a figure a row.)
const W = SHOP_TOWER_STAFF_WALLS;
const list = [walls, ...W.cols.flatMap((c) => innerWall(SHOP_TOWER_STAFF_WALL_GRID, c, W.r0, W.r1, SHOP_TOWER_WALL_H, { px: W.post, colors: W.postColors }))];
/** The board's lines for a best (null: not read yet, nothing written). */
export const bestLines = (best: number | null): readonly string[] | null => (best === null ? null : ["SOLO", best > 0 ? `FLOOR ${best}` : "NONE YET"]);
/**
 * The clerk's lines as a climb ends (Dec 20, Eric: "you appear right in front of the clerk guy, and he just says ..."): the two lines, and
 * when the lobby showed (`t0`; null: not shown yet, nothing said).
 */
export interface ClerkSay {
  lines: readonly string[];
  t0: number | null;
}

/** What the clerk says `ms` after the lobby showed: each line in turn (SHOP_FEEL.clerkEnd), null between them and once they're said. */
export function clerkSaying(lines: readonly string[], ms: number): string | null {
  const F = SHOP_FEEL.clerkEnd;
  let at = F.firstMs;
  for (const line of lines) {
    const end = at + F.lineMs + F.perCharMs * line.length;
    if (ms < at) return null;
    if (ms < end) return line;
    at = end + F.gapMs;
  }
  return null;
}

/** When his last line is said, in ms after the lobby showed. */
export function clerkSaidMs(lines: readonly string[]): number {
  const F = SHOP_FEEL.clerkEnd;
  return lines.reduce<number>((ms, line) => ms + F.lineMs + F.perCharMs * line.length + F.gapMs, F.firstMs) - F.gapMs;
}

/**
 * The lobby's scene: its two side walls, your best on the board (`best`: as last read, or null), and the clerk's lines as a climb ends
 * (`clerk`: as Town.tsx keeps them, or null), in his bubble over him, as a keeper's Talk line shows (ShopRoom.tsx `keeperSay`).
 */
export function towerLobbyFx(best: () => number | null, clerk: () => ClerkSay | null = () => null): (R: RoomKit) => RoomFx {
  let was: number | null = null;
  let lines: readonly string[] | null = null;
  const saying = (now: number): string | null => {
    const c = clerk();
    return c && c.t0 !== null ? clerkSaying(c.lines, now - c.t0) : null;
  };
  return (R) => ({
    figures: () => list,
    signBody: () => {
      const b = best();
      if (b !== was || (b !== null && !lines)) [was, lines] = [b, bestLines(b)];
      return lines;
    },
    // (From his first line to the end of his last, the breath between them too, so his tag doesn't blink there.)
    keeperTalks: (now) => {
      const c = clerk();
      return !!c && c.t0 !== null && now - c.t0 >= SHOP_FEEL.clerkEnd.firstMs && now - c.t0 < clerkSaidMs(c.lines);
    },
    labels: (now) => {
      const text = saying(now);
      if (text && R.kidBox.on) R.drawBubble(text, R.kidBox.hx, R.kidBox.hy, R.kidBox.px);
    },
    // (Tests: what the clerk says now.)
    hooks: { __towerClerkSay: () => (testSwitchesAllowed() ? saying(performance.now()) : null) },
  });
}
