/**
 * The street town's minimap (Nov 5, brief-street-controls-map.md; minimap.ts draws it): small in the town's top right corner, partly
 * see-through, the whole town from above with your dot; a tap opens it large in the middle of the town's box (Eric: "If you tap the
 * minimap, it comes to the center of your screen … all of Chess Town … put the little icon of which boss is at which shop … the Colosseum,
 * the park … tap it again or tap away, back to normal size"), each boss home with its boss's small portrait (the chips' faces), the
 * Colosseum and the park as small icons, you as the dot, each with its name on a small plate (Eric, Dec 29; map-names.ts). A tap on it or anywhere outside it closes it; a tap on a boss's
 * portrait or its home's block (Eric, Nov 11) closes it and walks you to that home, as a tap on the home in the town would; a tap on
 * the park's icon walks you to the park (Nov 27); the shop (Dec 17) is a block as the homes are, and on the large map the bar's shop bag
 * in a ring, a tap on it walking you to the shop's door (`onHome("shop")`). While the Holiday Dungeon is open (Dec 18, `dungeon`:
 * dungeon-gate.ts) the large map marks its gate with a wreath in a ring, a tap on it walking you to the gate (`onHome("dungeon")`).
 * The map button in the town's icon row (TownChatTools) turns it off and on (per device; on by default). Street town only.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { OnTop } from "../back-steps.ts";
import { t } from "../i18n/index.ts";
import { TOWN_FEEL } from "./feel.ts";
import { nameFont, nameLine, namePlates, type NameSpot } from "./map-names.ts";
import { MAP_BOX, MAP_DOTS, MAP_DUNGEON, MAP_SHOP, MapDot, colosseumPoint, drawMap, dungeonPoint, mapHeight, mapOn, mapPoint, mapScale, onMapOn, parkPoint, shopPoint } from "./minimap.ts";

/** A home's portrait on the large map: where (in squares), its ring's color, and its face (the chip's: its boss's first idle frame). */
export interface MapFace {
  id: string;
  /** What its plate says: the boss's name, or the building's where nobody is out front. */
  name: string;
  x: number;
  y: number;
  color: string;
  img: HTMLCanvasElement;
  box: readonly [x: number, y: number, size: number];
}

/** Whether the map shows now, redrawing when it's turned. */
export function useMapOn(): boolean {
  const [v, set] = useState(mapOn);
  useEffect(() => {
    set(mapOn());
    return onMapOn(() => set(mapOn()));
  }, []);
  return v;
}

/** Sizes `cv` to show a map `w` css px wide (its device pixels too). */
function size(cv: HTMLCanvasElement, w: number): number {
  const dpr = mapDpr();
  const h = mapHeight(w);
  cv.width = Math.round(w * dpr);
  cv.height = Math.round(h * dpr);
  cv.style.width = `${w}px`;
  cv.style.height = `${h}px`;
  return dpr;
}
const mapDpr = () => Math.min(3, window.devicePixelRatio || 1);

/** The map's picture at `w` css px wide, on a canvas of its own (not in the page). Once a size. */
function picture(w: number): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  const dpr = size(cv, w);
  const g = cv.getContext("2d")!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawMap(g, mapScale(w));
  return cv;
}

