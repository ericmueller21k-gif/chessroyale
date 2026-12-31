import { s } from "../seconds.ts";
import type { ChampionDef } from "../types.ts";

/** Smudgy. */
export const SMUDGY: ChampionDef = {
  id: "smudgy",
  name: "Smudgy",
  cost: 2, drawn: 1500,
  passive: {
    name: "Splat", text: "A splat of paint slows one piece of theirs.", every: s(5),
    parts: [
      { do: "touch", look: "splat", pick: { who: "theirs", ranks: 5 }, each: [{ do: "status", status: "slowed", steps: s(2), power: 40 }] },
    ],
  },
  ult: {
    name: "Repaint", text: "The piece of theirs nearest your edge becomes yours.", fills: s(27),
    parts: [
      { do: "touch", look: "repaint", pick: { who: "theirs" }, each: [{ do: "repaint" }] },
    ],
  },
};
