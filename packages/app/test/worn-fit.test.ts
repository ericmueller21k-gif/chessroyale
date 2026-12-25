import { describe, expect, it } from "vitest";
import { ITEM_DEFS, type ItemLook } from "@chessroyale/core";
import { CAP, FRAMES, HOOD_EARS, TALL, fitOn, frameOn, hatAtCap, headTop, hoodEars } from "../src/components/Items.tsx";

/** Where a height in a drawing lands under its transform. */
const under = (transform: string | undefined, y: number) => {
  if (!transform) return y;
  const m = /^translate\(\S+ (\S+)\)(?: scale\((?:\S+ )?(\S+)\))?$/.exec(transform)!;
  return Number(m[1]) + y * Number(m[2] ?? 1);
};
const HOOD = "easter-bunny-hood";
/** The top of a head item worn on a skin. (One not listed as tall by its frame, which leaves a little room over the drawing.) */
const topOn = (skin: string | undefined, def: string) => under(fitOn(skin, "head", def), def === HOOD ? under(hoodEars(skin), HOOD_EARS.top) : TALL[def] ?? FRAMES[def]![1] + 1);

describe("head items on every skin (Dec 24: bunny ears, the bunny hood and the hat's rabbit were cut off flat on the snowman and the gingerbread man)", () => {
  const heads = ITEM_DEFS.filter((d) => d.slot === "head").map((d) => d.id);
  const skins = [undefined, ...ITEM_DEFS.filter((d) => d.slot === "skin").map((d) => d.id)];
  const look = (skin: string | undefined, head?: string, ride?: string) => ({ ...(skin && { skin: { def: skin } }), ...(head && { head: { def: head } }), ...(ride && { ride: { def: ride } }) }) as unknown as ItemLook;

  it("none rises past the cap that cuts it: a tall one is drawn smaller there, the bunny hood's ears alone", () => {
    const cut = skins.flatMap((s) => heads.filter((h) => topOn(s, h) < CAP - 0.05).map((h) => `${h} on ${s ?? "the pawn"}`));
    expect(cut).toEqual([]);
  });

  it("each keeps its own size on the pawn and the skins that show it; only the snowman and the gingerbread man have smaller ones", () => {
    const smaller = skins.filter((s) => hoodEars(s) || heads.some((h) => fitOn(s, "head", h).includes("scale")));
    expect(smaller).toEqual(["snowman", "gingerbread"]);
  });

  it("the bunny hood keeps its own size on every skin, so the face shows whole in it", () => {
    for (const s of skins) {
      expect(fitOn(s, "head", HOOD), s ?? "the pawn").not.toContain("scale");
      // (Its box too, where its sparkle goes: the twinkle rose over the ears, into home's "View profile".)
      expect(under(fitOn(s, "head", HOOD), frameOn(s, HOOD)[1]), s ?? "the pawn").toBeGreaterThanOrEqual(CAP);
    }
  });

  it("home's pawn makes room only for a hat at the top of its box: none without one, nor on a ride", () => {
    for (const s of skins) for (const h of heads) expect(headTop(s, h), `${h} on ${s ?? "the pawn"}`).toBeCloseTo(topOn(s, h), 1);
    for (const h of [HOOD, "bunny-ears", "rabbit-top-hat"]) expect(hatAtCap(look(undefined, h)), h).toBe(true);
    for (const s of skins) expect(hatAtCap(look(s)), s ?? "the pawn").toBe(false);
    expect(hatAtCap(look(undefined, "santa-hat"))).toBe(false);
    expect(hatAtCap(look("snowman", HOOD, "moon-ride"))).toBe(false);
  });
});