export function TownMap({ hidden, faces, onHome, dungeon = false }: { hidden: boolean; faces: () => MapFace[]; onHome: (id: string) => void; dungeon?: boolean }) {
  const on = useMapOn();
  const [big, setBig] = useState(false);
  const [boxSize, setBoxSize] = useState<{ w: number; h: number; computer: boolean }>({ w: 0, h: 0, computer: false });
  /** The chat's box (in the town's box) as last laid out: the map keeps clear of it (null: the chat isn't showing). */
  const [chat, setChat] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const anchor = useRef<HTMLDivElement>(null);
  const small = useRef<HTMLButtonElement>(null);
  const smallCv = useRef<HTMLCanvasElement>(null);
  const bigCv = useRef<HTMLCanvasElement>(null);
  const bigYou = useRef<HTMLCanvasElement>(null);
  const bigBox = useRef<HTMLDivElement>(null);
  const show = on && !hidden;
  // The town's box: its size, and whether it's a computer's (in the front door's frame).
  useLayoutEffect(() => {
    const box = anchor.current?.closest<HTMLElement>(".town-box");
    if (!box) return;
    const chatEl = box.querySelector<HTMLElement>(".town-chat");
    const measure = () => {
      // (Read each time: the town lives on as the window crosses the frame's width.)
      const computer = !!box.closest(".town-screen.in-frame");
      setBoxSize((o) => (o.w === box.clientWidth && o.h === box.clientHeight && o.computer === computer ? o : { w: box.clientWidth, h: box.clientHeight, computer }));
      // (The chat's box as laid out: its size changes as it shows, hides or the box resizes. A chat carried over the map is the player's
      // choice: the map doesn't chase it.)
      const c = chatEl?.getBoundingClientRect();
      const b = box.getBoundingClientRect();
      const next = c && c.width > 0 ? { x: Math.round(c.left - b.left), y: Math.round(c.top - b.top), w: Math.round(c.width), h: Math.round(c.height) } : null;
      setChat((o) => (o === next || (o && next && o.x === next.x && o.y === next.y && o.w === next.w && o.h === next.h) ? o : next));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    if (chatEl) ro.observe(chatEl);
    return () => ro.disconnect();
  }, []);
  const f = TOWN_FEEL;
  const sw = Math.round(Math.min(f.mapMaxPx, Math.max(72, boxSize.w * (boxSize.computer ? f.mapShareComputer : f.mapShare))));
  const sh = mapHeight(sw);
  // Its top: the box's top right corner; where the chat's box reaches over that corner (a narrow computer frame, where the chat takes the
  // whole top), just under the chat instead, on the same right edge.
  const GAP = 8;
  const mapLeft = boxSize.w - GAP - sw - 2 * GAP;
  const top = chat && chat.y < GAP + sh + GAP && chat.x + chat.w > mapLeft ? chat.y + chat.h + GAP : GAP;
  // The small map: drawn once a size; its box kept for the chips and the test hooks (zero while it doesn't show).
  useLayoutEffect(() => {
    if (!show || !boxSize.w) {
      MAP_BOX.w = MAP_BOX.h = 0;
      return;
    }
    // (Its picture drawn once, and the canvas shows it with your dot drawn over it, again only as you move: MapDot.)
    const cv = smallCv.current!;
    const dot = new MapDot(cv, mapScale(sw), false, picture(sw), size(cv, sw));
    MAP_DOTS.add(dot);
    const el = small.current!;
    const box = el.closest<HTMLElement>(".town-box")!;
    const a = el.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    Object.assign(MAP_BOX, { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height });
    return () => {
      MAP_DOTS.delete(dot);
      MAP_BOX.w = MAP_BOX.h = 0;
    };
  }, [show, sw, top, boxSize.w, boxSize.h]);
  // The large map: the whole town in the middle of the box, as big as it fits.
  const bw0 = Math.min(f.mapBigMaxPx, Math.floor(Math.min(boxSize.w, boxSize.h) * f.mapBigShare));
  const bw = mapHeight(bw0) > boxSize.h * f.mapBigShare ? Math.floor((bw0 * boxSize.h * f.mapBigShare) / mapHeight(bw0)) : bw0;
  const bs = mapScale(bw);
  useLayoutEffect(() => {
    if (!big || !bw) return;
    const cv = bigCv.current!;
    size(cv, bw);
    cv.getContext("2d")!.drawImage(picture(bw), 0, 0);
    // (Your dot on a see-through canvas of its own over the portraits, where its element was.)
    const you = bigYou.current!;
    const dot = new MapDot(you, bs, true, null, size(you, bw));
    MAP_DOTS.add(dot);
    return () => void MAP_DOTS.delete(dot);
  }, [big, bw]);
  // (Escape closes the large map; turning the map off or going inside closes it too. The key in a layout effect, as every pop-up's:
  // an effect waits for a paint, and an Escape pressed as it opened was lost: LESSONS.md, Nov 11.)
  useLayoutEffect(() => {
    if (!big) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setBig(false);
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [big]);
  useEffect(() => {
    if (!show) setBig(false);
  }, [show]);
  const pt = { x: 0, y: 0 };
  const faceSize = Math.round(Math.max(20, Math.min(40, bs * 3.4)));
  const spots = big && show ? faces().map((face) => (mapPoint(face.x, face.y, bs, pt), { face, x: pt.x, y: pt.y })) : [];
  const iconPx = Math.round(Math.max(18, Math.min(34, bs * 2.8)));
  const park = (parkPoint(bs, pt), { ...pt });
  const col = (colosseumPoint(bs, pt), { ...pt });
  // (The shop's lot runs across the town's east-west seam: its bag is held inside the map's edge, whole.)
  const shop = (shopPoint(bs, pt), { x: Math.max(iconPx / 2, Math.min(bw - iconPx / 2, pt.x)), y: pt.y });
  // (The Holiday Dungeon's gate, while it's open: a wreath on the map's top edge, west of the Colosseum's.)
  const gate = dungeon && MAP_DUNGEON ? (dungeonPoint(bs, pt), { x: pt.x, y: pt.y + iconPx / 4 }) : null;
  // The names, each on its plate. (Measured as they're drawn: the page's own font.)
  const nameSpots: NameSpot[] = big && show ? [
    ...spots.map((m) => ({ id: m.face.id, name: m.face.name, x: m.x, y: m.y, r: faceSize / 2 })),
    { id: "park", name: t("town.mapPark"), ...park, r: iconPx / 2 },
    { id: "colosseum", name: t("town.mapColosseum"), ...col, r: iconPx / 2 },
    ...(MAP_SHOP ? [{ id: "shop", name: t("town.shop"), ...shop, r: iconPx / 2, over: true }] : []),
    ...(gate ? [{ id: "dungeon", name: t("town.mapDungeon"), ...gate, r: iconPx / 2 }] : []),
  ] : [];
  const font = nameFont(bs);
  const names = nameSpots.length ? namePlates(nameSpots, bw, font, textWidth(`700 ${font}px ${getComputedStyle(anchor.current!).fontFamily}`)) : [];
  // A tap closes the large map; on a boss's portrait or the park's icon or its home's block (within 2 squares of the home's middle, or the portrait's
  // reach if that's more), the nearest such home (or the park) is walked to.
  const tapBig = (e: MouseEvent) => {
    setBig(false);
    const b = bigBox.current?.getBoundingClientRect();
    if (!b) return;
    const x = e.clientX - b.left;
    const y = e.clientY - b.top;
    const reach = Math.max(faceSize / 2, 2 * bs);
    let best: string | null = null;
    let bestD = reach;
    for (const m of [...spots.map((m) => ({ id: m.face.id, x: m.x, y: m.y })), { id: "park", ...park }, ...(MAP_SHOP ? [{ id: "shop", ...shop }] : []), ...(gate ? [{ id: "dungeon", ...gate }] : [])]) {
      const d = Math.hypot(m.x - x, m.y - y);
      if (d <= bestD) {
        best = m.id;
        bestD = d;
      }
    }
    if (best) onHome(best);
  };
  return (
    <div class="tm-root" ref={anchor}>
      {show && (
        <button type="button" class="tm-small" ref={small} aria-label={t("town.openMap")} style={{ top: `${top}px`, width: `${sw}px`, height: `${sh}px`, opacity: f.mapOpacity }} onClick={() => setBig(true)}>
          {/* (The map's picture and your dot, both drawn on this canvas: MapDot.) */}
          <canvas ref={smallCv} aria-hidden="true" />
        </button>
      )}
      {big && show && (
        <div class="tm-scrim" role="dialog" aria-label={t("town.mapOfTown")} onClick={(e) => tapBig(e)}>
          <OnTop close={() => setBig(false)} />
          <div class="tm-big" ref={bigBox} style={{ width: `${bw}px`, height: `${mapHeight(bw)}px` }}>
            <canvas ref={bigCv} aria-hidden="true" />
            {/* (Before the faces, so a face is always over a plate.) */}
            {names.map((n) => (
              <div class="tm-name" key={n.id} data-name={n.id} style={{ left: `${n.x}px`, top: `${n.y}px`, width: `${n.w}px`, height: `${n.h}px`, fontSize: `${font}px`, lineHeight: `${nameLine(font)}px` }}>
                {n.lines.map((l) => (
                  <div key={l}>{l}</div>
                ))}
              </div>
            ))}
            {spots.map((m) => (
              <Face key={m.face.id} face={m.face} x={m.x} y={m.y} size={faceSize} />
            ))}
            <ParkIcon x={park.x} y={park.y} size={iconPx} />
            <ColosseumIcon x={col.x} y={col.y} size={iconPx} />
            {MAP_SHOP && <ShopIcon x={shop.x} y={shop.y} size={iconPx} />}
            {gate && <WreathIcon x={gate.x} y={gate.y} size={iconPx} />}
            <canvas class="tm-you" ref={bigYou} aria-hidden="true" />
          </div>
        </div>
      )}
    </div>
  );
}

/** How wide a text is drawn in `font`. */
function textWidth(font: string): (text: string) => number {
  const g = document.createElement("canvas").getContext("2d")!;
  g.font = font;
  return (text) => g.measureText(text).width;
}

/** A boss's portrait in a ring of its home's color, as its chip shows it (drawn once, as the large map opens). */
function Face({ face, x, y, size }: { face: MapFace; x: number; y: number; size: number }) {
  const cv = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = cv.current!;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    c.width = c.height = Math.round(size * dpr);
    const g = c.getContext("2d")!;
    g.imageSmoothingEnabled = false;
    g.drawImage(face.img, face.box[0], face.box[1], face.box[2], face.box[2], 0, 0, c.width, c.height);
  }, [face.img, size]);
  return (
    <div class="tm-face" data-home={face.id} style={{ left: `${x}px`, top: `${y}px`, width: `${size}px`, height: `${size}px`, "--town-chip": face.color } as Record<string, string>}>
      <canvas ref={cv} aria-hidden="true" />
    </div>
  );
}

