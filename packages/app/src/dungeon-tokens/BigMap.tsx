/**
 * The big map (Eric, Dec 19: "Need to be able to tap mini map to see where you've already been otherwise could get lost"). Tapping the
 * minimap opens the maze over the screen: only the tiles you've seen (the minimap's fog), you, your trail (the tiles you've walked,
 * `Run.trail`), the minions (a beaten one greyed), the presents (an opened one an outline) and the pieces to pick up. It's cropped to
 * what you've seen with a tile of margin (`seenBox`), so what you've walked fills the map's box however long the maze is. A tap
 * anywhere or Close shuts it, and nothing under it takes a tap meanwhile. One canvas, drawn as it opens and again only if the run or
 * the window's size changes; never in a frame loop.
 */
import { useLayoutEffect, useRef } from "preact/hooks";
import { t, type Key } from "../i18n/index.ts";
import { COLOR, FOG, PICKUP, YOU } from "./minimap.ts";
import { isGoal, kindAt, type Place, type Tile } from "./rules.ts";
import { keyOf, type Run } from "./state.ts";

const TRAIL = "#2f7fe8";
const MINION = "#b03030";
const SIDE = "#ff9f1c";
const BEATEN = "#7d828c";
const PRESENT = "#e0483c";
const GOLDEN = "#ffd84a";
const GOAL = "#f3d36b";

/** The part of the maze the big map shows: the tiles seen and where you stand, with a tile of margin, kept inside the maze. */
export interface Box {
  c0: number;
  r0: number;
  c1: number;
  r1: number;
}

export function seenBox(p: Place, seen: string, at: Tile): Box {
  let c0 = at.c;
  let c1 = at.c;
  let r0 = at.r;
  let r1 = at.r;
  for (let r = 0; r < p.d; r++)
    for (let c = 0; c < p.w; c++) {
      if (seen[r * p.w + c] !== "1") continue;
      if (c < c0) c0 = c;
      if (c > c1) c1 = c;
      if (r < r0) r0 = r;
      if (r > r1) r1 = r;
    }
  return { c0: Math.max(0, c0 - 1), r0: Math.max(0, r0 - 1), c1: Math.min(p.w - 1, c1 + 1), r1: Math.min(p.d - 1, r1 + 1) };
}

