/**
 * Your figure as the town draws it (Town.tsx `dress`, `readyYou`): your look (shownLook: an outfit and any eyewear, your ride), your
 * pawn dressed in it, and your rider. Here so another screen can show the same figure (the token maze, Eric Dec 19: "the pawn should
 * run the same way they do in the town or if you have a rider etc, that stays the same"; dungeon-tokens/world.ts).
 */
import { ITEM_COLORS, PREVIEW_TOWN, itemDef, mountOf, secondColor, shownLook, sideOfPawn, type ItemLook } from "@chessroyale/core";
import { account, myPawnColor } from "../account.ts";
import { PREVIEW, TOWN_ASKED, townRideAsked } from "../test-switches.ts";
import { newView, setView, stepCams } from "./camera.ts";
import { SHOP_FEEL, TOWN_FEEL } from "./feel.ts";
import { PAWN_HEAD, PAWN_PX, loopAt, pawnImage, pawnSvg, type PlainPawn, type YouArt } from "./render.ts";
import { leaveRider, rideArt, shareRider, type Rider, type RiderPawn } from "./rides.ts";
import { dressedPawn, lookKey, offFace, offRide } from "./you-look.ts";

/** Your look as the town dresses you (dress(), readyYou): what's drawn (an outfit, Nov 10: only it and any eyewear, the outfit by the
 * rides' machinery: core's shownLook, mountOf), your ride, your pawn's color and the key your pictures are made for. */
export function yourLook() {
  const worn = shownLook(account().profile?.locker?.look);
  // (`?ride=<ride id>`, a test switch: on that ride, in the first item color, over whatever you wear; no outfit, which would hide it.)
  // (The preview, Eric Dec 7: your pawn on PREVIEW_TOWN's ride unless `?ride=` asks for another; the preview has no sign-in.)
  const asked = townRideAsked() ?? (PREVIEW ? PREVIEW_TOWN.ride : null);
  const look: ItemLook | null | undefined = asked && itemDef(asked)?.slot === "ride" ? { ...worn, outfit: undefined, ride: { def: asked, color: ITEM_COLORS[0]!.id, blemish: 0, seed: 0 } } : worn;
  const color = myPawnColor();
  const side: "light" | "dark" = color === "black" ? "dark" : "light";
  return { on: mountOf(look), color, side, key: `${side}|${lookKey(look)}`, wear: offRide(look) };
}
/**
 * The pixels a pawn's box your own pictures are made at (Eric, Dec 22: "whenever you zoom out, it won't look blurry no matter what. And
 * then you don't have to keep redrawing it if you change your zoom"): as big as the closest view in this window shows you, the street's
 * zoom steps or a room up close (every room's one camera), made once and only ever shrunk from there, each pixel of the screen the
 * average of what's under it (world/averaged.ts). Everyone else's stay PAWN_PX. It only grows: a window that got bigger, a sharper
 * screen (Town.tsx `resize`). At most TOWN_FEEL.youPxMost, for the memory: only a big window at a pixel ratio of 2 wants more.
 */
export function yourPx(): number {
  const ratio = Math.min(TOWN_ASKED.draw.dpr, devicePixelRatio || 1);
  const at = `${innerWidth}|${innerHeight}|${ratio}`;
  if (at === asked) return biggest;
  asked = at;
  const { streetZoomSteps: steps, camStreetTall, camStreetWide, camTall, camWide, youSquares, youPxMost } = TOWN_FEEL;
  const v = newView();
  setView(v, innerWidth, innerHeight, 0, 1, 0, 0, { tall: { ...camTall, ...SHOP_FEEL.close }, wide: { ...camWide, ...SHOP_FEEL.close } });
  let most = v.kf;
  for (let z = 0; z < steps.length; z++) {
    setView(v, innerWidth, innerHeight, 0, 1, 0, 0, stepCams(steps, z, { tall: { ...camStreetTall }, wide: { ...camStreetWide } }), z);
    most = Math.max(most, v.kf);
  }
  // (A multiple of 20: the margin round a dressed pawn, 0.15 of its box, is whole pixels then, so a ride's frame holds it exactly in place.)
  return (biggest = Math.max(biggest, Math.min(youPxMost, Math.ceil((youSquares * most * ratio) / 20) * 20)));
}
let asked = "";
let biggest = 0;
/**
 * A pawn's dressed picture, and (`riding`: its ride has a back view) the same seen from behind, its face items left off (Nov 1,
 * rides v2, the director's call: from behind a face item doesn't show, a hat does).
 */