/** The park: a small chessboard, its chess tables (Eric, Nov 27: "a couple little chessboard indicators"; no words). */
function ParkIcon({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <svg class="tm-icon tm-park" data-icon="park" viewBox="0 0 24 24" width={size} height={size} style={{ left: `${x}px`, top: `${y}px` }} aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="#f6f1e4" stroke="#3d6b2c" stroke-width="1.5" />
      <rect x="6" y="6" width="12" height="12" fill="#efe0bd" stroke="#3d6b2c" stroke-width="1" />
      <path d="M6 6h3v3H6zM12 6h3v3h-3zM9 9h3v3H9zM15 9h3v3h-3zM6 12h3v3H6zM12 12h3v3h-3zM9 15h3v3H9zM15 15h3v3h-3z" fill="#3d6b2c" />
    </svg>
  );
}

/** The shop (Dec 17): the bar's Shop & crates bag (FrontDoor.tsx `ShopIcon`) in the shop's emerald and gold (no words). */
function ShopIcon({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <svg class="tm-icon tm-shop" data-icon="shop" viewBox="0 0 24 24" width={size} height={size} style={{ left: `${x}px`, top: `${y}px` }} aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="#f6f1e4" stroke="#1d5a45" stroke-width="1.5" />
      <path d="M6.5 9h11l-.8 9.2a.8.8 0 0 1-.8.7H8.1a.8.8 0 0 1-.8-.7z" fill="#2b7a5d" stroke="#1d5a45" stroke-width="1" stroke-linejoin="round" />
      <path d="M9.6 10.6V8.4a2.4 2.4 0 0 1 4.8 0v2.2" fill="none" stroke="#b98a2e" stroke-width="1.5" stroke-linecap="round" />
    </svg>
  );
}

