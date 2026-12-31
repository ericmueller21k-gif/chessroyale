import { s } from "../seconds.ts";
import type { ChampionDef } from "../types.ts";

/** Hollow. The numbers are a first try. */
export const HOLLOW: ChampionDef = {
  id: "hollow",
  name: "Hollow",
  cost: 5,
  passive: {
    name: "Drain", text: "He drains some wind from one piece of theirs.", every: s(4),
    parts: [
      { do: "touch", look: "drain", pick: { who: "theirs", by: "him", reach: 4500 }, each: [{ do: "wind", percent: -15 }] },
    ],
  },
  ult: {
    name: "Lights Out", text: "Every piece of theirs loses a third of its wind.", fills: s(16),
    parts: [
      { do: "touch", look: "dark", pick: { who: "theirs", count: "all" }, each: [{ do: "wind", percent: -33 }] },
    ],
  },
};
