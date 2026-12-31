import { s } from "../seconds.ts";
import type { ChampionDef } from "../types.ts";

/** Moo & Moon. The numbers are a first try. */
export const MOO: ChampionDef = {
  id: "moo",
  name: "Moo & Moon",
  cost: 4,
  passive: {
    name: "Moonbeam", text: "A moonbeam stuns one piece of theirs for a second.", every: s(5),
    parts: [
      { do: "touch", look: "moonbeam", pick: { who: "theirs", ranks: 5 }, each: [{ do: "status", status: "frozen", steps: s(1) }] },
    ],
  },
  ult: {
    name: "Full Moon", text: "5 moonbeams come down one after another, and each one hurts and stuns a piece of theirs.", fills: s(16),
    parts: [
      { do: "touch", look: "moonbeam", pick: { who: "theirs", ranks: 6 }, times: 5, again: 8, each: [{ do: "damage", amount: 40 }, { do: "status", status: "frozen", steps: s(2) }] },
    ],
  },
};
