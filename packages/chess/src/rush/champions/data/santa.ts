import { s } from "../seconds.ts";
import type { ChampionDef } from "../types.ts";

/** Santa. */
export const SANTA: ChampionDef = {
  id: "santa",
  name: "Santa",
  cost: 7, drawn: 1350, hp: 125,
  passive: {
    name: "Present", text: "He gives one of your pieces a present with wind, a shield or speed in it.", every: s(8),
    parts: [
      { do: "oneOf", of: [
        [1, { do: "touch", look: "present-wind", pick: { who: "yours", by: "worth" }, each: [{ do: "wind", percent: 25 }] }],
        [1, { do: "touch", look: "present-shield", pick: { who: "yours", by: "worth" }, each: [{ do: "status", status: "shielded", steps: s(2) }] }],
        [1, { do: "touch", look: "present-speed", pick: { who: "yours", by: "worth" }, each: [{ do: "status", status: "hasted", steps: s(3), power: 30 }] }],
      ] },
    ],
  },
  ult: {
    name: "Sleigh Ride", text: "His sleigh flies over and sets down 3 pieces of yours in the middle of the board.", fills: s(28),
    parts: [
      { do: "send", place: { at: "squares", ranks: [4, 5] }, kinds: ["pawn", "pawn", "fork"] },
    ],
  },
};
