import { s } from "../seconds.ts";
import type { ChampionDef } from "../types.ts";

/** Chandy. The numbers are a first try. */
export const CHANDY: ChampionDef = {
  id: "chandy",
  name: "Chandy",
  cost: 6, wide: 650,
  passive: {
    name: "Pot Shots", text: "Every second he shoots the nearest piece of theirs, and he shields your edge from one that is about to cross.", every: s(1),
    parts: [
      { do: "touch", look: "shot", pick: { who: "theirs", by: "him", reach: 5000 }, each: [{ do: "damage", amount: 6 }] },
      { do: "wall", look: "shield", place: { at: "piece", pick: { who: "theirs", ranks: 1.8 }, ahead: 550 }, steps: s(1), hp: 20 },
    ],
  },
  ult: {
    name: "Rapid Fire", text: "He fires 12 hard shots, each at the piece of theirs nearest your edge.", fills: s(16),
    parts: [
      { do: "touch", look: "rapid", pick: { who: "theirs" }, times: 12, again: 3, each: [{ do: "damage", amount: 25 }] },
    ],
  },
};