/** The Holiday Dungeon's gate (Dec 18): a wreath with its bow, the gate's own in town (wall.ts `dress`), in a ring (no words). */
function WreathIcon({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <svg class="tm-icon tm-dungeon" data-icon="dungeon" viewBox="0 0 24 24" width={size} height={size} style={{ left: `${x}px`, top: `${y}px` }} aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="#f6f1e4" stroke="#1f5c2c" stroke-width="1.5" />
      <circle cx="12" cy="11" r="5" fill="none" stroke="#2f7d3a" stroke-width="3.4" />
      <circle cx="12" cy="11" r="5" fill="none" stroke="#58b560" stroke-width="1" stroke-dasharray="1.6 2.4" />
      <path d="M9 7.2h.01M15.6 9.4h.01M8.2 12.6h.01" stroke="#d8453a" stroke-width="1.8" stroke-linecap="round" />
      <path d="M12 16.3l-3.4-1.9v3.8zM12 16.3l3.4-1.9v3.8z" fill="#d8453a" stroke="#a52d27" stroke-width="0.6" stroke-linejoin="round" />
      <circle cx="12" cy="16.3" r="1.1" fill="#a52d27" />
    </svg>
  );
}

/** The Colosseum: its arches, small, on its band (no words). */
function ColosseumIcon({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <svg class="tm-icon tm-col" data-icon="colosseum" viewBox="0 0 24 24" width={size} height={size} style={{ left: `${x}px`, top: `${y}px` }} aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="#f6f1e4" stroke="#6f5530" stroke-width="1.5" />
      <path d="M4.5 17.5V9.2C4.5 7.7 8 6.4 12 6.4s7.5 1.3 7.5 2.8v8.3z" fill="#d8bd86" stroke="#6f5530" stroke-width="1" />
      <path d="M4.5 12.4h15" stroke="#6f5530" stroke-width="0.9" />
      <path d="M6.6 17.5v-2.6a1.1 1.1 0 0 1 2.2 0v2.6M10.9 17.5v-2.6a1.1 1.1 0 0 1 2.2 0v2.6M15.2 17.5v-2.6a1.1 1.1 0 0 1 2.2 0v2.6" fill="#6f5530" />
      <path d="M6.6 11.2v-1.3a1.1 1.1 0 0 1 2.2 0v1.3M10.9 11.2v-1.3a1.1 1.1 0 0 1 2.2 0v1.3M15.2 11.2v-1.3a1.1 1.1 0 0 1 2.2 0v1.3" fill="#6f5530" />
    </svg>
  );
}
