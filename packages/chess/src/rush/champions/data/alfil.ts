import { s } from "../seconds.ts";
import type { ChampionDef } from "../types.ts";

/** Alfil. */
export const ALFIL: ChampionDef = {
  id: "alfil",
  name: "Alfil",
  cost: 7, drawn: 1350, wide: 750, hp: 125,
  passive: {
    name: "Tusks", text: "He shoves back a piece of theirs that comes near him.", every: s(3),
    parts: [
      { do: "touch", look: "tusks", pick: { who: "theirs", by: "him", reach: 1600 }, each: [{ do: "shove", squares: 1 }, { do: "damage", amount: 40 }] },
    ],
  },
  ult: {
    name: "Mammoth Slam", text: "Every piece of theirs in your half is thrown back 2 squares, hurt and stunned.", fills: s(14),
    parts: [
      { do: "touch", look: "slam", pick: { who: "theirs", ranks: 4, count: "all" }, each: [{ do: "shove", squares: 2 }, { do: "status", status: "frozen", steps: s(3) }, { do: "damage", amount: 70 }] },
    ],
  },
};
