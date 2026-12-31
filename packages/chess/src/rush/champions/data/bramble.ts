import { s } from "../seconds.ts";
import type { ChampionDef } from "../types.ts";

/** Bramble. The numbers are a first try. */
export const BRAMBLE: ChampionDef = {
  id: "bramble",
  name: "Bramble",
  cost: 4,
  passive: {
    name: "Bubble", text: "A bubble lifts one piece of theirs and sets it down 2 squares back.", every: s(5),
    parts: [
      { do: "touch", look: "bubble", pick: { who: "theirs", ranks: 5 }, each: [{ do: "lift", squares: 2 }] },
    ],
  },
  ult: {
    name: "Honeycomb", text: "6 sticky cells hold the pieces of theirs that walk into them.", fills: s(16),
    parts: [
      { do: "field", look: "honeycomb", place: { at: "squares", ranks: [3, 5] }, count: 6, size: [450, 450], steps: s(10), who: "theirs", uses: 1, each: [{ do: "status", status: "stuck", steps: s(4) }] },
    ],
  },
};
