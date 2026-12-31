import { s } from "../seconds.ts";
import type { ChampionDef } from "../types.ts";

/** Puddles. */
export const GARDENER: ChampionDef = {
  id: "gardener",
  name: "Puddles",
  cost: 3, drawn: 1450, wide: 650,
  passive: {
    name: "Seed", text: "He plants a seed that grabs the first piece of theirs to step on it.", every: s(8),
    parts: [
      { do: "field", look: "seed", place: { at: "squares", ranks: [2, 4], near: 2 }, size: [450, 450], steps: s(20), who: "theirs", uses: 1, each: [{ do: "status", status: "stuck", steps: s(1.5) }] },
    ],
  },
  ult: {
    name: "Watering", text: "He waters his seeds, and 3 pawns of yours grow.", fills: s(25),
    parts: [
      { do: "send", place: { at: "fields", look: "seed" }, kinds: ["pawn", "pawn", "pawn"] },
    ],
  },
};
