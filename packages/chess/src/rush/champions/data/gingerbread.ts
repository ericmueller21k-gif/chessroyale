import { s } from "../seconds.ts";
import type { ChampionDef } from "../types.ts";

/** Ginger. */
export const GINGERBREAD: ChampionDef = {
  id: "gingerbread",
  name: "Ginger",
  cost: 2, drawn: 1300,
  passive: {
    name: "Snowball", text: "A snowball freezes one piece of theirs for a second.", every: s(3.5),
    parts: [
      { do: "touch", look: "snowball", pick: { who: "theirs", ranks: 5 }, each: [{ do: "status", status: "frozen", steps: s(1) }] },
    ],
  },
  ult: {
    name: "Blizzard", text: "Every piece of theirs in your half is frozen for 3 seconds.", fills: s(13),
    parts: [
      { do: "touch", look: "blizzard", pick: { who: "theirs", ranks: 4, count: "all" }, each: [{ do: "status", status: "frozen", steps: s(3) }] },
    ],
  },
};
