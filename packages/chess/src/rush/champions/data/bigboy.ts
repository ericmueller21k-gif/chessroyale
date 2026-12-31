import { s } from "../seconds.ts";
import type { ChampionDef } from "../types.ts";

/** Big Boy. The numbers are a first try. */
export const BIGBOY: ChampionDef = {
  id: "bigboy",
  name: "Big Boy",
  cost: 6,
  passive: {
    name: "Candy Block", text: "He puts a candy block in front of the piece of theirs nearest your edge.", every: s(5),
    parts: [
      { do: "wall", look: "candy", place: { at: "piece", pick: { who: "theirs", ranks: 6 }, ahead: 650 }, steps: s(4), hp: 40 },
    ],
  },
  ult: {
    name: "The Candy Wall", text: "A candy wall blocks every file for 6 seconds, or until the other side breaks it.", fills: s(18),
    parts: [
      { do: "wall", look: "candy", place: { at: "rank", rank: 4, files: 8 }, steps: s(6), hp: 400 },
    ],
  },
};
