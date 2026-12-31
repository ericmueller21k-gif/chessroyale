import { s } from "../seconds.ts";
import type { ChampionDef } from "../types.ts";

/** Dash. The numbers are a first try. */
export const DASH: ChampionDef = {
  id: "dash",
  name: "Dash",
  cost: 1,
  passive: {
    name: "Clock Slap", text: "He takes a little wind from the piece of theirs nearest him.", every: s(4),
    parts: [
      { do: "touch", pick: { who: "theirs", by: "him", reach: 4000 }, each: [{ do: "wind", percent: -8 }] },
    ],
  },
  ult: {
    name: "Time Scramble", text: "Your pieces walk half again as fast for 4 seconds.", fills: s(14),
    parts: [
      { do: "touch", pick: { who: "yours", count: "all" }, each: [{ do: "status", status: "hasted", steps: s(4), power: 50 }] },
    ],
  },
};
