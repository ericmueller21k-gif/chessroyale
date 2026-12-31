import { s } from "../seconds.ts";
import type { ChampionDef } from "../types.ts";

/** Dash. The numbers are a first try. */
export const DASH: ChampionDef = {
  id: "dash",
  name: "Dash",
  cost: 1,
  passive: {
    name: "Clock Slap", text: "He slaps a little wind out of the nearest piece of theirs.", every: s(4),
    parts: [
      { do: "touch", look: "slap", pick: { who: "theirs", by: "him", reach: 4000 }, each: [{ do: "wind", percent: -8 }] },
    ],
  },
  ult: {
    name: "Time Scramble", text: "Your pieces walk half again as fast for 4 seconds.", fills: s(14),
    parts: [
      { do: "touch", look: "scramble", pick: { who: "yours", count: "all" }, each: [{ do: "status", status: "hasted", steps: s(4), power: 50 }] },
    ],
  },
};
