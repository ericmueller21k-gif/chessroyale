import { s } from "../seconds.ts";
import type { ChampionDef } from "../types.ts";

/** Bramble. The numbers are a first try. */
export const BRAMBLE: ChampionDef = {
  id: "bramble",
  name: "Bramble",
  cost: 4,
  passive: {
    name: "Bubble", text: "He blows a bubble that carries one piece of theirs 2 squares back.", every: s(5),
    parts: [
      { do: "touch", look: "bubble", pick: { who: "theirs", ranks: 5 }, each: [{ do: "lift", squares: 2 }] },
    ],
  },
  ult: {
    name: "Honeycomb", text: "He lays 6 cells of honeycomb, and each holds the first piece of theirs that walks into it.", fills: s(16),
    parts: [
      { do: "field", look: "honeycomb", place: { at: "squares", ranks: [3, 4] }, count: 6, size: [450, 450], steps: s(10), who: "theirs", uses: 1, each: [{ do: "status", status: "stuck", steps: s(4) }] },
    ],
  },
};
