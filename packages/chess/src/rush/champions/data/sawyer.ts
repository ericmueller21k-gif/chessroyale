import { s } from "../seconds.ts";
import type { ChampionDef } from "../types.ts";

/** Sawyer. The numbers are a first try. */
export const SAWYER: ChampionDef = {
  id: "sawyer",
  name: "Sawyer",
  cost: 4,
  passive: {
    name: "Saw", text: "He cuts a piece of theirs that comes close to him.", every: s(2),
    parts: [
      { do: "touch", look: "saw", pick: { who: "theirs", by: "him", reach: 1300 }, each: [{ do: "damage", amount: 25 }] },
    ],
  },
  ult: {
    name: "Board Saw", text: "A saw runs across the board for 4 seconds and hurts every piece of theirs that crosses it.", fills: s(16),
    parts: [
      { do: "field", look: "saw", place: { at: "rank", rank: 3, files: 8 }, size: [4000, 350], steps: s(4), who: "theirs", every: 5, each: [{ do: "damage", amount: 14 }] },
    ],
  },
};
