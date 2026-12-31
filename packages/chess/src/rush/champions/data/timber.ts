import { s } from "../seconds.ts";
import type { ChampionDef } from "../types.ts";

/** Timber. */
export const TIMBER: ChampionDef = {
  id: "timber",
  name: "Timber",
  cost: 3, drawn: 1300, hp: 80,
  passive: {
    name: "Bite", text: "He bites a piece of theirs that comes close to him.", every: s(2),
    parts: [
      { do: "touch", look: "bite", pick: { who: "theirs", by: "him", reach: 1300 }, each: [{ do: "damage", amount: 28 }] },
    ],
  },
  ult: {
    name: "The Dam", text: "Logs block 3 files for 12 seconds, or until the other side breaks through.", fills: s(16),
    parts: [
      { do: "wall", look: "logs", place: { at: "rank", rank: 4, files: 3 }, steps: s(12), hp: 170 },
    ],
  },
};
