import type { ItemLook } from "@chessroyale/core";

/**
 * GET /api/control/needs: what waits for Eric from everywhere but the player tools (messages, payments, fair play, requests), worst first, and
 * the line under each of Home's tiles. (Claude's prepared gifts are the player tools' own: ControlWaitingList.) Home shows without it.
 */
export interface Need {
  id: string;
  /** What it is, for its picture; `look`: the player it's about. */
  icon: "player" | "message" | "question";
  look?: ItemLook;
  title: string;
  about: string;
  /** "1 day late", "Due in 5 days". */
  due: string;
  tone: "late" | "soon" | "plain";
  since: number;
  /** Where it opens. */
  href: string;
}
export type Tile = "fairplay" | "payments" | "requests" | "events" | "testers" | "site";
export interface NeedsAnswer {
  needs: Need[];
  tiles: Partial<Record<Tile, { line: string; n?: number }>>;
}
