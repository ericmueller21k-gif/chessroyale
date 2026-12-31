import { s } from "../seconds.ts";
import type { ChampionDef } from "../types.ts";

/** Folio. */
export const FOLIO: ChampionDef = {
  id: "folio",
  name: "Folio",
  cost: 5, drawn: 1450,
  passive: {
    name: "Ink Mark", text: "He marks one piece of theirs with ink, and it takes double damage for 5 seconds.", every: s(3),
    parts: [
      { do: "touch", look: "ink", pick: { who: "theirs", ranks: 6 }, each: [{ do: "status", status: "marked", steps: s(5) }] },
    ],
  },
  ult: {
    name: "Crease", text: "For 4 seconds, a fold across the middle stops every piece of theirs that hasn't passed it yet.", fills: s(9),
    parts: [
      { do: "wall", look: "crease", place: { at: "rank", rank: 4, files: 8 }, steps: s(4) },
    ],
  },
};
