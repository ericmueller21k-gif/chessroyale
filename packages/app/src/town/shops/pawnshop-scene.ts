/**
 * The town shop's room as a scene (Dec 12): its two side walls, each one surface with its shelves (side-walls.ts), as the Battle Tower's
 * lobby's are; and what stands still in it, each a picture made once as the room loads, drawn among its pieces by its row: the two
 * shoppers (a pawn in a Beanie and Scarf by the God King's stand, one in a Party Hat by the season's stall), the Fire & Ice Crown and the
 * Parrot on the plinths, and three items on each low table by the way in (Pirate Hat, Little Crown, Wizard Hat; Party Hat, Dark Shades,
 * Santa Hat). Every item is the game's own art (components/Items.tsx, through you-look.ts `dressedPawn`), drawn at a pawn's size.
 * Display only: none of it is tapped, nobody walks through the shoppers (the art's `standing`).
 */
import { ITEM_COLORS, itemDef, type ItemLook, type ItemSlot } from "@chessroyale/core";
import { TOWN_FEEL } from "../feel.ts";
import { PAWN_FOOT, PAWN_PX, pawnImage } from "../render.ts";
import { dressedPawn } from "../you-look.ts";
import type { RoomKit } from "./room-kit.ts";
import type { RoomScene } from "./room-kit.ts";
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
  /** Its pixels a room pixel (k for the room's figure list: 1 = the room's own pixels). */
  k: number;
}

/** A dressed pawn's picture, its feet where the town's pawn has them, drawn at your pawn's size in a room. */
async function pawnPic(look: ItemLook): Promise<Pic | null> {
  const art = await dressedPawn(look, pawnImage("light", null), PAWN_PX);
  if (!art) return null;
  const kk = 1 + 2 * art.pad;
  const S = art.img.width;
  return { img: art.img, fx: S / 2, fy: ((art.pad + PAWN_FOOT) / kk) * S, k: (TOWN_FEEL.youSquares * kk * SQ) / S };
}

/** An item alone (a pawn's item with no pawn), cropped to it, at a pawn's size: its foot the middle of its bottom row. */
async function itemPic(id: string): Promise<Pic | null> {
  const blank = document.createElement("canvas");
  blank.width = blank.height = PAWN_PX;
  const art = await dressedPawn(lookOf(id), blank, PAWN_PX);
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
  const kk = 1 + 2 * art.pad;
  return { img: out, fx: out.width / 2, fy: out.height, k: (TOWN_FEEL.youSquares * kk * SQ) / src.width };
}

/** Where each thing stands: its square (fractions allowed), how high over its foot (room pixels), its picture. */
interface Thing {
  c: number;
  r: number;
  up: number;
  pic: Pic;
}

/** The room's scene: made as the room loads (every picture painted then), so nothing is made while it shows. */
export async function pawnShopFx(): Promise<RoomScene> {
  const [a, b] = SHOP_PAWNSHOP_SHOPPERS;
  const P = SHOP_PAWNSHOP_PLINTH_TOP;
  const L = SHOP_PAWNSHOP_LOW_TOP;
  const asked: [number, number, number, Promise<Pic | null>][] = [
    [a!.c, a!.r, 0, pawnPic(lookOf("beanie", "scarf"))],
    [b!.c, b!.r, 0, pawnPic(lookOf("party-hat"))],
    [2, 6, P, itemPic("fire-ice-crown")],
    [7, 6, P, itemPic("parrot")],
    [1.05, 8, L, itemPic("pirate-hat")],
    [1.5, 8, L, itemPic("little-crown")],
    [1.95, 8, L, itemPic("wizard-hat")],
    [7.05, 8, L, itemPic("party-hat")],
    [7.5, 8, L, itemPic("dark-shades")],
    [7.95, 8, L, itemPic("santa-hat")],
  ];
  const pics = await Promise.all(asked.map((t) => t[3]));
  const things: Thing[] = asked.flatMap(([c, r, up], i) => (pics[i] ? [{ c, r, up, pic: pics[i]! }] : []));
  const walls = { z: 0.01, draw: sideWalls(SHOP_PAWNSHOP_SIDE_WALL_GRID, SHOP_PAWNSHOP_N, SHOP_PAWNSHOP_WALL_H) };
  return (R: RoomKit) => ({
    figures: () => [walls],
    collect: () => {
      for (const t of things) {
        const fg = R.fig();
        if (!fg) return;
        // (Just south of its piece's row, so it draws over the plinth or table it stands on.)
        Object.assign(fg, { img: t.pic.img, elf: false, sx: 0, sy: 0, w: t.pic.img.width, h: t.pic.img.height, fx: t.pic.fx, fy: t.pic.fy, k: t.pic.k, c: t.c, r: t.r, z: t.r + (t.up ? 0.02 : 0), flip: false, up: t.up, a: 1 });
      }
    },
    hooks: { __shopShop: () => ({ things: things.map((t) => ({ at: [t.c, t.r], up: t.up })) }) },
  });
}
