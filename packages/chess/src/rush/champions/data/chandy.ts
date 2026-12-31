import { s } from "../seconds.ts";
import type { ChampionDef } from "../types.ts";

/** Chandy. The numbers are a first try. */
export const CHANDY: ChampionDef = {
  id: "chandy",
  name: "Chandy",
  cost: 6,
  passive: {
    name: "Pot Shots", text: "He shoots a piece of theirs softly every second, and puts a shield in front of one that is about to cross.", every: s(1),
    parts: [
      { do: "touch", look: "shot", pick: { who: "theirs", by: "him", reach: 5000 }, each: [{ do: "damage", amount: 6 }] },
      { do: "wall", look: "shield", place: { at: "piece", pick: { who: "theirs", ranks: 1.8 }, ahead: 550 }, steps: s(1), hp: 20 },
    ],
  },
  ult: {
    name: "Rapid Fire", text: "He fires a dozen shots at whatever piece of theirs is nearest your edge.", fills: s(16),
    parts: [
      { do: "touch", look: "shot", pick: { who: "theirs" }, times: 12, again: 3, each: [{ do: "damage", amount: 25 }] },
    ],
  },
};
