import type { TutorialPartId } from "@chessroyale/core";
import type { TutorialPart } from "./types.ts";

/** Each part in its own chunk, loaded as it opens. A part's helper changes only its own folder. */
export const PARTS: Record<TutorialPartId, () => Promise<TutorialPart<any>>> = {
  crowd: () => import("./crowd/index.tsx").then((m) => m.part),
  duel: () => import("./duel/index.tsx").then((m) => m.part),
  boss: () => import("./boss/index.tsx").then((m) => m.part),
  squads: () => import("./squads/index.tsx").then((m) => m.part),
  tower: () => import("./tower/index.tsx").then((m) => m.part),
};
