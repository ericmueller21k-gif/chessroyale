import { s } from "../seconds.ts";
import type { ChampionDef } from "../types.ts";

/** Grex. The numbers are a first try. */
export const GREX: ChampionDef = {
  id: "grex",
  name: "Grex",
  cost: 3,
  passive: {
    name: "Sparkler", text: "A sparkler burns one piece of theirs a little.", every: s(4),
    parts: [
      { do: "touch", look: "sparkler", pick: { who: "theirs", ranks: 5 }, each: [{ do: "status", status: "burning", steps: s(1.5), power: 1 }] },
    ],
  },
  ult: {
    name: "Roman Candles", text: "5 rockets fly up the files, and each one bursts on the first piece it meets.", fills: s(15),
    parts: [
      { do: "shot", look: "rocket", count: 5, speed: 300, burst: 1100, each: [{ do: "damage", amount: 60 }] },
    ],
  },
};