/** Draws the big map of `run` on `cv`, its seen part (`seenBox`) fitted to `boxW` by `boxH` CSS px at `dpr`. Returns the tile's size (CSS px). */
export function drawBigMap(cv: HTMLCanvasElement, p: Place, run: Run, boxW: number, boxH: number, dpr: number): number {
  const at = run.fight?.at ?? run.at;
  const b = seenBox(p, run.seen, at);
  const cols = b.c1 - b.c0 + 1;
  const rows = b.r1 - b.r0 + 1;
  const tile = Math.max(4, Math.floor(Math.min(boxW / cols, boxH / rows)));
  const T = tile * dpr;
  cv.width = Math.round(cols * T);
  cv.height = Math.round(rows * T);
  cv.style.width = `${cols * tile}px`;
  cv.style.height = `${rows * tile}px`;
  cv.dataset.box = `${b.c0},${b.r0},${b.c1},${b.r1}`;
  const g = cv.getContext("2d");
  if (!g) return tile;
  g.fillStyle = FOG;
  g.fillRect(0, 0, cv.width, cv.height);
  const seen = (c: number, r: number) => run.seen[r * p.w + c] === "1";
  const x0 = (c: number) => (c - b.c0) * T;
  const y0 = (r: number) => (b.r1 - r) * T;
  const dot = (t: Tile, rad: number, fill: string, stroke?: string) => {
    g.beginPath();
    g.arc(x0(t.c) + T / 2, y0(t.r) + T / 2, rad * T, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
    if (stroke) {
      g.lineWidth = Math.max(1, T * 0.1);
      g.strokeStyle = stroke;
      g.stroke();
    }
  };
  const box = (t: Tile, color: string, open: boolean) => {
    const m = T * 0.2;
    if (open) {
      g.lineWidth = Math.max(1, T * 0.12);
      g.strokeStyle = color;
      g.strokeRect(x0(t.c) + m, y0(t.r) + m, T - 2 * m, T - 2 * m);
    } else {
      g.fillStyle = color;
      g.fillRect(x0(t.c) + m, y0(t.r) + m, T - 2 * m, T - 2 * m);
    }
  };
  // The tiles you've seen, then your trail on them.
  for (let r = b.r0; r <= b.r1; r++)
    for (let c = b.c0; c <= b.c1; c++) {
      if (!seen(c, r)) continue;
      g.fillStyle = isGoal(p, { c, r }) ? GOAL : COLOR[kindAt(p, c, r)];
      g.fillRect(x0(c), y0(r), T, T);
    }
  for (let r = b.r0; r <= b.r1; r++) for (let c = b.c0; c <= b.c1; c++) if (seen(c, r) && run.trail[r * p.w + c] === "1") dot({ c, r }, 0.2, TRAIL);
  // Presents, minions, then you on top.
  for (const t of p.presents) if (seen(t.c, t.r)) box(t, PRESENT, run.opened.includes(keyOf(t)));
  if (p.golden && seen(p.golden.c, p.golden.r)) box(p.golden, GOLDEN, run.opened.includes(keyOf(p.golden)));
  for (const k of p.pickups)
    if (seen(k.c, k.r) && !run.grabbed.includes(keyOf(k))) {
      // (A piece to pick up: a diamond.)
      const cx = x0(k.c) + T / 2;
      const cy = y0(k.r) + T / 2;
      const h = T * 0.34;
      g.beginPath();
      g.moveTo(cx, cy - h);
      g.lineTo(cx + h, cy);
      g.lineTo(cx, cy + h);
      g.lineTo(cx - h, cy);
      g.closePath();
      g.fillStyle = PICKUP;
      g.fill();
    }
  // (The boss isn't on the map until he's beaten: he's hidden in the blizzard.)
  for (const m of p.minions) if (seen(m.c, m.r) && (!m.boss || run.beaten.includes(m.id))) dot(m, 0.36, run.beaten.includes(m.id) ? BEATEN : m.side ? SIDE : MINION);
  dot(at, 0.38, YOU, "#ffffff");
  return tile;
}

/** What a mark on the big map means: its legend (`tokens`: a mark only where you move by tokens; a maze you run through has none). */
const LEGEND: readonly { label: Key; cls: string; tokens?: boolean }[] = [
  { label: "dungeon.keyYou", cls: "dt-k-you" },
  { label: "dungeon.keyTrail", cls: "dt-k-trail" },
  { label: "dungeon.keyMinion", cls: "dt-k-minion" },
  { label: "dungeon.keyBeaten", cls: "dt-k-beaten" },
  { label: "dungeon.keyPresent", cls: "dt-k-present", tokens: true },
  { label: "dungeon.keyOpened", cls: "dt-k-opened", tokens: true },
  { label: "dungeon.keyPickup", cls: "dt-k-pickup", tokens: true },
];

/** (Tests) How many times the big map was drawn since the page loaded. */
let draws = 0;

export function BigMap({ place, run, onClose }: { place: Place; run: Run; onClose: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const area = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const draw = () => {
      const a = area.current;
      const c = cv.current;
      if (!a || !c) return;
      drawBigMap(c, place, run, a.clientWidth, a.clientHeight, Math.min(2, devicePixelRatio || 1));
      c.dataset.draws = String(++draws);
    };
    draw();
    addEventListener("resize", draw);
    return () => removeEventListener("resize", draw);
  }, [run]);
  return (
    <div class="dt-bigmap" role="dialog" aria-label={t("dungeon.mapOf")} onClick={onClose}>
      <div class="dt-bigmap-head">
        <span class="dt-bigmap-title">{t("dungeon.map")}</span>
        <button type="button" class="fd-icon-btn" aria-label={t("dungeon.close")} onClick={onClose}>
          ✕
        </button>
      </div>
      <div ref={area} class="dt-bigmap-area">
        <canvas ref={cv} data-testid="dt-bigmap" />
      </div>
      <ul class="dt-bigmap-key">
        {LEGEND.filter((k) => !k.tokens || !place.run).map((k) => (
          <li key={k.cls}>
            <span class={`dt-k ${k.cls}`} />
            {t(k.label)}
          </li>
        ))}
      </ul>
    </div>
  );
}
