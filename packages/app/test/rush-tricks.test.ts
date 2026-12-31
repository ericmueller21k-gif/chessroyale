import { describe, expect, it } from "vitest";
import { newBattle, step, type Battle, type CardEffect, type RushEvent, type Side } from "@chessroyale/chess/rush";
import { HEROES, heroOf } from "../../chess/src/rush/heroes.ts";
import { registerCards } from "../../chess/src/rush/registry.ts";
import { trickShows, trickSounds, type Acted } from "../src/rush/tricks.ts";

/** A hero's trick on the screen (rush/tricks.ts). */

/** A hero of `side` and a pawn of each side on his file, played until his first trick. */
function trick(id: string, side: Side): { b: Battle; events: RushEvent[]; act: Acted } {
  registerCards([{ id: "h", family: "h", name: "h", type: "hero", rarity: "common", tier: 1, cost: 0, text: "", aim: "file", effects: [{ do: "hero", hero: id, notches: 6 }] }]);
  const b = newBattle(1, [[], []]);
  b.sides[side].hand = ["h"];
  b.sides[0].aim = b.sides[1].aim = 3;
  step(b, [{ side, do: "card", card: "h" }]);
  for (let i = 3; i < heroOf(`hero:${id}`).every; i++) step(b, []);
  for (const s of [0, 1] as const) b.sides[s].winding = { piece: "pawn", notches: 4, since: b.tick };
  step(b, [{ side: 0, do: "send" }, { side: 1, do: "send" }]);
  const events = step(b, []);
  return { b, events, act: events.find((e): e is Acted => e.e === "acted")! };
}
/** Parts that show themselves: by an event of their own, or a wall on the board. */
const OWN: Partial<Record<CardEffect["do"], RushEvent["e"]>> = { turn: "turned", swap: "turned", wind: "wound", send: "sent", zapSame: "zapped" };

describe("a hero's trick", () => {
  it("is seen for every hero of either side, once: on what it reached, or by its own event", () => {
    for (const id of [...Object.keys(HEROES), "nobody"])
      for (const side of [0, 1] as const) {
        const { b, events, act } = trick(id, side);
        const shown = trickShows(act, events, b);
        let parts = 0;
        for (const part of act.trick) {
          const own = OWN[part.do];
          if (own) expect(events.some((e) => e.e === own), `${id}, side ${side}`).toBe(true);
          else if (part.do === "wall") expect(b.walls.length, id).toBeGreaterThan(0);
          else parts++;
        }
        expect(shown.length, `${id}, side ${side}`).toBe(parts * Math.max(1, new Set(act.units).size));
      }
  });

  it("shows no blow on a shielded piece, and gives away none of theirs you can't see", () => {
    const { b, events, act } = trick("t-rex", 0);
    expect(trickShows(act, events, b).map((s) => s.id)).toEqual(["burst"]);
    expect(trickShows(act, events.filter((e) => e.e !== "hurt"), b)).toEqual([]);
    b.units.find((u) => u.id === act.units[0])!.on.push({ effect: "hidden", left: 9 });
    expect(trickShows(act, events, b)).toEqual([]);
  });

  it("shows each part on the side it's for, and sounds only what has no event of its own", () => {
    const { b, events, act } = trick("gingerbread", 0);
    const both: Acted = { ...act, units: b.units.map((u) => u.id), trick: [act.trick[0]!, { do: "status", who: "yours", where: "file", status: "strong", steps: 9 }] };
    expect(trickShows(both, events, b).map((s) => [s.id, s.side]).sort()).toEqual([["frost", 1], ["wound", 0], ["wound", 0]]);
    expect(trickSounds(both)).toEqual(["frost", "card"]);
    expect(trickSounds({ ...act, units: [] })).toEqual([]);
    expect(trickSounds(trick("goose", 0).act)).toEqual([]);
  });
});
