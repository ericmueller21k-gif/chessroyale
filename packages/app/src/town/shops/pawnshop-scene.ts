/**
 * The town shop's room as a scene (Dec 12): its two side walls, each one surface with its shelves (side-walls.ts), as the Battle Tower's
 * lobby's are; and what stands still in it, each a picture made once as the room loads, drawn among its pieces by its row: the two
 * shoppers (a pawn in a Beanie and Scarf by the God King's stand, one in a Party Hat by the season's stall), the Fire & Ice Crown and the
 * Parrot on the plinths, and three items on each low table by the way in (Pirate Hat, Little Crown, Wizard Hat; Party Hat, Dark Shades,
 * Santa Hat). Every item is the game's own art (components/Items.tsx, through you-look.ts `dressedPawn`), drawn at a pawn's size.
 * Display only: none of it is tapped, nobody walks through the shoppers (the art's `standing`). Each is made
 * from its shapes at the size it shows (sharp-you.ts `SharpPic`): the room's sheet figures are pixel art, these are the items' own art.
 */
import { ITEM_COLORS, itemDef, type ItemLook, type ItemSlot } from "@chessroyale/core";
import { TOWN_FEEL } from "../feel.ts";
import { PAWN_FOOT } from "../render.ts";
import { SharpPic, fits, putWhole } from "../sharp-you.ts";
import { dressedPawn } from "../you-look.ts";
import type { FxDraw } from "./ShopRoom.tsx";
import type { RoomKit, RoomScene } from "./room-kit.ts";
import { sideWalls } from "./side-walls.ts";
import { SHOP_PAWNSHOP_LOW_TOP, SHOP_PAWNSHOP_N, SHOP_PAWNSHOP_PLINTH_TOP, SHOP_PAWNSHOP_SHOPPERS, SHOP_PAWNSHOP_SIDE_WALL_GRID, SHOP_PAWNSHOP_WALL_H } from "./pawnshop-art.ts";

const SQ = 37;

/** A look of items, each in its first color. */
const lookOf = (...ids: string[]): ItemLook =>
  Object.fromEntries(ids.map((id) => [itemDef(id)!.slot as ItemSlot, { def: id, color: ITEM_COLORS[0]!.id, color2: ITEM_COLORS[1]!.id, blemish: 0, seed: 0 }]));

/** A picture of what's drawn, cropped to it, and its foot (its bottom's middle) in its pixels. */
interface Pic {
  img: HTMLCanvasElement;
  fx: number;
  fy: number;
}

/** A dressed pawn's picture, its feet where the town's pawn has them, drawn at your pawn's size in a room. */
async function pawnPic(look: ItemLook, px: number): Promise<Pic | null> {
  const art = await dressedPawn(look, { side: "light", tint: null }, px);
  if (!art) return null;
  const kk = 1 + 2 * art.pad;
  const S = art.img.width;
  return { img: art.img, fx: S / 2, fy: ((art.pad + PAWN_FOOT) / kk) * S };
}

/** An item alone (a pawn's item with no pawn), cropped to it, at a pawn's size: its foot the middle of its bottom row. */
async function itemPic(id: string, px: number): Promise<Pic | null> {
  const art = await dressedPawn(lookOf(id), null, px);
  if (!art) return null;
  const src = art.img;
  const g = src.getContext("2d")!;
  const { data, width: w, height: h } = g.getImageData(0, 0, src.width, src.height);
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (data[(y * w + x) * 4 + 3]! > 24) ((x0 = Math.min(x0, x)), (y0 = Math.min(y0, y)), (x1 = Math.max(x1, x)), (y1 = Math.max(y1, y)));
  if (x1 < 0) return null;
  const out = document.createElement("canvas");
  out.width = x1 - x0 + 1;
  out.height = y1 - y0 + 1;
  out.getContext("2d")!.drawImage(src, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return { img: out, fx: out.width / 2, fy: out.height };
}

/** Where each thing stands: its square (fractions allowed), how high over its foot (room pixels), its picture. */
interface Thing {
  c: number;
  r: number;
  up: number;
  pic: SharpPic<Pic>;
}

/** The room's scene: made as the room loads (every picture painted then), so nothing is made while it shows. */
export async function pawnShopFx(): Promise<RoomScene> {
  const [a, b] = SHOP_PAWNSHOP_SHOPPERS;
  const P = SHOP_PAWNSHOP_PLINTH_TOP;
  const L = SHOP_PAWNSHOP_LOW_TOP;
  const things: Thing[] = (
    [
      [a!.c, a!.r, 0, (px) => pawnPic(lookOf("beanie", "scarf"), px)],
      [b!.c, b!.r, 0, (px) => pawnPic(lookOf("party-hat"), px)],
      [2, 6, P, (px) => itemPic("fire-ice-crown", px)],
      [7, 6, P, (px) => itemPic("parrot", px)],
      [1.05, 8, L, (px) => itemPic("pirate-hat", px)],
      [1.5, 8, L, (px) => itemPic("little-crown", px)],
      [1.95, 8, L, (px) => itemPic("wizard-hat", px)],
      [7.05, 8, L, (px) => itemPic("party-hat", px)],
      [7.5, 8, L, (px) => itemPic("dark-shades", px)],
      [7.95, 8, L, (px) => itemPic("santa-hat", px)],
    ] as [number, number, number, (px: number) => Promise<Pic | null>][]
  ).map(([c, r, up, make]) => ({ c, r, up, pic: new SharpPic(make) }));
  const walls = { z: 0.01, draw: sideWalls(SHOP_PAWNSHOP_SIDE_WALL_GRID, SHOP_PAWNSHOP_N, SHOP_PAWNSHOP_WALL_H) };
  return (R: RoomKit) => {
    /** A thing at its foot, raised `up` room pixels (on its plinth or table), made from its shapes at a pawn's size there; a shopper's shadows the town's. */
    const drawThing = (d: FxDraw, t: Thing, now: number) => {
      if (!R.P(t.c, t.r)) return;
      const pt = R.pt;
      const px = TOWN_FEEL.youSquares * pt.k * d.dpr;
      const got = t.pic.at(px, now);
      if (!got) return;
      const { img, fx, fy } = got.pic;
      const s = (fits(got.px, px) ? 1 : px / got.px) / d.dpr;
      if (!t.up) R.drawShadows(pt.x, pt.y, img.width * s * 0.45);
      const [x, y] = [pt.x - fx * s, pt.y - t.up * (pt.k / SQ) - fy * s];
      d.g.imageSmoothingEnabled = true;
      if (fits(got.px, px)) putWhole(d.g, img, d.dpr, x, y);
      else d.g.drawImage(img, x, y, img.width * s, img.height * s);
    };
    // (Each just south of its piece's row, so it draws over the plinth or table it stands on; the list made once.)
    const list = [walls, ...things.map((t) => ({ z: t.r + (t.up ? 0.02 : 0), draw: (d: FxDraw, now: number) => drawThing(d, t, now) }))];
    return {
      figures: () => list,
      hooks: { __shopShop: () => ({ things: things.map((t) => ({ at: [t.c, t.r], up: t.up })) }) },
    };
  };
}
