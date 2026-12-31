import { s } from "../seconds.ts";
import type { ChampionDef } from "../types.ts";

/** Alfil. The numbers are a first try. */
export const ALFIL: ChampionDef = {
  id: "alfil",
  name: "Alfil",
  cost: 7, wide: 750,
  passive: {
    name: "Tusks", text: "He shoves back a piece of theirs that touches him.", every: s(2),
    parts: [
      { do: "touch", look: "tusks", pick: { who: "theirs", by: "him", reach: 600 }, each: [{ do: "shove", squares: 1 }, { do: "damage", amount: 10 }] },
    ],
  },
  ult: {
    name: "Mammoth Slam", text: "Every piece of theirs in your half is thrown back 2 squares and stunned.", fills: s(17),
    parts: [
      { do: "touch", look: "slam", pick: { who: "theirs", ranks: 4, count: "all" }, each: [{ do: "shove", squares: 2 }, { do: "status", status: "frozen", steps: s(2) }, { do: "damage", amount: 15 }] },
    ],
  },
};
