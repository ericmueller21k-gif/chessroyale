import { s } from "../seconds.ts";
import type { ChampionDef } from "../types.ts";

/** Boingo. The numbers are a first try. */
export const CLOWN: ChampionDef = {
  id: "clown",
  name: "Boingo",
  cost: 3,
  passive: {
    name: "Pie", text: "A pie sticks one piece of theirs to the floor for a second.", every: s(4),
    parts: [
      { do: "touch", look: "pie", pick: { who: "theirs", ranks: 5 }, each: [{ do: "status", status: "stuck", steps: s(1) }] },
    ],
  },
  ult: {
    name: "Funhouse", text: "Every piece of theirs on 3 files turns around and walks home.", fills: s(18),
    parts: [
      { do: "touch", look: "funhouse", pick: { who: "theirs", files: 3, count: "all" }, each: [{ do: "turn" }] },
    ],
  },
};