export const dressed = (wear: ItemLook | null, plain: PlainPawn, riding: boolean, side: "w" | "b" = "w", play = !riding, px = PAWN_PX): Promise<[YouArt | null, YouArt | null]> => {
  // (`play`, Nov 27: an item that plays in the town painted as its loop's frames too. Not on a ride: the rider's frames carry the still.)
  const front = dressedPawn(wear, plain, px, side, play && !riding, riding);
  if (!riding || !wear?.face) return front.then((a) => [a, a]);
  return Promise.all([front, dressedPawn(offFace(wear), plain, px, side, false, true)]);
};
/**
 * A rider (rides.ts) for a pawn wearing `ride`: its dressed picture (or the plain pawn) on it, and from behind (`back`), shared
 * with anyone whose pawn looks the same (`pawnKey`: its side, tint and items); `done` once it's ready. Null if it isn't a ride.
 */
export const ride = (on: NonNullable<ItemLook["ride"]>, art: YouArt | null, back: YouArt | null, plain: PlainPawn, side: "w" | "b", pawnKey: string, done: (rd: Rider) => void, px?: number): Rider | null => {
  const ra = rideArt(on.def);
  const bare: RiderPawn = { img: pawnImage(plain.side, plain.tint, px), pad: 0, top: PAWN_HEAD - 0.75 / 45, svg: pawnSvg(plain), ...(px ? { px } : {}) };
  const colors = { color: on.color, color2: secondColor(on) ?? on.color, side };
  return ra ? shareRider(ra, colors, pawnKey, art ?? bare, back ?? art ?? bare, done) : null;
};

/** Your figure for a screen of its own: your plain pawn, dressed (null: nothing worn), and your rider (null: on foot; drawn once `ready`). */
export interface YouFigure {
  plain: HTMLCanvasElement;
  art: YouArt | null;
  rider: Rider | null;
  /** An item that plays in the town (Nov 27): its loop's frame at `now`, a patch over the dressed still (render.ts `loopAt`), or null. */
  loop: (now: number) => HTMLCanvasElement | null;
}
/** Done once your ride's or outfit's pictures are made (or didn't come: then you're drawn on foot), for a screen that waits for them. */
export const riderReady = (you: YouFigure): Promise<void> => new Promise((ok) => (you.rider ? you.rider.settled(ok) : ok()));
/**
 * Your figure made for a screen besides the town (the token maze): `ready` with your dressed pawn and your rider (its frames composed
 * in one go, rides.ts `hurry`; drawn from the frame they're ready), `done` gives your share of the rider back as the screen goes. A
 * guest, or nothing worn: the plain pawn on foot, the town's default.
 */
export function yourFigure(): { ready: Promise<YouFigure>; done: () => void } {
  const { on, color, side, wear } = yourLook();
  const plain: PlainPawn = { side, tint: null };
  const px = yourPx();
  let over = false;
  let rider: Rider | null = null;
  const ready = dressed(wear, plain, !!on, sideOfPawn(color), !on, px).then(([art, back]): YouFigure => {
    if (!over && on) {
      rider = ride(on, art, back, plain, sideOfPawn(color), `${side}||${lookKey(wear)}`, () => {}, px);
      rider?.hurry();
    }
    return { plain: pawnImage(side, null, px), art, rider, loop: (now) => loopAt(art?.loop, now) };
  });
  return {
    ready,
    done: () => {
      over = true;
      if (rider) leaveRider(rider);
      rider = null;
    },
  };
}
