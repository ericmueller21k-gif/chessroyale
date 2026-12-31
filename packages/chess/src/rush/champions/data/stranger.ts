import { s } from "../seconds.ts";
import type { ChampionDef } from "../types.ts";

/** The Stranger. The numbers are a first try. */
export const STRANGER: ChampionDef = {
  id: "stranger",
  name: "The Stranger",
  cost: 8,
  passive: {
    name: "Frostfire", text: "He freezes one piece of theirs, and when the ice breaks it burns.", every: s(4),
    parts: [
      {
        do: "field", look: "frostfire", place: { at: "piece", pick: { who: "theirs", ranks: 6 } }, size: [350, 350], steps: s(1), who: "theirs",
        each: [{ do: "status", status: "frozen", steps: s(1) }],
        then: [{ do: "touch", pick: { who: "theirs", by: "him", reach: 700 }, each: [{ do: "status", status: "burning", steps: s(2.5), power: 1 }] }],
      },
    ],
  },
  ult: {
    name: "The Storm of Two Worlds", text: "A storm of fire and ice roams the board for 7 seconds, and it freezes and burns the pieces of theirs it passes over.", fills: s(20),
    parts: [
      { do: "field", look: "storm", place: { at: "rank", rank: 3, files: 1 }, size: [1200, 1200], steps: s(7), who: "theirs", every: s(3), roams: 90, each: [{ do: "status", status: "frozen", steps: s(1.5) }, { do: "status", status: "burning", steps: s(3), power: 2 }] },
    ],
  },
};
