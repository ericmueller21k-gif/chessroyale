import { s } from "../seconds.ts";
import type { ChampionDef } from "../types.ts";

/** Folio. The numbers are a first try. */
export const FOLIO: ChampionDef = {
  id: "folio",
  name: "Folio",
  cost: 5,
  passive: {
    name: "Ink Mark", text: "He marks one piece of theirs with ink, and it takes double damage for 5 seconds.", every: s(4),
    parts: [
      { do: "touch", look: "ink", pick: { who: "theirs", ranks: 6 }, each: [{ do: "status", status: "marked", steps: s(5) }] },
    ],
  },
  ult: {
    name: "Crease", text: "A fold across the board stops every piece of theirs for 4 seconds.", fills: s(16),
    parts: [
      { do: "wall", look: "crease", place: { at: "rank", rank: 4, files: 8 }, steps: s(4) },
    ],
  },
};
