import { s } from "../seconds.ts";
import type { ChampionDef } from "../types.ts";

/** Birdie. */
export const BIRDIE: ChampionDef = {
  id: "birdie",
  name: "Birdie",
  cost: 6, drawn: 1400,
  wide: 800, hp: 100,
  passive: {
    name: "Toot", text: "He toots his train's horn and shoves a piece of theirs back a square.", every: s(7),
    parts: [
      { do: "touch", look: "toot", pick: { who: "theirs", ranks: 5 }, each: [{ do: "shove", squares: 1 }, { do: "damage", amount: 5 }] },
    ],
  },
  ult: {
    name: "The Train", text: "His train runs up the file with the most of their pieces and smashes all of them on it.", fills: s(24),
    parts: [
      { do: "shot", look: "train", count: 1, speed: 260, burst: 0, through: true, each: [{ do: "damage", amount: 360 }] },
    ],
  },
};
