import { s } from "../seconds.ts";
import type { ChampionDef } from "../types.ts";

/** Boingo. */
export const CLOWN: ChampionDef = {
  id: "clown",
  name: "Boingo",
  cost: 3, drawn: 1150, hp: 78,
  passive: {
    name: "Pie", text: "He throws a pie that sticks one piece of theirs to the floor for 1 second.", every: s(4),
    parts: [
      { do: "touch", look: "pie", pick: { who: "theirs", ranks: 5 }, each: [{ do: "status", status: "stuck", steps: s(1) }] },
    ],
  },
  ult: {
    name: "Funhouse", text: "Crooked mirrors turn their pieces around on 3 files, all but rooks and forks.", fills: s(20),
    parts: [
      { do: "touch", look: "funhouse", pick: { who: "theirs", files: 3, count: "all" }, each: [{ do: "turn" }] },
    ],
  },
};
