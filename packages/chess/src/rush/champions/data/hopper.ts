import { s } from "../seconds.ts";
import type { ChampionDef } from "../types.ts";

/** Chub & Chirp. The numbers are a first try. */
export const HOPPER: ChampionDef = {
  id: "hopper",
  name: "Chub & Chirp",
  cost: 1, wide: 650,
  passive: {
    name: "Leapfrog", text: "They hop onto the nearest piece of theirs and knock it back a square.", every: s(5),
    parts: [
      { do: "touch", look: "leap", pick: { who: "theirs", by: "him", reach: 3500 }, each: [{ do: "shove", squares: 1 }] },
    ],
  },
  ult: {
    name: "Carrot Patch", text: "They plant 3 carrots, and a piece of yours that walks over one is wound up full.", fills: s(14),
    parts: [
      { do: "field", look: "carrot", place: { at: "squares", ranks: [3, 6] }, count: 3, size: [450, 450], steps: s(15), who: "yours", uses: 1, each: [{ do: "wind", percent: 100 }] },
    ],
  },
};
