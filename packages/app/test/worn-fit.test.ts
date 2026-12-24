import { describe, expect, it } from "vitest";
import { ITEM_DEFS } from "@chessroyale/core";
import { CAP, FRAMES, TALL, fitOn } from "../src/components/Items.tsx";

/** Where a height in an item's drawing lands on the pawn's square, worn on a skin. */
const landsAt = (skin: string | undefined, def: string, y: number) => {
  const m = /^translate\(\S+ (\S+)\)(?: scale\((\S+)\))?$/.exec(fitOn(skin, "head", def))!;
  return Number(m[1]) + y * Number(m[2] ?? 1);
};

describe("head items on every skin (Dec 24: bunny ears, the bunny hood and the hat's rabbit were cut off flat on the snowman and the gingerbread man)", () => {
  const heads = ITEM_DEFS.filter((d) => d.slot === "head").map((d) => d.id);
  const skins = [undefined, ...ITEM_DEFS.filter((d) => d.slot === "skin").map((d) => d.id)];

  it("none rises past the cap that cuts it: a tall one is drawn smaller there", () => {
    // (An item not listed as tall by its frame, which leaves a little room over the drawing.)
    const cut = skins.flatMap((s) => heads.filter((h) => landsAt(s, h, TALL[h] ?? FRAMES[h]![1] + 1) < CAP - 0.05).map((h) => `${h} on ${s ?? "the pawn"}`));
    expect(cut).toEqual([]);
  });

  it("each keeps its own size on the pawn and the skins that show it; only the snowman and the gingerbread man have smaller ones", () => {
    const smaller = skins.filter((s) => heads.some((h) => fitOn(s, "head", h).includes("scale")));
    expect(smaller).toEqual(["snowman", "gingerbread"]);
  });
});
