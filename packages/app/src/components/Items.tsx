import { render, type ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { CHRISTMAS_LIGHTS, PAWN_OUTLINE_ON_BLACK, aboveHat, behindPiece, crateBoardOf, isShiny, ownColors, secondColor, showsPurity, shownLook, smileyExpression, type ItemLook, type ItemSlot, type WornSlot } from "@chessroyale/core";
import { LINE, Region, Sparkle, darken, isLight, lighten, lw, mirror, usePaint as paintIn, type Finish, type Paint } from "./item-paint.tsx";

import { HIDE_ALL, type RiderDraft } from "./rides/kit.ts";
import { loadRide, rideCells, rideDrawing, useRide } from "./rides/load.ts";
import type { RideCells } from "../town/ride-cells.ts";
import { rideScale, scaledAt, scaledSeat, seatAnchor } from "./rides/scale.ts";
import { TokenArt } from "./TokenArt.tsx";
import { artKept, artKey, drawLater, inIdle, keepArt, keptArt } from "./item-art-cache.ts";

export { type Finish } from "./item-paint.tsx";
export { blotchPath } from "./blotches.ts";

/**
 * Crate items, drawn. Every item is drawn once, on a pawn's 100 × 100 square (head centered at 50, 20), with its
 * *paint regions* marked: those get the item's color automatically, then its blemish (dark blotches over exactly
 * that share of the color, shaped by the item's seed; at 0% purity, all of it, a darker shade) and, at 90%+
 * purity, a sweeping shine. Outlines and fixed parts (white fur, coal, ice) stay as drawn. A new item is one
 * drawing; every color comes free.
 */

/** An item's paint, its shine rolling across the item's own box (SHINE_BOX, or its frame). */
const usePaint = (finish: Finish, def: string): Paint => paintIn(finish, SHINE_BOX[def] ?? FRAMES[def] ?? [0, 0, 100, 100]);

// ---------------- The items ----------------

function SantaHat({ p }: { p: Paint }) {
  return (
    <g>
      <Region p={p} name="cone" d={["M37 21 Q39 6 54 5 Q67 5 72 15 L67 18 Q62 12 56 12 Q61 16 63 21 Z"]} />
      <rect x="33" y="18" width="34" height="8" rx="4" fill="#f8fafc" {...LINE} />
      <circle cx="70" cy="18" r="4.6" fill="#f8fafc" {...LINE} />
    </g>
  );
}

const ANTLER = "M47 16 L44 19 L37 12 L29 11 L27 7 L34 7 L31 0 L35 -2 L38 6 L40 7 L39 -4 L43 -4 L44 7 L50 13 Z";
function Antlers({ p }: { p: Paint }) {
  return <Region p={p} name="antlers" d={[ANTLER, mirror(ANTLER)]} />;
}

function SantaBeard({ p }: { p: Paint }) {
  return (
    <g>
      <Region p={p} name="beard" d={["M39 21 Q39 31 43 37 Q46 42 50 44 Q54 42 57 37 Q61 31 61 21 Q57 27 53 25 Q50 28 47 25 Q43 27 39 21 Z"]} />
      <path d="M45.5 26.5 Q50 30 54.5 26.5" fill="none" stroke="#1d1d1f" {...lw(2)} stroke-linecap="round" />
    </g>
  );
}

function Snowman({ p, side }: { p: Paint; side: "w" | "b" }) {
  const snow = side === "w" ? "#f8fafc" : "#4b5262";
  const coal = side === "w" ? "#1d1d1f" : "#e5e7eb";
  return (
    <g>
      {/* Stick arms, behind the body. */}
      <path d="M38 45 L22 34 M27 37 L24 30 M62 45 L78 34 M73 37 L76 30" fill="none" stroke="#6b4423" {...lw(2.6)} stroke-linecap="round" />
      <ellipse class="skin-shadow" cx="50" cy="88" rx="26" ry="3.5" fill="#000" opacity="0.12" />
      <circle cx="50" cy="69" r="20" fill={snow} {...LINE} />
      <circle cx="50" cy="44" r="14" fill={snow} {...LINE} />
      <circle cx="50" cy="20" r="10.5" fill={snow} {...LINE} />
      <circle cx="46" cy="18" r="1.6" fill={coal} />
      <circle cx="54" cy="18" r="1.6" fill={coal} />
      <path d="M50 21 L59 23.2 L50 24.6 Z" fill="#f97316" stroke="#9a3412" {...lw(1)} stroke-linejoin="round" />
      <circle cx="50" cy="42" r="1.7" fill={coal} />
      <circle cx="50" cy="49" r="1.7" fill={coal} />
      <circle cx="50" cy="64" r="1.7" fill={coal} />
      {/* The scarf: the painted part. */}
      <Region p={p} name="scarf" d={["M38 29 Q50 35 62 29 L63 35 Q50 41 37 35 Z", "M54 35 L60 50 L54 52 L50 38 Z"]} />
    </g>
  );
}

/**
 * The Gift-Wrap Tube (a weapon): a slim roll of wrapping paper, three candy stripes repeating its whole length (Eric,
 * Oct 15: no end caps, thinner and a little longer). One stripe is always white; the other two take the item's color
 * and its second color, which the item's seed gives (`secondColor`). Drawn upright here, tilted in its group.
 */
export const TUBE = { x0: 78, x1: 86, top: 16, bottom: 100 };
/**
 * The stripes' heights: each band `BAND` tall climbs `RISE` across the tube; the three (white, first, second) repeat every 3 bands. The
 * tube is drawn as a cell of two of those turns, `TUBE_TWIST` tall (two, not one: its blemish is measured on the cell, one sample a unit,
 * and one turn was too few to match its purity within 4%: gift-tube.test.ts).
 */
const BAND = 4.6;
const RISE = 6;
export const TUBE_TWIST = +(2 * 3 * BAND).toFixed(2);
/**
 * Two turns of the tube's stripes, [white, first color, second color], from 0 to `TUBE_TWIST` down (the bands cut at its top and
 * bottom, Sutherland-Hodgman): the tube is this cell drawn again every `TUBE_TWIST` from just above its top (`TUBE_TILES`), so its
 * stripes can scroll up it like a barber's pole (Eric, Nov 27) and loop without a seam.
 */
export const TUBE_CELL = (() => {
  const out: string[][] = [[], [], []];
  const cut = (poly: number[][], y: number, keepBelow: boolean) => {
    const inside = (q: number[]) => (keepBelow ? q[1]! >= y : q[1]! <= y);
    const res: number[][] = [];
    poly.forEach((a, i) => {
      const b = poly[(i + 1) % poly.length]!;
      if (inside(a)) res.push(a);
      if (inside(a) !== inside(b)) res.push([a[0]! + ((b[0]! - a[0]!) * (y - a[1]!)) / (b[1]! - a[1]!), y]);
    });
    return res;
  };
  // (Bands from two above the cell, whose low corners reach into it, to the last that starts in it; band j takes color j mod 3.)
  for (let j = -2; j * BAND < TUBE_TWIST + RISE; j++) {
    const y = j * BAND;
    const band = [
      [TUBE.x0, y],
      [TUBE.x1, y - RISE],
      [TUBE.x1, y - RISE + BAND],
      [TUBE.x0, y + BAND],
    ];
    const poly = cut(cut(band, 0, true), TUBE_TWIST, false);
    if (poly.length >= 3) out[((j % 3) + 3) % 3]!.push(`M${poly.map((q) => q.map((n) => +n.toFixed(2)).join(" ")).join(" L")} Z`);
  }
  return out;
})();
/** Where each cell starts: from one band above the tube's top (white first, as it always was) to one turn past its bottom. */
export const TUBE_TILES = Array.from({ length: Math.ceil((TUBE.bottom - TUBE.top + BAND + TUBE_TWIST) / TUBE_TWIST) }, (_, k) => +(TUBE.top - BAND + k * TUBE_TWIST).toFixed(2));
/**
 * Item animations (Nov 25, built from the approved Nov 24 mockup; Eric: "anything that's a mythic needs to have some slight
 * animation to it ... not obnoxiously"). CSS only, on transforms and opacity (styles.css, the `ia-` classes): no frame loop,
 * slow and calm, mostly at rest. They play only where the item is the focus (`live` on `ItemArt` and `Avatar`: your pawn, the
 * locker's preview, a crate's reveal, a profile's cosmetics); everywhere else, and with reduced motion, every part rests in the
 * still drawing. `Pivot` turns or scales its children about a point in the drawing's own units, the same in every frame the
 * item is drawn in (a pawn, a card, a tilted group).
 */
function Pivot({ x, y, cls, style, children }: { x: number; y: number; cls: string; style?: string; children: ComponentChildren }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g class={`ia ${cls}`} style={style}>
        <g transform={`translate(${-x} ${-y})`}>{children}</g>
      </g>
    </g>
  );
}
/** A small four-point sparkle centered on (x, y), `r` from its middle to a point. */
const sparkle = (x: number, y: number, r: number) =>
  `M${x} ${y - r} Q${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y} Q${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r} Q${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y} Q${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r} Z`;

/**
 * The Gift-Wrap Tube (Nov 25, the mockup's v2; Eric: "I see the confetti coming out. Yeah, I like that more"): every 5.5 s a small
 * puff of confetti bursts from its tip, five bits in its two colors, white and gold, which tumble up and left and fade.
 * The twist (Eric, Nov 27: "This item is supposed to twist animation like a barber shop pole"): its stripes scroll up it on a loop,
 * one cell (`TUBE_TWIST`, two turns) every 3 s, wherever it's drawn (not only where it's the focus, like a shiny item's shine; never with
 * reduced motion): one group of the stripes moves (`ia-twist`, a CSS transform), clipped to the tube; the outline and the confetti
 * stay. Each cell is drawn with its own blemish and shine (the same in every cell, so the loop has no seam).
 */
function GiftTube({ p, p2 }: { p: Paint; p2: Paint }) {
  const [white, first, second] = TUBE_CELL;
  // [how far it flies (x, y), how far it turns, its color]: up and to the left, so it stays on the pawn's square.
  const bits: [number, number, number, string][] = [
    [-13, -5, -160, p.hex],
    [-8, -12, 140, "#ffd23f"],
    [-2, -15, -110, p2.hex],
    [-5, -14, 200, "#fbfbf8"],
    [-15, 3, -140, p2.hex],
  ];
  // (A cell's own box, so its shine rolls across it as it did across the whole tube.)
  const cell: [number, number, number, number] = [TUBE.x0, 0, TUBE.x1 - TUBE.x0, TUBE_TWIST];
  const c1 = { ...p, box: cell };
  const c2 = { ...p2, box: cell };
  const tube = { x: TUBE.x0, y: TUBE.top, width: TUBE.x1 - TUBE.x0, height: TUBE.bottom - TUBE.top, rx: "1.2" };
  return (
    <g transform="rotate(16 82 58)">
      <clipPath id={`${p.id}-tube`}>
        <rect {...tube} />
      </clipPath>
      <g clip-path={`url(#${p.id}-tube)`}>
        <g class="ia-twist">
          {TUBE_TILES.map((y, k) => (
            <g key={y} transform={`translate(0 ${y})`}>
              {white!.map((d) => (
                <path key={d} d={d} fill="#fbfbf8" />
              ))}
              <Region p={c1} name={`stripes-${k}`} d={first!} outline={false} />
              <Region p={c2} name={`stripes2-${k}`} d={second!} outline={false} />
            </g>
          ))}
        </g>
      </g>
      <rect {...tube} fill="none" {...LINE} {...lw(2.4)} />
      {bits.map(([dx, dy, r, c], i) => (
        <Pivot key={i} x={82 + (i - 2) * 1.2} y={16.6} cls="ia-confetti" style={`--dx:${dx}px;--dy:${dy}px;--r:${r}deg`}>
          <rect x={80.4 + (i - 2) * 1.2} y={14.8} width="3.2" height="3.6" rx="0.5" fill={c} stroke="#1d1d1f" {...lw(0.7)} />
        </Pivot>
      ))}
    </g>
  );
}

/** One flame rising from (x, y), `w` across its widest and `h` tall, its tip leaning a little and curling back. */
const flamePath = (x: number, y: number, w: number, h: number) => {
  const a = w / 2;
  return (
    `M${x} ${y} C${x - a * 1.25} ${y - h * 0.05} ${x - a * 1.2} ${y - h * 0.42} ${x - a * 0.55} ${y - h * 0.62} ` +
    `C${x - a * 0.15} ${y - h * 0.76} ${x - a * 0.45} ${y - h * 0.9} ${x - a * 0.12} ${y - h} ` +
    `C${x + a * 0.5} ${y - h * 0.86} ${x + a * 0.25} ${y - h * 0.7} ${x + a * 0.62} ${y - h * 0.56} ` +
    `C${x + a * 1.05} ${y - h * 0.42} ${x + a * 1.3} ${y - h * 0.1} ${x} ${y} Z`
  );
};
/** One ice shard, standing at x on the band, its point at `top`, `w` either side; and its shaded right face. */
const shard = (x: number, top: number, w: number) => [
  `M${x - w} 22.6 L${x - w * 0.62} ${top + 3.4} L${x} ${top} L${x + w * 0.62} ${top + 3.4} L${x + w} 22.6 Z`,
  `M${x} ${top} L${x + w * 0.62} ${top + 3.4} L${x + w} 22.6 L${x + w * 0.12} 22.6 Z`,
];
/**
 * The Fire & Ice Crown, rebuilt (Nov 25, from the Nov 24 mockup; Eric: "the top little parts that are floating, we should replace those with
 * actual like flames ... the fire needs to be a bit cooler"): a band of ice with four ice shards, and between them three real
 * flames rising out of the ice, in the item's color: each one layered (its color outside, lighter inside, a near-white core),
 * with a soft glow of its color behind and the odd ember drifting up. The flames flicker, calmly, each at its own pace. The ice
 * stays ice, whatever the color: only the fire takes it.
 */
function FireIceCrown({ p }: { p: Paint }) {
  const id = p.id;
  const mid = lighten(p.hex, 0.42);
  const core = lighten(p.hex, 0.88);
  const flames: [number, number, number, string][] = [
    [38.9, 8, 17, "f1"],
    [50, 10.4, 25, "f2"],
    [61.1, 8, 17, "f3"],
  ];
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-ice`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#f4fcff" />
          <stop offset="1" stop-color="#9fdaf6" />
        </linearGradient>
        {/* The fire: deeper at its root, the item's color through its body, brightening at its tip. */}
        <linearGradient id={`${id}-fire`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stop-color={darken(p.hex, 0.18)} />
          <stop offset="0.55" stop-color={p.hex} />
          <stop offset="1" stop-color={lighten(p.hex, 0.4)} />
        </linearGradient>
        <radialGradient id={`${id}-glow`}>
          <stop offset="0" stop-color={p.hex} stop-opacity="0.55" />
          <stop offset="0.6" stop-color={p.hex} stop-opacity="0.2" />
          <stop offset="1" stop-color={p.hex} stop-opacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="50" cy="12" rx="22" ry="15" fill={`url(#${id}-glow)`} />
      {[shard(33.8, 13.4, 2.4), shard(44, 10.6, 2.6), shard(56, 10.6, 2.6), shard(66.2, 13.4, 2.4)].map(([s, face]) => (
        <g key={s}>
          <path d={s} fill={`url(#${id}-ice)`} />
          <path d={face} fill="#7cc6ec" opacity="0.55" />
          <path d={s} fill="none" {...LINE} {...lw(1.8)} />
        </g>
      ))}
      {flames.map(([x, w, h, k]) => (
        <Pivot key={k} x={x} y={23} cls={`ia-flame ${k}`}>
          <Region p={p} name={`flame-${k}`} fill={`url(#${id}-fire)`} d={[flamePath(x, 23, w, h)]} line={1.7} />
          <path d={flamePath(x + 0.1, 23, w * 0.64, h * 0.72)} fill={mid} />
          <path d={flamePath(x + 0.2, 23.2, w * 0.34, h * 0.44)} fill={core} />
        </Pivot>
      ))}
      {/* Embers: a spark drifts up from the fire now and then. */}
      <circle class="ia ia-ember e1" cx="47.5" cy="3" r="0.9" fill={core} stroke={p.hex} {...lw(0.5)} />
      <circle class="ia ia-ember e2" cx="60" cy="8" r="0.75" fill={core} stroke={p.hex} {...lw(0.5)} />
      <path d="M31.6 21.6 Q50 24.4 68.4 21.6 L68.4 26.4 Q50 29.2 31.6 26.4 Z" fill={`url(#${id}-ice)`} {...LINE} {...lw(2.4)} />
      <path d="M34.6 24.1 Q50 26.6 65.4 24.1" fill="none" stroke="#c9eefc" stroke-linecap="round" {...lw(1.2)} />
      <path d="M50 21.9 L52.5 24.6 L50 27.3 L47.5 24.6 Z" fill="#38bdf8" stroke="#1d1d1f" stroke-linejoin="round" {...lw(1)} />
      <path d="M49.1 23.4 L50 22.6" stroke="#fff" stroke-linecap="round" {...lw(0.8)} />
      <path class="ia ia-frost" d={sparkle(33.8, 16.6, 1.8)} fill="#fff" />
    </g>
  );
}

/** The present's visor: an oval cut out of the box (wound the other way, so it's a hole); the ribbon stops at it. */
const VISOR = "M41 30.5 a9 4 0 1 0 18 0 a9 4 0 1 0 -18 0 Z";
/**
 * A present, worn as a helmet: the box over the head down to the neck, with a visor to see the face through; its
 * ribbon and bow in the second color.
 */
function Present({ p, p2 }: { p: Paint; p2: Paint }) {
  return (
    <g>
      <Region p={p} name="box" d={[`M37 22 L63 22 L63 38 Q63 39.5 61.5 39.5 L38.5 39.5 Q37 39.5 37 38 Z ${VISOR}`, "M35 15.5 Q35 14.5 36 14.5 L64 14.5 Q65 14.5 65 15.5 L65 22 L35 22 Z"]} />
      <Region
        p={p2}
        name="ribbon"
        d={["M47 14.5 H53 V26.73 A9 4 0 0 0 47 26.73 Z", "M47 39.5 V34.27 A9 4 0 0 0 53 34.27 V39.5 Z", "M50 14.5 C44 4 34 7 40 14.5 Z", "M50 14.5 C56 4 66 7 60 14.5 Z"]}
      />
      {/* A hint of glass, and a glint. */}
      <path d={VISOR} fill="#fff" opacity="0.12" />
      <path d="M44 28.6 Q46.5 27.4 49 27.3" fill="none" stroke="#fff" opacity="0.7" stroke-linecap="round" {...lw(1.3)} />
      <path d="M47 22 H53" fill="none" {...LINE} {...lw(2)} />
      <Region p={p2} name="knot" d={["M47.4 13.6 a2.6 2.6 0 1 0 5.2 0 a2.6 2.6 0 1 0 -5.2 0 Z"]} outline={false} />
      <circle cx="50" cy="13.6" r="2.6" fill="none" {...LINE} {...lw(2)} />
    </g>
  );
}

/** A candy cane at the pawn's side: white, striped in its color. */
const CANE = "M86 94 L86 30 A14 14 0 0 0 58 30 L58 33 A3 3 0 0 0 64 33 L64 30 A8 8 0 0 1 80 30 L80 94 A3 3 0 0 0 86 94 Z";
/**
 * The candy cane's magic strand (Nov 25, the mockup's v2; Eric: "a magical little spell, like string thing ... it looks like it's basically
 * floating around the stick ... spiraling around it as it moves up"): a helix round the cane's middle (up the shaft, round the hook,
 * to its tip), as one path, and where it's in front of the cane (clip shapes for those stretches). A dash of light runs along it.
 */
function strandRound(mid: number[][]) {
  const RADIUS = 5.4; // how far it floats from the stick's middle (the cane is 3 either side)
  const PITCH = 17; // one turn per this much of the stick
  const at = (i: number) => (2 * Math.PI * i * STRAND_STEP) / PITCH;
  const pt = (i: number, off: number) => `${+(mid[i]![0]! + mid[i]![2]! * off).toFixed(2)} ${+(mid[i]![1]! + mid[i]![3]! * off).toFixed(2)}`;
  const path = `M${mid.map((_, i) => pt(i, RADIUS * Math.sin(at(i)))).join(" L")}`;
  // Its front: where the strand comes round toward us (cos > 0), a band along the stick wider than the strand swings.
  const front: string[] = [];
  let run: number[] = [];
  const close = () => {
    if (run.length > 1) front.push(`M${run.map((i) => pt(i, RADIUS + 3)).join(" L")} L${[...run].reverse().map((i) => pt(i, -RADIUS - 3)).join(" L")} Z`);
    run = [];
  };
  mid.forEach((_, i) => (Math.cos(at(i)) > 0 ? run.push(i) : close()));
  close();
  // Motes: a few spots on its front where a sparkle is shed as the light passes, each with where it is along the strand (0-1).
  const motes = [0.14, 0.33, 0.52, 0.7, 0.86].map((share) => {
    let i = Math.round(share * (mid.length - 1));
    while (i < mid.length - 1 && Math.cos(at(i)) < 0.8) i++;
    const [x, y] = pt(i, RADIUS * Math.sin(at(i))).split(" ").map(Number);
    return { x: x!, y: y!, share: i / (mid.length - 1) };
  });
  return { path, front, motes };
}
const STRAND_STEP = 0.5;
const CANE_STRAND = (() => {
  // The cane's middle, sampled: [x, y, the normal's x, y] at each step, bottom to tip.
  const mid: number[][] = [];
  for (let y = 92; y > 30; y -= STRAND_STEP) mid.push([83, y, 1, 0]);
  for (let t = 0; t < Math.PI; t += STRAND_STEP / 11) mid.push([72 + 11 * Math.cos(t), 30 - 11 * Math.sin(t), Math.cos(t), -Math.sin(t)]);
  for (let y = 30; y <= 33.6; y += STRAND_STEP) mid.push([61, y, -1, 0]);
  return strandRound(mid);
})();
/** How long the strand's light takes to climb, and its whole cycle (styles.css, `ia-strand`: 37% of 6.5 s). */
const STRAND_CLIMB = 0.37 * 6.5;
/**
 * A strand of light round a stick (the Candy Cane's, the Magician's Staff's): what's drawn behind the stick, and what's drawn over it (its
 * front stretches, the motes it sheds and the pop at `tip`). One set of `ia-strand`, `ia-mote` and `ia-pop` parts, so both items play the
 * same animation (styles.css). `glow` and `core` are the light's two colors.
 */
function strandParts(p: Paint, s: ReturnType<typeof strandRound>, tip: [number, number], glow = "#ffc53d", core = "#fff8d6", mote = "#fff6c8", moteLine = "#c98a00") {
  /** The strand's light: a glow and a bright core, the same head, the glow's tail longer (a few turns of it show at once). */
  const strand = (
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path class="ia ia-strand glow" d={s.path} pathLength={100} stroke={glow} opacity="0.7" {...lw(2.4)} />
      <path class="ia ia-strand core" d={s.path} pathLength={100} stroke={core} {...lw(1.1)} />
    </g>
  );
  return {
    // Behind the stick: the stick hides it but at its edges, where the strand swings out beside it.
    back: <g opacity="0.6">{strand}</g>,
    front: (
      <>
        <clipPath id={`${p.id}-strand-front`}>
          {s.front.map((d) => (
            <path key={d} d={d} />
          ))}
        </clipPath>
        <g clip-path={`url(#${p.id}-strand-front)`}>{strand}</g>
        {s.motes.map(({ x, y, share }, i) => (
          <Pivot key={i} x={x} y={y} cls="ia-mote" style={`animation-delay:${(share * (100 / 140) * STRAND_CLIMB).toFixed(2)}s;--dx:${i % 2 ? 2.2 : -2.2}px`}>
            <path d={sparkle(x, y, 1.9)} fill={mote} stroke={moteLine} stroke-linejoin="round" {...lw(0.4)} />
          </Pivot>
        ))}
        <Pivot x={tip[0]} y={tip[1]} cls="ia-pop" style={`animation-delay:${((100 / 140) * STRAND_CLIMB).toFixed(2)}s`}>
          <path d={sparkle(tip[0], tip[1], 5)} fill="#fffbe8" stroke="#1d1d1f" stroke-linejoin="round" {...lw(0.8)} />
        </Pivot>
      </>
    ),
  };
}
/**
 * A candy cane at the pawn's side: white, striped in its color. Now and then (6.5 s) a glowing strand of magic spirals up round it, passing in
 * front of the cane and behind it (hidden by it), from the bottom round the hook to its tip, shedding a few sparkle motes; a sparkle
 * pops at the tip, then it rests.
 */
function CandyCane({ p }: { p: Paint }) {
  const stripes = [];
  for (let y = -6; y < 112; y += 10) stripes.push(`M50 ${y} L100 ${y + 22} L100 ${y + 27} L50 ${y + 5} Z`);
  const strand = strandParts(p, CANE_STRAND, [60.6, 35.4]);
  return (
    <g transform="rotate(14 80 60)">
      <clipPath id={`${p.id}-cane`}>
        <path d={CANE} />
      </clipPath>
      {strand.back}
      <path d={CANE} fill="#fbfbf8" />
      <g clip-path={`url(#${p.id}-cane)`}>
        <Region p={p} name="stripes" d={stripes} outline={false} />
        <path d="M84.5 34 V90" stroke="#fff" opacity="0.55" {...lw(1.6)} stroke-linecap="round" />
      </g>
      <path d={CANE} fill="none" {...LINE} />
      {strand.front}
    </g>
  );
}

/** The Magician's Staff's strand: the cane's, round a straight stick from its foot to its top. */
const STAFF_STRAND = (() => {
  const mid: number[][] = [];
  for (let y = 93; y >= 13; y -= STRAND_STEP) mid.push([83, y, 1, 0]);
  return strandRound(mid);
})();
/**
 * The Magician's Staff (Spring Crate #1; Eric, Dec 17: "like the candy cane", its twirl reused): a long black staff at the pawn's side, its
 * two tips in its color, and the cane's strand of light spiraling up it in its second color (`strandParts`: the same parts and CSS).
 */
function MagicStaff({ p, p2 }: { p: Paint; p2: Paint }) {
  const STAFF = "M79.6 14 H86.4 V92 H79.6 Z";
  const strand = strandParts(p, STAFF_STRAND, [83, 9.5], p2.hex, lighten(p2.hex, 0.75), lighten(p2.hex, 0.8), darken(p2.hex, 0.3));
  return (
    <g transform="rotate(14 80 60)">
      {strand.back}
      <path d={STAFF} fill="#1b1b20" {...LINE} />
      <path d="M84.4 26 V82" stroke="#fff" opacity="0.28" {...lw(1.2)} stroke-linecap="round" />
      <Region p={p} name="top" d={["M78.6 13.6 Q78.6 10 83 10 Q87.4 10 87.4 13.6 V22.4 Q87.4 24 85.8 24 H80.2 Q78.6 24 78.6 22.4 Z"]} line={2.4} />
      <Region p={p} name="foot" d={["M78.6 83.6 Q78.6 82 80.2 82 H85.8 Q87.4 82 87.4 83.6 V92.4 Q87.4 96 83 96 Q78.6 96 78.6 92.4 Z"]} line={2.4} />
      {strand.front}
    </g>
  );
}

/** A gingerbread man (a skin): the whole cookie takes the color; white icing, gumdrop buttons. */
const GINGER =
  "M56 34.5 Q60 38 66 39 L78 40 Q84 41 84 47 Q84 53 78 53 L64 53 L64 62 L74 82 Q77 89 70 91 Q65 92 63 87 L53 73 Q50 68 47 73 L37 87 Q35 92 30 91 Q23 89 26 82 L36 62 L36 53 L22 53 Q16 53 16 47 Q16 41 22 40 L34 39 Q40 38 44 34.5 A13 13 0 1 1 56 34.5 Z";
function Gingerbread({ p, side }: { p: Paint; side: "w" | "b" }) {
  const icing = side === "w" ? "#fffdf7" : "#2b1d16";
  const zig = (x: number, y: number, dx: number, dy: number, n: number) => {
    let d = `M${x} ${y}`;
    for (let i = 1; i <= n; i++) d += ` L${x + dx * i} ${y + (i % 2 ? dy : 0)}`;
    return d;
  };
  return (
    <g>
      <ellipse class="skin-shadow" cx="50" cy="92" rx="26" ry="3" fill="#000" opacity="0.12" />
      <Region p={p} name="cookie" d={[GINGER]} />
      <g fill="none" stroke={icing} stroke-linecap="round" stroke-linejoin="round" {...lw(1.8)}>
        <path d="M22.5 42 Q25 46.5 22.5 51" />
        <path d={"M77.5 42 Q75 46.5 77.5 51"} />
        <path d={zig(27, 82.5, 2, 2.4, 4)} />
        <path d={zig(65, 82.5, 2, 2.4, 4)} />
        <path d="M45 27 Q50 31 55 27" />
      </g>
      <circle cx="45.5" cy="21" r="1.9" fill={icing} />
      <circle cx="54.5" cy="21" r="1.9" fill={icing} />
      {[44, 52, 60].map((y, i) => (
        <circle key={y} cx="50" cy={y} r="2.6" fill={["#e11d48", "#16a34a", "#e11d48"][i]} stroke="#1d1d1f" {...lw(1.2)} />
      ))}
    </g>
  );
}

/** The board's pawn (HunChess's own: its outline, scripts/pieces/build.mjs `PAWN`), on the 100 × 100 square (for skins that show the pawn itself). */
export const PAWN_PATH =
  "M 22.5,9 A 4,4 0 0 1 25.7,15.4 C 27.8,16.4 29.1,18.4 29.1,20.6 C 29.1,22.8 28,24.6 26.5,25.7 C 29.6,27.2 32.6,31 33,36 L 33.8,36.5 C 34.3,36.8 34.4,37.2 34.4,37.7 L 34.4,38.9 C 34.4,39.3 34.1,39.5 33.7,39.5 L 22.5,39.5 L 11.3,39.5 C 10.9,39.5 10.6,39.3 10.6,38.9 L 10.6,37.7 C 10.6,37.2 10.7,36.8 11.2,36.5 L 12,36 C 12.4,31 15.4,27.2 18.5,25.7 C 17,24.6 15.9,22.8 15.9,20.6 C 15.9,18.4 17.2,16.4 19.3,15.4 A 4,4 0 0 1 22.5,9 Z";

/**
 * A chimney (a skin): the pawn sitting in a brick chimney up to its chest. The bricks and the cap take the color;
 * the mortar is a shade of it (lighter on a dark color, darker on a light one), so the bricks still read.
 */
function Chimney({ p, side }: { p: Paint; side: "w" | "b" }) {
  const bricks = [];
  for (let row = 0, y = 64; y < 96; row++, y += 6.5) {
    bricks.push(<path key={`h${y}`} d={`M24 ${y} H76`} />);
    for (let x = row % 2 ? 31 : 37.5; x < 76; x += 13) bricks.push(<path key={`v${y}-${x}`} d={`M${x} ${y} v6.5`} />);
  }
  const mortar = isLight(p.hex) ? darken(p.hex, 0.3) : lighten(p.hex, 0.55);
  return (
    <g>
      <g transform="scale(2.2222)">
        <path d={PAWN_PATH} fill={side === "w" ? "#fff" : "#000"} stroke="#000" stroke-width="1.5" stroke-linecap="round" />
      </g>
      <ellipse class="skin-shadow" cx="50" cy="95" rx="30" ry="3" fill="#000" opacity="0.12" />
      <Region
        p={p}
        name="bricks"
        d={["M24 61 H76 V94 H24 Z"]}
        over={
          <g fill="none" stroke={mortar} {...lw(1.5)}>
            {bricks}
          </g>
        }
      />
      <Region p={p} name="cap" d={["M19 55 Q19 53.5 20.5 53.5 L79.5 53.5 Q81 53.5 81 55 L81 62.5 L19 62.5 Z"]} />
    </g>
  );
}

/** A plain knit beanie: the crown and a ribbed cuff, snug on the head. */
function Beanie({ p }: { p: Paint }) {
  const ribs = [];
  for (let x = 42.5; x < 58; x += 2.5) ribs.push(<path key={x} d={`M${x} 22.5 V26.5`} />);
  return (
    <g>
      <Region p={p} name="crown" d={["M41 23 C41 11.5 59 11.5 59 23 Z"]} />
      <Region
        p={p}
        name="cuff"
        d={["M42.5 21.5 H57.5 Q60.5 21.5 60.5 24.25 Q60.5 27 57.5 27 H42.5 Q39.5 27 39.5 24.25 Q39.5 21.5 42.5 21.5 Z"]}
        over={
          <g stroke="#000" opacity="0.22" {...lw(1)}>
            {ribs}
          </g>
        }
      />
    </g>
  );
}

/**
 * Ski goggles: the frame (and its strap) in the color, a see-through lens in the second color. Thinner outlines
 * than usual, so the frame still shows on a pawn-sized avatar.
 */
const LENS = "M43 25.6 Q39.8 25.6 39.8 28.4 V29.7 Q39.8 32.4 43 32.4 H46.6 Q47.5 32.4 48.2 31.2 Q50 28.9 51.8 31.2 Q52.5 32.4 53.4 32.4 H57 Q60.2 32.4 60.2 29.7 V28.4 Q60.2 25.6 57 25.6 Z";
const GOGGLES =
  "M42.5 23.2 H57.5 Q62.8 23.2 62.8 28 V30 Q62.8 34.8 57.5 34.8 H54 Q52.3 34.8 51.4 33.2 Q50 31.4 48.6 33.2 Q47.7 34.8 46 34.8 H42.5 Q37.2 34.8 37.2 30 V28 Q37.2 23.2 42.5 23.2 Z";
function SkiGoggles({ p, p2 }: { p: Paint; p2: Paint }) {
  const thin = { ...LINE, ...lw(1.6) };
  return (
    <g>
      <Region p={p} name="strap" d={["M34 27.2 H66 V30.8 H34 Z"]} outline={false} />
      <path d="M34 27.2 H66 V30.8 H34 Z" fill="none" {...thin} />
      <g opacity="0.6">
        <Region p={p2} name="lens" d={[LENS]} outline={false} />
      </g>
      <path d="M43.2 31 L47 26.7 M46.4 31 L48.8 28.4" fill="none" stroke="#fff" opacity="0.7" stroke-linecap="round" {...lw(1.2)} />
      <Region p={p} name="frame" d={[`${GOGGLES} ${LENS}`]} outline={false} />
      <path d={`${GOGGLES} ${LENS}`} fill="none" {...thin} />
    </g>
  );
}

/**
 * A Christmas tree T-shirt (a skin): the pawn in a T-shirt, white on the white side and nearly black on the black
 * side, printed with a tree whose bulbs take the color.
 */
function TreeTee({ p, side }: { p: Paint; side: "w" | "b" }) {
  const shirt = side === "w" ? "#fbfbf8" : "#2e323b";
  const bulbs = [
    [49.5, 52.5],
    [53, 58.2],
    [46.4, 59],
    [56.4, 64.8],
    [50, 64.2],
    [43.4, 65.4],
  ].map(([x, y]) => `M${x! - 1.9} ${y} a1.9 1.9 0 1 0 3.8 0 a1.9 1.9 0 1 0 -3.8 0 Z`);
  return (
    <g>
      <g transform="scale(2.2222)">
        <path d={PAWN_PATH} fill={side === "w" ? "#fff" : "#000"} stroke="#000" stroke-width="1.5" stroke-linecap="round" />
      </g>
      <path
        d="M44.5 37 Q50 41.5 55.5 37 L61.5 38.8 L71 46 L67.5 52 L63.6 49.5 L73.5 76 Q50 78.5 26.5 76 L36.4 49.5 L32.5 52 L29 46 L38.5 38.8 Z"
        fill={shirt}
        {...LINE}
      />
      <path d="M63.6 49.5 L64.8 46.2 M36.4 49.5 L35.2 46.2" fill="none" {...LINE} {...lw(1.6)} />
      <path d="M50 46.5 L56 54.5 L53.5 54.5 L59 61 L56 61 L61.5 68 L38.5 68 L44 61 L41 61 L46.5 54.5 L44 54.5 Z" fill="#1f8a4c" stroke="#14532d" stroke-linejoin="round" {...lw(1.2)} />
      <rect x="47.5" y="68" width="5" height="4.5" fill="#7a4a24" stroke="#3b230f" {...lw(1)} />
      <path d="M50 42.6 L51 45.2 L53.7 45.3 L51.6 47 L52.3 49.6 L50 48.1 L47.7 49.6 L48.4 47 L46.3 45.3 L49 45.2 Z" fill="#f5c542" stroke="#8a6a12" stroke-linejoin="round" {...lw(0.8)} />
      <Region p={p} name="bulbs" d={bulbs} outline={false} />
      {bulbs.map((b) => (
        <path key={b} d={b} fill="none" stroke="#1d1d1f" {...lw(1)} />
      ))}
    </g>
  );
}

/** A long knit scarf (Winter), wrapped at the neck with one end hanging down the front; light knit stripes on the end. */
function Scarf({ p }: { p: Paint }) {
  const stripes = (
    <g fill={lighten(p.hex, 0.55)}>
      <path d="M50 44 L58.6 41.6 L59.6 44.4 L51 46.8 Z" />
      <path d="M52 49.6 L60.6 47.2 L61.6 50 L53 52.4 Z" />
    </g>
  );
  return (
    <g>
      <Region p={p} name="end" d={["M52 36 L59.5 36 L63 54.5 L54.5 57 Z"]} over={stripes} line={2.4} />
      <path d="M55.6 57.2 L56 59.6 M58.4 56.4 L58.8 58.8 M61.2 55.6 L61.6 58" fill="none" {...LINE} {...lw(1.6)} />
      <Region p={p} name="wrap" d={["M38.5 31.5 Q50 36.5 61.5 31.5 L63 37.5 Q50 43 37 37.5 Z"]} line={2.4} />
    </g>
  );
}

/** A party hat (Beta: the old shop's): the cone in its color, stripes a light tint of it, a white pom-pom. */
function PartyHat({ p }: { p: Paint }) {
  return (
    <g>
      <Region
        p={p}
        name="cone"
        d={["M50 6 L61 26 L39 26 Z"]}
        over={
          <g fill={lighten(p.hex, 0.6)}>
            <path d="M44.6 15.8 L55.4 15.8 L57 18.8 L43 18.8 Z" />
            <path d="M41.3 21.8 L58.7 21.8 L60.2 24.6 L39.8 24.6 Z" />
          </g>
        }
      />
      <circle cx="50" cy="6" r="3.6" fill="#fbfbf8" {...LINE} {...lw(2.4)} />
    </g>
  );
}

/** A wizard's hat (Beta: the old shop's): a wide brim and a bent cone in its color, a gold star. */
function WizardHat({ p }: { p: Paint }) {
  return (
    <g>
      <Region p={p} name="cone" d={["M37.5 25 Q45 15 52.5 3.5 Q55.5 15 62.5 25 Z"]} />
      <Region p={p} name="brim" d={["M31 25.5 Q50 20.5 69 25.5 L65.5 29 Q50 25 34.5 29 Z"]} />
      <path d="M50.5 12.5 l1.3 2.7 2.9 .4 -2.1 2 .5 2.9 -2.6-1.4 -2.6 1.4 .5-2.9 -2.1-2 2.9-.4 Z" fill="#fde047" stroke="#1d1d1f" stroke-linejoin="round" {...lw(1)} />
    </g>
  );
}

/** A top hat (Beta: the old shop's): the hat in its color, its band a shade of it. */
function TopHat({ p }: { p: Paint }) {
  const band = isLight(p.hex) ? darken(p.hex, 0.45) : lighten(p.hex, 0.5);
  return (
    <g>
      <Region
        p={p}
        name="crown"
        d={["M40 6 Q40 4.5 41.5 4.5 H58.5 Q60 4.5 60 6 V24 H40 Z"]}
        over={<rect x="38" y="17" width="24" height="4.5" fill={band} />}
      />
      <path d="M40 17 H60 M40 21.5 H60" fill="none" stroke="#1d1d1f" {...lw(1.2)} />
      <Region p={p} name="brim" d={["M33 23.5 Q33 22 34.5 22 H65.5 Q67 22 67 23.5 V26 Q67 27.5 65.5 27.5 H34.5 Q33 27.5 33 26 Z"]} />
    </g>
  );
}

/** A Viking helm (Beta: the old shop's): the helmet in its color, cream horns and a brass rim. */
function VikingHelm({ p }: { p: Paint }) {
  return (
    <g>
      <path d="M36 21 Q25 18 23.5 4 Q30 14 37.5 15.5 Z" fill="#fef3c7" {...LINE} {...lw(2.4)} />
      <path d="M64 21 Q75 18 76.5 4 Q70 14 62.5 15.5 Z" fill="#fef3c7" {...LINE} {...lw(2.4)} />
      <Region p={p} name="dome" d={["M35 25 Q35 6.5 50 6.5 Q65 6.5 65 25 Z"]} over={<path d="M50 6.5 V22" stroke="#000" opacity="0.25" {...lw(2)} />} />
      <rect x="34" y="21.5" width="32" height="5" rx="2" fill="#b07d1e" {...LINE} {...lw(2.4)} />
      <g fill="#7a5410">
        <circle cx="39" cy="24" r="0.9" />
        <circle cx="45" cy="24" r="0.9" />
        <circle cx="55" cy="24" r="0.9" />
        <circle cx="61" cy="24" r="0.9" />
      </g>
    </g>
  );
}

/** A little crown (Beta: the old shop's): the crown in its color (Yellow is the gold one), a blue jewel. */
function LittleCrown({ p }: { p: Paint }) {
  return (
    <g>
      <Region p={p} name="crown" d={["M36 26 L34.5 9 L42.5 16 L50 4.5 L57.5 16 L65.5 9 L64 26 Z"]} over={<path d="M35.5 22 H64.5" stroke="#000" opacity="0.2" {...lw(1.6)} />} />
      <circle cx="50" cy="20" r="2.6" fill="#38bdf8" stroke="#1d1d1f" {...lw(1.2)} />
      <g fill="#fbfbf8" stroke="#1d1d1f" {...lw(1)}>
        <circle cx="34.5" cy="8.5" r="1.6" />
        <circle cx="50" cy="4" r="1.6" />
        <circle cx="65.5" cy="8.5" r="1.6" />
      </g>
    </g>
  );
}

/** An eyepatch (Beta, pirate): the patch in its color, stitched in a light shade of it, over one eye; a dark strap. */
function Eyepatch({ p }: { p: Paint }) {
  return (
    <g>
      <path d="M40.6 23 L50.2 26.4" fill="none" stroke="#1d1d1f" stroke-linecap="round" {...lw(1.8)} />
      <Region p={p} name="patch" d={["M49.4 25.6 Q54.6 23.6 59.8 25.8 Q60.4 31.6 54.6 34.8 Q48.8 31.6 49.4 25.6 Z"]} line={1.8} />
      {/* A stitched edge in a light shade, so the patch has some detail in any color (and shows on a black pawn). */}
      <path d="M50.9 26.6 Q54.6 25.2 58.4 26.8 Q58.8 31 54.6 33.3 Q50.4 31 50.9 26.6 Z" fill="none" stroke={lighten(p.hex, 0.55)} stroke-dasharray="1.1 1" opacity="0.8" {...lw(0.8)} />
    </g>
  );
}

/** Dark shades (Beta, agent): chunky frames in its color, dark lenses with a glint. Thin outlines, like the goggles. */
const SHADES_LENS = "M41 27.4 L41.7 30.8 Q42 32 43.4 32 H46 Q47.4 32 47.8 30.8 L48.6 28.3 Q48.8 27.4 47.8 27.4 Z M52.2 27.4 Q51.2 27.4 51.4 28.3 L52.2 30.8 Q52.6 32 54 32 H56.6 Q58 32 58.3 30.8 L59 27.4 Z";
const SHADES = "M39.2 25.6 H60.8 Q61.8 25.6 61.6 26.8 L60.5 31.4 Q59.9 33.6 57.4 33.6 H53.6 Q51.6 33.6 51 31.8 L50.6 30.4 Q50 29.2 49.4 30.4 L49 31.8 Q48.4 33.6 46.4 33.6 H42.6 Q40.1 33.6 39.5 31.4 L38.4 26.8 Q38.2 25.6 39.2 25.6 Z";
function DarkShades({ p }: { p: Paint }) {
  const thin = { ...LINE, ...lw(1.4) };
  return (
    <g>
      <path d="M38.6 26.6 L36.8 27.4 M61.4 26.6 L63.2 27.4" fill="none" {...thin} />
      <path d={SHADES_LENS} fill="#15171d" />
      <path d="M43 30.6 L45.6 28.4 M54.2 30.6 L56.8 28.4" fill="none" stroke="#fff" opacity="0.6" stroke-linecap="round" {...lw(1)} />
      <Region p={p} name="frame" d={[`${SHADES} ${SHADES_LENS}`]} outline={false} />
      <path d={`${SHADES} ${SHADES_LENS}`} fill="none" {...thin} />
    </g>
  );
}

/**
 * A smiley face (Beta, a one-off): a flat round dot smiley over the whole head, in its color; dark dot eyes and smile.
 * A third bigger than first drawn (Eric, Oct 15), around the same middle (50, 29), lines and all. Nov 25: one of six
 * expressions, from its seed (core's `smileyExpression`), each drawn with the same eyes, ink and lines.
 */
function SmileyFace({ p }: { p: Paint }) {
  const n = parseInt(p.hex.slice(1), 16);
  const dark = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 < 0.25;
  const ink = dark ? "#f8fafc" : "#1d1d1f";
  const face = smileyExpression({ def: "smiley-face", seed: p.finish.seed })!.id;
  const stroke = { fill: "none", stroke: ink, "stroke-linecap": "round" as const, "stroke-linejoin": "round" as const };
  const eye = (x: number) => <ellipse cx={x} cy="24.74" rx="1.8" ry="2.66" fill={ink} />;
  const shut = (x: number) => <path d={`M${x - 2.5} 25.4 Q${x} 22.6 ${x + 2.5} 25.4`} {...stroke} {...lw(2.1)} />;
  const smile = <path d="M42.02 31.13 Q50 39.64 57.98 31.13" {...stroke} {...lw(2.5)} />;
  const tongue = (d: string) => <path d={d} fill="#f2788f" stroke={ink} stroke-linejoin="round" {...lw(1.1)} />;
  return (
    <g>
      <Region p={p} name="face" d={["M36 29 a14 14 0 1 0 28 0 a14 14 0 1 0 -28 0 Z"]} line={3.2} />
      {face === "smile" && [eye(45.08), eye(54.92), smile]}
      {face === "wink" && [eye(45.08), shut(54.92), <path d="M42.4 31.6 Q50.6 39 57.6 30.4" {...stroke} {...lw(2.5)} />]}
      {face === "tongue" && [
        eye(45.08),
        eye(54.92),
        tongue("M50.6 34.6 Q51 40.8 54 40.6 Q57 40.2 55.8 33.6 Z"),
        <path d="M42.02 31.13 Q50 39.64 57.98 31.13" {...stroke} {...lw(2.5)} />,
      ]}
      {face === "cool" && [
        <path d="M38.8 22.2 H61.2 M40.4 22.4 H48.2 Q48.6 22.4 48.4 23 L47.6 26.6 Q47.2 27.8 46 27.8 H42.4 Q41.2 27.8 40.9 26.6 L40 23 Q39.9 22.4 40.4 22.4 Z M51.8 22.4 H59.6 Q60.1 22.4 60 23 L59.1 26.6 Q58.8 27.8 57.6 27.8 H54 Q52.8 27.8 52.4 26.6 L51.6 23 Q51.4 22.4 51.8 22.4 Z" fill={ink} stroke={ink} stroke-linejoin="round" {...lw(1.2)} />,
        <path d="M42.2 23.8 L43.4 23.8 M53.6 23.8 L54.8 23.8" stroke={dark ? "#1d1d1f" : "#fff"} stroke-linecap="round" opacity="0.8" {...lw(1)} />,
        <path d="M44 34 Q51.4 36.8 56.8 31.6" {...stroke} {...lw(2.5)} />,
      ]}
      {face === "surprised" && [
        <ellipse cx="45.08" cy="24.4" rx="2.1" ry="3" fill={ink} />,
        <ellipse cx="54.92" cy="24.4" rx="2.1" ry="3" fill={ink} />,
        <path d="M42.4 19.6 Q45 18 47.6 19.4 M52.4 19.4 Q55 18 57.6 19.6" {...stroke} {...lw(1.6)} />,
        <ellipse cx="50" cy="34.4" rx="2.7" ry="3.3" fill={ink} />,
      ]}
      {face === "laughing" && [
        shut(45.08),
        shut(54.92),
        <path d="M41.4 30.2 Q50 43 58.6 30.2 Z" fill={ink} stroke={ink} stroke-linejoin="round" {...lw(1.4)} />,
        tongue("M45.4 36.6 Q50 33.6 54.6 36.6 Q50 40.4 45.4 36.6 Z"),
      ]}
    </g>
  );
}

/**
 * A suit and tie (Beta, agent; a skin): the pawn in a suit jacket in its color, a white shirt, the tie in the second
 * color, a pocket square. The pawn's head and base show, so it reads as white or black.
 */
const SUIT = "M44.2 36.4 Q50 39.6 55.8 36.4 L63.5 38.6 Q68.6 40.6 68.8 46.5 L70.4 74.5 Q50 79 29.6 74.5 L31.2 46.5 Q31.4 40.6 36.5 38.6 Z";
function SuitAndTie({ p, p2, side }: { p: Paint; p2: Paint; side: "w" | "b" }) {
  return (
    <g>
      <g transform="scale(2.2222)">
        <path d={PAWN_PATH} fill={side === "w" ? "#fff" : "#000"} stroke="#000" stroke-width="1.5" stroke-linecap="round" />
      </g>
      <Region p={p} name="suit" d={[SUIT]} />
      {/* The shirt in the jacket's V, then the lapels and the arms' seams. */}
      <path d="M44.6 37 Q50 40.2 55.4 37 L50 56 Z" fill="#fbfbf8" stroke="#1d1d1f" stroke-linejoin="round" {...lw(1.4)} />
      <g fill="none" stroke="#1d1d1f" stroke-linejoin="round" stroke-linecap="round" {...lw(1.4)}>
        <path d="M44.2 36.6 L41.6 43.4 L44.4 44.6 L42.6 46.8 L50 56.2" />
        <path d="M55.8 36.6 L58.4 43.4 L55.6 44.6 L57.4 46.8 L50 56.2" />
        <path d="M37.4 46.5 L36.6 72 M62.6 46.5 L63.4 72" opacity="0.65" />
      </g>
      <Region p={p2} name="tie" d={["M48.3 38.9 H51.7 L51 41.6 H49 Z", "M49 41.6 H51 L52.5 51.6 L50 54.6 L47.5 51.6 Z"]} line={1.3} />
      <path d="M55.8 48.2 L60.8 47.4 L60.2 45 L58.6 46.4 L57.4 44.8 Z" fill="#fbfbf8" stroke="#1d1d1f" stroke-linejoin="round" {...lw(1)} />
      <path d="M55.4 48.4 L61.6 47.4" fill="none" stroke="#1d1d1f" {...lw(1.2)} />
      <circle cx="50" cy="60" r="1.25" fill="#1d1d1f" />
      <circle cx="50" cy="66" r="1.25" fill="#1d1d1f" />
    </g>
  );
}

/**
 * A Tommy gun (Beta, agent; Mythic): held upright at the pawn's side. The metal (receiver, drum, finned barrel) in
 * its color, the wood (stock and grips) in the second. Drawn along its own x axis (stock at 0, muzzle at 82), then
 * tilted. Thinner outlines, so the barrel shows on a small pawn.
 */
function TommyGun({ p, p2 }: { p: Paint; p2: Paint }) {
  const fins = [];
  for (let x = 51.5; x < 64; x += 2) fins.push(<path key={x} d={`M${x} -3.2 V3.2`} />);
  return (
    <g transform="translate(64 90) rotate(-66)">
      <Region p={p2} name="stock" d={["M0 -3 L20 -2.6 L20 3.8 L0 9 Q-1.6 9 -1.6 7.4 L-1.6 -1.4 Q-1.6 -3 0 -3 Z"]} line={2} />
      <Region p={p2} name="grip" d={["M24 3 H30 L32 12.6 Q32.4 14.8 30.4 14.8 H27.4 Q25.6 14.8 25.3 13.2 Z", "M65.8 1.8 H71 L70.4 11.6 Q70.3 13.4 68.6 13.4 H67.8 Q66.2 13.4 66.2 11.8 Z"]} line={2} />
      <path d="M30.4 3 Q31 8.4 35.6 8.4 L36.8 3" fill="none" {...LINE} {...lw(1.6)} />
      <Region p={p} name="barrel" d={["M47 -1.8 H78 V1.8 H47 Z", "M76.8 -2.7 H82 V2.7 H76.8 Z"]} line={1.8} />
      <Region p={p} name="fins" d={["M50 -3.4 H64.5 V3.4 H50 Z"]} over={<g stroke="#000" opacity="0.4" {...lw(0.9)}>{fins}</g>} line={1.8} />
      <Region p={p} name="receiver" d={["M19 -4.6 H22 L23 -6.6 H25.4 L26.4 -4.6 H46 Q47.6 -4.6 47.6 -3 V3 Q47.6 4.2 46.4 4.2 H19 Z"]} line={2} />
      <Region p={p} name="drum" d={["M33 11.6 a7.8 7.8 0 1 0 15.6 0 a7.8 7.8 0 1 0 -15.6 0 Z"]} line={2} />
      <circle cx="40.8" cy="11.6" r="4.6" fill="none" stroke="#000" opacity="0.35" {...lw(1.2)} />
      {/* The drum's winding key (Nov 25): it turns a notch every 7 s (half a turn: it looks the same after). */}
      <Pivot x={40.8} y={11.6} cls="ia-notch">
        <path d="M37.4 11.6 H44.2" stroke="#1d1d1f" stroke-linecap="round" {...lw(2.6)} />
        <path d="M37.4 11.6 H44.2" stroke={lighten(p.hex, 0.55)} stroke-linecap="round" {...lw(1.1)} />
        <circle cx="40.8" cy="11.6" r="1.1" fill="#1d1d1f" />
      </Pivot>
      <path d="M79.6 -2.7 V-4.6" fill="none" {...LINE} {...lw(1.6)} />
      {/* A tiny puff of smoke from the muzzle, a second after the key turns. */}
      <Pivot x={83.4} y={-1.6} cls="ia-puff">
        <circle cx="83.6" cy="-2" r="1.7" fill="#cfd0d6" stroke="#3f3f46" {...lw(0.7)} />
        <circle cx="85.4" cy="-3.2" r="1.25" fill="#e4e4e7" stroke="#3f3f46" {...lw(0.7)} />
        <circle cx="82" cy="-3.6" r="1" fill="#e4e4e7" stroke="#3f3f46" {...lw(0.7)} />
      </Pivot>
    </g>
  );
}

/** Whether a color is dark (so details on it should be lighter). */
const isDark = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 < 0.25;
};

/**
 * A fake mustache (Beta, agent): a curled handlebar in its color at the mouth line (under a snowman's carrot, over a
 * gingerbread man's smile), combed with light strokes (a shade of it) so it reads on a black pawn too.
 */
const MUSTACHE =
  "M50 31.7 Q53.5 29.4 57.2 30.9 Q59.5 31.9 60.8 29.9 Q62.2 30.2 61.2 32.4 Q59.5 35.2 55.8 35.4 Q52.5 35.4 50 34.1 Q47.5 35.4 44.2 35.4 Q40.5 35.2 38.8 32.4 Q37.8 30.2 39.2 29.9 Q40.5 31.9 42.8 30.9 Q46.5 29.4 50 31.7 Z";
function FakeMustache({ p }: { p: Paint }) {
  return (
    <Region
      p={p}
      name="mustache"
      d={[MUSTACHE]}
      line={1.6}
      over={
        <g fill="none" stroke={lighten(p.hex, 0.5)} stroke-linecap="round" opacity="0.85" {...lw(0.7)}>
          <path d="M43.2 33.1 Q45.8 32.2 48.2 32.9 M51.8 32.9 Q54.2 32.2 56.8 33.1" />
        </g>
      }
    />
  );
}

/** A fedora (Beta, agent): a pinched crown and a snap brim in its color, a dark band (a light shade on a dark hat). */
function Fedora({ p }: { p: Paint }) {
  const band = isDark(p.hex) ? lighten(p.hex, 0.4) : "#2a2522";
  return (
    <g>
      <Region
        p={p}
        name="crown"
        d={["M39.4 23.6 L40.8 13.6 Q41.6 10 45.6 10.4 Q50 13 54.4 10.4 Q58.4 10 59.2 13.6 L60.6 23.6 Z"]}
        over={<rect x="38" y="18.2" width="24" height="4.4" fill={band} />}
      />
      <path d="M40 18.2 H60 M39.6 22.6 H60.4" fill="none" stroke="#1d1d1f" {...lw(1.1)} />
      <path d="M46.4 12.4 Q50 15.6 53.6 12.4" fill="none" stroke="#000" opacity="0.3" stroke-linecap="round" {...lw(1.2)} />
      <Region p={p} name="brim" d={["M29.6 24.6 Q30 22 34.6 22.4 Q50 23.4 65.4 22.4 Q70 22 70.4 24.6 Q70.2 26.8 66 26.4 Q58 25.6 50 26.6 Q42 25.6 34 26.4 Q29.8 26.8 29.6 24.6 Z"]} line={2.4} />
    </g>
  );
}

/** A briefcase (Beta, agent): the case in its color at the pawn's side, a dark leather handle and gold clasps. */
function Briefcase({ p }: { p: Paint }) {
  const clasp = { fill: "#e0b43a", stroke: "#1d1d1f", ...lw(1) };
  return (
    <g transform="rotate(-6 78 74)">
      <path d="M72.5 64 V60.4 Q72.5 58.4 74.5 58.4 H81.5 Q83.5 58.4 83.5 60.4 V64" fill="none" stroke="#1d1d1f" stroke-linecap="round" {...lw(4.4)} />
      <path d="M72.5 64 V60.4 Q72.5 58.4 74.5 58.4 H81.5 Q83.5 58.4 83.5 60.4 V64" fill="none" stroke="#5b3a22" stroke-linecap="round" {...lw(2)} />
      <Region
        p={p}
        name="case"
        d={["M63 66.4 Q63 63.6 65.8 63.6 H90.2 Q93 63.6 93 66.4 V85.2 Q93 88 90.2 88 H65.8 Q63 88 63 85.2 Z"]}
        over={<path d="M63 70.6 H93" stroke="#000" opacity="0.3" {...lw(1.2)} />}
      />
      <rect x="67.4" y="68.6" width="4.2" height="4.2" rx="0.8" {...clasp} />
      <rect x="84.4" y="68.6" width="4.2" height="4.2" rx="0.8" {...clasp} />
    </g>
  );
}

/**
 * A wire earpiece (Beta, agent): a bud at the side of the head and its coiled wire down to the collar, both in its
 * color. It sits just under where shades' arms go, so it shows with Dark Shades on.
 */
function WireEarpiece({ p }: { p: Paint }) {
  const coil = [];
  for (let y = 36.4; y < 49; y += 1.5) coil.push(<path key={y} d={`M58 ${y} l10 1.2`} />);
  return (
    <g>
      <Region
        p={p}
        name="wire"
        d={["M60.6 34.6 Q59.6 39.4 62.2 42.4 Q63.8 44.6 62.8 48.8 L66 49 Q67 44.2 64.8 40.8 Q63 38.2 63.6 35 Z"]}
        over={
          <g stroke={isDark(p.hex) ? lighten(p.hex, 0.5) : "#000"} opacity="0.45" {...lw(0.7)}>
            {coil}
          </g>
        }
        line={1.4}
      />
      <Region p={p} name="bud" d={["M59 32.6 a2.9 3.1 0 1 0 5.8 0 a2.9 3.1 0 1 0 -5.8 0 Z"]} line={1.6} />
      <circle cx="61.1" cy="31.6" r="0.9" fill="#fff" opacity="0.75" />
    </g>
  );
}

/** A bandana (Beta, pirate): tied over the top of the head, knotted at the side with two tails; white dots. */
function Bandana({ p }: { p: Paint }) {
  const dots = [
    [44, 21.6],
    [50, 19.6],
    [56, 21.6],
    [46.6, 22.8],
    [53.4, 22.8],
  ].map(([x, y]) => <circle key={`${x},${y}`} cx={x} cy={y} r="1" />);
  return (
    <g>
      <Region p={p} name="tails" d={["M60.2 22.4 L67.6 19.4 L66.8 24.4 Z", "M60.2 23.4 L66.2 28.8 L62.4 29.6 Z"]} line={2} />
      <Region
        p={p}
        name="cap"
        d={["M40.4 25.8 Q39.8 16.6 50 16.4 Q60.2 16.6 59.6 25.8 Q50 23.6 40.4 25.8 Z"]}
        line={2.4}
      />
      <g fill="#fbfbf8" opacity="0.95">
        {dots}
      </g>
      <Region p={p} name="knot" d={["M58.6 23 a2.1 2.1 0 1 0 4.2 0 a2.1 2.1 0 1 0 -4.2 0 Z"]} line={1.6} />
    </g>
  );
}

/** A hook (Beta, pirate): a steel hook out of a cuff in its color, at the pawn's side. */
function Hook({ p }: { p: Paint }) {
  const hook = "M74 66 V50.6 A6.4 6.4 0 1 0 61.2 50.6 L63.4 53.2";
  return (
    <g transform="rotate(10 74 70)">
      <path d={hook} fill="none" stroke="#1d1d1f" stroke-linecap="round" stroke-linejoin="round" {...lw(4.6)} />
      <path d={hook} fill="none" stroke="#cfd5dc" stroke-linecap="round" stroke-linejoin="round" {...lw(2.4)} />
      <path d="M75.2 64 V51 A5 5 0 0 0 72.4 46.4" fill="none" stroke="#fff" opacity="0.6" stroke-linecap="round" {...lw(0.8)} />
      <rect x="70.6" y="63.4" width="6.8" height="4.4" rx="1" fill="#9aa3ad" {...LINE} {...lw(1.6)} />
      <Region
        p={p}
        name="cuff"
        d={["M68.6 67.4 H79.4 L83.4 82 Q74 85.2 64.6 82 Z"]}
        over={<path d="M64 78.4 Q74 81.4 84 78.4" fill="none" stroke="#000" opacity="0.28" {...lw(1.6)} />}
        line={2.2}
      />
    </g>
  );
}

/** A cutlass (Beta, pirate): a curved steel blade, the guard, grip and pommel in its color, at the pawn's side. */
function Cutlass({ p }: { p: Paint }) {
  return (
    <g transform="rotate(12 80 60)">
      <path d="M77.2 73 L77.2 40 Q77 25 70.2 15.2 Q81.6 20 83 37 L82.4 73 Z" fill="#d6dbe1" {...LINE} {...lw(1.8)} />
      <path d="M79.4 70 L79.4 40 Q79.2 29 75 21.4" fill="none" stroke="#fff" opacity="0.7" stroke-linecap="round" {...lw(0.9)} />
      <Region p={p} name="grip" d={["M77.4 77 H82.2 L82.6 88 H77 Z"]} over={<path d="M77 80 l5.6 -1.4 M77 83 l5.6 -1.4 M77 86 l5.6 -1.4" stroke="#000" opacity="0.3" {...lw(0.8)} />} line={1.6} />
      <Region
        p={p}
        name="guard"
        d={[
          "M71.4 72.6 Q71.4 71.2 72.8 71.2 H87.2 Q88.6 71.2 88.6 72.6 V75.6 Q88.6 77 87.2 77 H72.8 Q71.4 77 71.4 75.6 Z",
          "M86 76.6 Q91.8 83 84 91.4 L82 89.6 Q87.6 83.6 83.4 77 Z",
          "M76.6 89.6 a3.2 2.6 0 1 0 6.4 0 a3.2 2.6 0 1 0 -6.4 0 Z",
        ]}
        line={1.8}
      />
    </g>
  );
}

/**
 * A spyglass (Beta, pirate): an extended brass telescope raised at the pawn's side, its barrel in its color. Drawn
 * along its own x axis (eyepiece at 0, the lens at 62), then tilted.
 */
function Spyglass({ p }: { p: Paint }) {
  const brass = { fill: "#d9a93a", ...LINE, ...lw(1.6) };
  return (
    <g transform="translate(66 90) rotate(-62)">
      <rect x="0" y="-2.2" width="7" height="4.4" rx="1" {...brass} />
      <rect x="6.4" y="-3" width="14" height="6" rx="0.6" {...brass} />
      <path d="M8.6 -3 V3 M18.2 -3 V3" stroke="#8a6416" {...lw(0.9)} />
      <Region
        p={p}
        name="barrel"
        d={["M20 -4.2 L52 -5 V5 L20 4.2 Z"]}
        over={<path d="M21 -2.2 L51 -2.8" stroke="#fff" opacity="0.45" stroke-linecap="round" {...lw(1.2)} />}
        line={1.8}
      />
      <rect x="19" y="-4.8" width="3.6" height="9.6" rx="0.8" {...brass} />
      <rect x="35" y="-5.2" width="3" height="10.4" rx="0.8" {...brass} />
      <rect x="51" y="-6.2" width="8.4" height="12.4" rx="1.2" {...brass} />
      <path d="M53.6 -6.2 V6.2" stroke="#8a6416" {...lw(0.9)} />
      <ellipse cx="59.4" cy="0" rx="1.4" ry="5" fill="#9fd3f0" stroke="#1d1d1f" {...lw(1)} />
    </g>
  );
}

/**
 * A captain's coat (Beta, pirate; a skin): the pawn in a long coat in its color, opening at the hem to show the pawn
 * (so it reads as white or black), wide cuffs and lapels a shade of it, two rows of gold buttons, a white cravat.
 */
const COAT =
  "M43.6 36.2 Q50 39.2 56.4 36.2 L64.4 38.4 Q69.8 40.6 70 47 L71.4 69 L75.4 84.2 Q64 87.6 55.6 85.6 L50 64 L44.4 85.6 Q36 87.6 24.6 84.2 L28.6 69 L30 47 Q30.2 40.6 35.6 38.4 Z";
function CaptainsCoat({ p, side }: { p: Paint; side: "w" | "b" }) {
  const shade = isDark(p.hex) ? lighten(p.hex, 0.3) : darken(p.hex, 0.25);
  const buttons = [46, 52, 58].flatMap((y) => [
    <circle key={`l${y}`} cx="44.6" cy={y} r="1.35" />,
    <circle key={`r${y}`} cx="55.4" cy={y} r="1.35" />,
  ]);
  return (
    <g>
      <g transform="scale(2.2222)">
        <path d={PAWN_PATH} fill={side === "w" ? "#fff" : "#000"} stroke="#000" stroke-width="1.5" stroke-linecap="round" />
      </g>
      <Region
        p={p}
        name="coat"
        d={[COAT]}
        over={
          <g fill={shade}>
            <path d="M43.6 36.2 L39.4 46 L43 46.6 L41.2 49.6 L47.4 54 L46.6 38 Z" />
            <path d="M56.4 36.2 L60.6 46 L57 46.6 L58.8 49.6 L52.6 54 L53.4 38 Z" />
            <path d="M27.8 64.6 L37.4 64.2 L37.8 70.6 L27.4 71.2 Z" />
            <path d="M72.2 64.6 L62.6 64.2 L62.2 70.6 L72.6 71.2 Z" />
          </g>
        }
      />
      <g fill="none" stroke="#1d1d1f" stroke-linejoin="round" stroke-linecap="round" {...lw(1.2)}>
        <path d="M43.6 36.4 L39.4 46 L43 46.6 L41.2 49.6 L47.4 54" />
        <path d="M56.4 36.4 L60.6 46 L57 46.6 L58.8 49.6 L52.6 54" />
        <path d="M27.8 64.6 L37.4 64.2 L37.8 70.6 L27.4 71.2 M72.2 64.6 L62.6 64.2 L62.2 70.6 L72.6 71.2" />
        <path d="M37.6 47 L37.4 64.2 M62.4 47 L62.6 64.2" opacity="0.6" />
      </g>
      <path d="M46 36.8 Q50 39 54 36.8 L55 40.6 Q52.6 42.6 53.6 46 L50 48.6 L46.4 46 Q47.4 42.6 45 40.6 Z" fill="#fbfbf8" stroke="#1d1d1f" stroke-linejoin="round" {...lw(1.1)} />
      <path d="M47.6 42.4 Q50 44 52.4 42.4 M48 45.4 Q50 46.8 52 45.4" fill="none" stroke="#9ca3af" stroke-linecap="round" {...lw(0.8)} />
      <g fill="#f2c14e" stroke="#7a5410" {...lw(0.8)}>
        {buttons}
      </g>
    </g>
  );
}

/**
 * A pirate hat (Beta, pirate; Legendary): a tricorn seen from the front, its brim turned up to a point at each side,
 * in its color; gold trim along the brim, a white skull and crossbones.
 */
const TRICORN = "M25 9.4 Q32 15 38.4 14.6 Q45 13.8 50 17 Q55 13.8 61.6 14.6 Q68 15 75 9.4 Q73.8 19.6 67 24.2 Q50 27.8 33 24.2 Q26.2 19.6 25 9.4 Z";
const TRIM = "M27.6 12.8 Q33 17.2 38.4 16.8 Q45 16 50 19.2 Q55 16 61.6 16.8 Q67 17.2 72.4 12.8";
function PirateHat({ p }: { p: Paint }) {
  return (
    <g>
      <Region p={p} name="crown" d={["M38.4 16 Q39.4 7.2 50 7.2 Q60.6 7.2 61.6 16 Z"]} line={2.4} />
      <Region
        p={p}
        name="brim"
        d={[TRICORN]}
        line={2.4}
      />
      <g fill="none" stroke-linecap="round">
        <path d={TRIM} stroke="#1d1d1f" {...lw(2.8)} />
        <path d={TRIM} stroke="#f0c040" {...lw(1.6)} />
      </g>
      <path d="M45.2 20.2 L54.8 27.2 M54.8 20.2 L45.2 27.2" stroke="#1d1d1f" stroke-linecap="round" {...lw(2.8)} />
      <path d="M45.2 20.2 L54.8 27.2 M54.8 20.2 L45.2 27.2" stroke="#fbfbf8" stroke-linecap="round" {...lw(1.5)} />
      <path d="M46.6 22.8 Q46.6 19 50 19 Q53.4 19 53.4 22.8 Q53.4 24.2 52.2 24.8 V26 H47.8 V24.8 Q46.6 24.2 46.6 22.8 Z" fill="#fbfbf8" stroke="#1d1d1f" stroke-linejoin="round" {...lw(0.8)} />
      <circle cx="48.6" cy="22.6" r="1" fill="#1d1d1f" />
      <circle cx="51.4" cy="22.6" r="1" fill="#1d1d1f" />
    </g>
  );
}

/**
 * A parrot (Beta, pirate; Mythic): perched on the pawn's left shoulder (as we see it), facing out, so it leaves the
 * eyepatch and the earpiece side clear. Its body in the first color,
 * its wing and long tail in the second; a hooked beak and a ringed eye.
 */
function Parrot({ p, p2 }: { p: Paint; p2: Paint }) {
  return (
    <g transform="translate(102.6 -0.4) scale(-1 1)">
      <Region p={p2} name="tail" d={["M64 35.4 L68 34.8 L74.6 55.4 L71 56.4 Z", "M67 35 L70.4 34.2 L79.4 52 L76.2 53.4 Z"]} line={1.7} />
      <Region
        p={p}
        name="body"
        d={["M59.6 29.4 Q59.6 20.4 66.6 20.4 Q73.2 20.8 72.6 29.8 Q71.8 37.8 64.4 40.6 Q59.6 36.8 59.6 29.4 Z"]}
        line={2}
      />
      <Region p={p} name="head" d={["M60.4 16.6 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0 Z"]} line={2} />
      <path d="M71.6 13.4 Q77.6 13.6 77.2 19.8 Q75.6 17.6 72.2 18.4 Z" fill="#f2c14e" stroke="#1d1d1f" stroke-linejoin="round" {...lw(1.2)} />
      <circle cx="68.4" cy="15.2" r="2.1" fill="#fbfbf8" stroke="#1d1d1f" {...lw(0.8)} />
      <circle cx="68.9" cy="15.2" r="1" fill="#1d1d1f" />
      {/* Nov 25: a quick double flap of its wing every 6 s. */}
      <Pivot x={65.4} y={25} cls="ia-flap">
        <Region p={p2} name="wing" d={["M61.8 25.4 Q66.8 23.6 69.8 28 Q70 34.8 64.4 40 Q60.6 34.4 61.8 25.4 Z"]} line={1.5} />
      </Pivot>
      <path d="M62 40.2 l-1.8 1.4 M62 40.2 l0.6 1.8 M66.2 39.6 l-1.2 1.6 M66.2 39.6 l1.2 1.6" fill="none" stroke="#3f3f46" stroke-linecap="round" {...lw(1.2)} />
    </g>
  );
}

/** A ninja headband (Beta, ninja): a band across the forehead, knotted at the side, its long tails flying out; all in its color. */
function NinjaHeadband({ p }: { p: Paint }) {
  return (
    <g>
      <Region p={p} name="tails" d={["M58.4 23.6 Q64 20.4 72.4 17.2 Q69.4 20.8 71 22.4 Q65 22.8 59.4 26.2 Z", "M58.8 25.4 Q64.6 25.6 70.6 29.8 Q67.4 30.4 67.2 32.4 Q62.8 28.4 58.6 27.4 Z"]} line={1.8} />
      <Region p={p} name="band" d={["M40.6 22.4 Q50 20.2 59.4 22.4 L59.8 26.8 Q50 24.8 40.2 26.8 Z"]} line={2} />
      <Region p={p} name="knot" d={["M57.4 24.6 a2.2 2.2 0 1 0 4.4 0 a2.2 2.2 0 1 0 -4.4 0 Z"]} line={1.6} />
    </g>
  );
}

/** A shuriken (Beta, ninja): a four-pointed throwing star in its color, a hole in the middle, at the pawn's side. */
function Shuriken({ p }: { p: Paint }) {
  const star = "M77 45 L80.8 58.2 L94 62 L80.8 65.8 L77 79 L73.2 65.8 L60 62 L73.2 58.2 Z";
  const hole = "M75.2 62 a1.8 1.8 0 1 0 3.6 0 a1.8 1.8 0 1 0 -3.6 0 Z";
  return (
    <g transform="rotate(18 77 62)">
      <Region
        p={p}
        name="star"
        d={[`${star} ${hole}`]}
        over={<path d="M77 49.2 L77 74.8 M64.2 62 L89.8 62" stroke={lighten(p.hex, 0.5)} opacity="0.7" {...lw(0.9)} />}
        line={1.8}
      />
    </g>
  );
}

/** A ninja mask (Beta, ninja): a cloth over everything below the eyes, in its color, with a fold or two. */
function NinjaMask({ p }: { p: Paint }) {
  return (
    <Region
      p={p}
      name="mask"
      d={["M40.6 29.2 Q50 31.2 59.4 29.2 Q59.8 35.4 55.8 38.2 Q50 40.4 44.2 38.2 Q40.2 35.4 40.6 29.2 Z"]}
      over={<path d="M44.6 34.6 Q50 36.2 55.4 34.6" fill="none" stroke="#000" opacity="0.3" stroke-linecap="round" {...lw(1)} />}
      line={1.8}
    />
  );
}

/** Nunchucks (Beta, ninja): two sticks in its color joined by a short steel chain, hanging at the pawn's side. */
function Nunchucks({ p }: { p: Paint }) {
  const stick = (x: number, y: number, r: number) => `M${x - 2.6} ${y} H${x + 2.6} V${y + 24} Q${x + 2.6} ${y + 26} ${x} ${y + 26} Q${x - 2.6} ${y + 26} ${x - 2.6} ${y + 24} Z`;
  const links = [
    [72.6, 47.4],
    [74.8, 44.6],
    [78, 43.4],
    [81.2, 44.6],
    [83.4, 47.4],
  ];
  return (
    <g>
      <g fill="none" stroke="#1d1d1f" {...lw(2.2)}>
        {links.map(([x, y]) => (
          <ellipse key={x} cx={x} cy={y} rx="1.4" ry="1" />
        ))}
      </g>
      <g fill="none" stroke="#cfd5dc" {...lw(1)}>
        {links.map(([x, y]) => (
          <ellipse key={x} cx={x} cy={y} rx="1.4" ry="1" />
        ))}
      </g>
      <g transform="rotate(14 71 50)">
        <Region p={p} name="left" d={[stick(71, 49, 0)]} over={<path d="M68 66 h6 M68 69 h6 M68 72 h6" stroke="#000" opacity="0.3" {...lw(0.8)} />} line={1.8} />
      </g>
      <g transform="rotate(-24 85 50)">
        <Region p={p} name="right" d={[stick(85, 49, 0)]} over={<path d="M82 66 h6 M82 69 h6 M82 72 h6" stroke="#000" opacity="0.3" {...lw(0.8)} />} line={1.8} />
      </g>
    </g>
  );
}

/**
 * A katana (Beta, ninja): in its scabbard at the pawn's side, a hand's width of steel showing. The hilt's wrap and the
 * scabbard in its color, a dark diamond pattern on the wrap, a gold guard. Drawn along its own x axis (pommel at 0,
 * the scabbard's tip at 84), then tilted.
 */
function Katana({ p }: { p: Paint }) {
  const diamonds = [];
  for (let x = 3; x < 17; x += 3.4) diamonds.push(<path key={x} d={`M${x} 0 L${x + 1.7} -1.6 L${x + 3.4} 0 L${x + 1.7} 1.6 Z`} />);
  return (
    <g transform="translate(63 92) rotate(-68)">
      <Region
        p={p}
        name="hilt"
        d={["M1 -2.4 H18 V2.4 H1 Z"]}
        over={
          <g fill="#000" opacity="0.32">
            {diamonds}
          </g>
        }
        line={1.6}
      />
      <rect x="-1.4" y="-2.8" width="2.8" height="5.6" rx="1" fill="#2a2522" {...LINE} {...lw(1.3)} />
      <rect x="23" y="-2" width="5" height="4" fill="#dfe4ea" {...LINE} {...lw(1.3)} />
      <path d="M23.6 -0.9 H27.6" stroke="#fff" opacity="0.8" {...lw(0.7)} />
      <Region p={p} name="scabbard" d={["M27.6 -2.6 Q56 -3.4 84 -1.2 Q86 0.2 84 1.6 Q56 3.4 27.6 2.6 Z"]} over={<path d="M38 -2.8 V2.8 M41 -2.8 V2.8" stroke="#000" opacity="0.35" {...lw(0.9)} />} line={1.7} />
      <ellipse cx="20.6" cy="0" rx="2.2" ry="5.6" fill="#d9a93a" {...LINE} {...lw(1.4)} />
    </g>
  );
}

/**
 * A ninja hood (Beta, ninja; Epic): a hood over the whole head and down to the shoulders, in its color, with one slit
 * for the eyes. The piece shows through the slit (so it's still white or black), and two eyes look out.
 */
/** (The slit is wound the other way from the hood, so it's a hole.) */
const HOOD_SLIT = "M41.6 29 Q50 32.8 58.4 29 Q50 25.4 41.6 29 Z";
function NinjaHood({ p, side }: { p: Paint; side: "w" | "b" }) {
  const eye = side === "w" ? "#1d1d1f" : "#f8fafc";
  return (
    <g>
      <Region
        p={p}
        name="hood"
        d={[`M50 16.2 Q62.4 16.2 62.6 29 Q62.6 35 60 38 Q66 40.2 66.4 43.6 Q50 47.6 33.6 43.6 Q34 40.2 40 38 Q37.4 35 37.4 29 Q37.6 16.2 50 16.2 Z ${HOOD_SLIT}`]}
        over={<path d="M40.4 38.2 Q50 41.4 59.6 38.2" fill="none" stroke="#000" opacity="0.28" {...lw(1.2)} />}
        line={2.2}
      />
      <circle cx="46.2" cy="29" r="1.25" fill={eye} />
      <circle cx="53.8" cy="29" r="1.25" fill={eye} />
    </g>
  );
}

/**
 * A ninja gi (Beta, ninja; Epic; a skin): the pawn in a wrap-front gi in its color with wide sleeves, the collar a
 * shade of it, and a black belt, knotted, its ends hanging. The pawn's head, its base and the V at the neck show.
 */
const GI = "M44 36.4 L50 43.4 L56 36.4 L64.2 38.4 Q70.2 40.6 72.4 47 L76.6 59.6 L69.6 61.6 L70 75.2 Q50 79.4 30 75.2 L30.4 61.6 L23.4 59.6 L27.6 47 Q29.8 40.6 35.8 38.4 Z";
function NinjaGi({ p, side }: { p: Paint; side: "w" | "b" }) {
  const collar = isDark(p.hex) ? lighten(p.hex, 0.35) : darken(p.hex, 0.22);
  return (
    <g>
      <g transform="scale(2.2222)">
        <path d={PAWN_PATH} fill={side === "w" ? "#fff" : "#000"} stroke="#000" stroke-width="1.5" stroke-linecap="round" />
      </g>
      <Region
        p={p}
        name="gi"
        d={[GI]}
        over={
          <g fill={collar}>
            <path d="M43.6 36.6 L46.2 36.4 L57.4 58.6 L54.4 58.6 Z" />
            <path d="M56.4 36.6 L53.8 36.4 L50 43.4 L51.4 46.4 Z" />
          </g>
        }
      />
      <g fill="none" stroke="#1d1d1f" stroke-linejoin="round" stroke-linecap="round" {...lw(1.2)}>
        <path d="M43.6 36.6 L57.4 58.6 M46.2 36.4 L54.6 52.8" />
        <path d="M56.4 36.6 L51.4 46.4" />
        <path d="M34.6 47.6 L31.6 60.4 M65.4 47.6 L68.4 60.4" opacity="0.6" />
      </g>
      <path d="M30.3 58.2 Q50 61.4 69.7 58.2 L69.8 62.6 Q50 65.8 30.2 62.6 Z" fill="#17171a" stroke="#1d1d1f" stroke-linejoin="round" {...lw(1.2)} />
      <path d="M48.4 62.8 L45 72 L47.6 72.4 L50.2 64 Z M51.6 62.8 L55.6 71.6 L53 72.2 L50 64 Z" fill="#17171a" stroke={side === "w" ? "#1d1d1f" : "#6b7280"} stroke-linejoin="round" {...lw(0.9)} />
      <rect x="47.6" y="59.2" width="4.8" height="4.6" rx="1" fill="#17171a" stroke={side === "w" ? "#1d1d1f" : "#6b7280"} {...lw(0.9)} />
    </g>
  );
}

/**
 * Rabbit in a Hat (Spring Crate #1, the magician's second item; the director's brief left it open): a magician's black top hat, its band
 * and its lining in its color, a white rabbit peeking out of the top. Now and then (7 s) the rabbit ducks into the hat and pops back up
 * (`ia-peek`: one group moves down behind the hat's front and back).
 */
function MagicHat({ p }: { p: Paint }) {
  const BLACK = "#1b1b20";
  const fur = { fill: "#fbfbf8", stroke: "#1d1d1f", "stroke-linejoin": "round" as const, ...lw(1.5) };
  return (
    <g>
      <path d="M31 24.6 Q31 22.2 34 22.2 H66 Q69 22.2 69 24.6 Q69 27.6 66 27.6 H34 Q31 27.6 31 24.6 Z" fill={BLACK} {...LINE} {...lw(2.4)} />
      {/* The hat's back wall and its lining, seen through the open top. */}
      <ellipse cx="50" cy="11" rx="12.5" ry="3.2" fill={BLACK} {...LINE} {...lw(2.4)} />
      <Region p={p} name="lining" d={["M39.4 11 A10.6 2.3 0 1 0 60.6 11 A10.6 2.3 0 1 0 39.4 11 Z"]} outline={false} />
      <g class="ia ia-peek">
        <g transform="translate(0 3)">
          <path d="M44.4 3 Q41.6 -5.4 44.6 -8.2 Q48.2 -6.6 48.6 1.6 Z" {...fur} />
          <path d="M55.6 3 Q58.4 -5.4 55.4 -8.2 Q51.8 -6.6 51.4 1.6 Z" {...fur} />
          <path d="M45.4 0.6 Q44.2 -3.8 45.2 -5.8 Q46.8 -3.6 47 0.4 Z M54.6 0.6 Q55.8 -3.8 54.8 -5.8 Q53.2 -3.6 53 0.4 Z" fill="#f6a5c0" />
          <path d="M43.6 6 Q43.6 0 50 0 Q56.4 0 56.4 6 Q56.4 12 50 12 Q43.6 12 43.6 6 Z" {...fur} />
          <circle cx="47.3" cy="4.6" r="1" fill="#1d1d1f" />
          <circle cx="52.7" cy="4.6" r="1" fill="#1d1d1f" />
          <path d="M49.1 6.5 H50.9 L50 7.6 Z" fill="#f6a5c0" stroke="#1d1d1f" stroke-linejoin="round" {...lw(0.6)} />
        </g>
      </g>
      {/* The hat's front, over the rabbit: the crown from its open rim down to the brim. */}
      <path d="M37.5 11 A12.5 3.2 0 0 0 62.5 11 L61 23 H39 Z" fill={BLACK} {...LINE} {...lw(2.4)} />
      <Region p={p} name="band" d={["M38.7 17.6 Q50 20.4 61.3 17.6 L61 22.4 H39 Z"]} line={1.6} />
      <path d="M41.4 14 L41.8 16.4" stroke="#fff" opacity="0.3" stroke-linecap="round" {...lw(1.2)} />
    </g>
  );
}

/** A ribbon `w` wide along a cubic curve (a hose): its outline as one closed path. */
function band(p0: number[], p1: number[], p2: number[], p3: number[], w: number): string {
  const left: string[] = [];
  const right: string[] = [];
  const N = 14;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const u = 1 - t;
    const at = (k: number) => u * u * u * p0[k]! + 3 * u * u * t * p1[k]! + 3 * u * t * t * p2[k]! + t * t * t * p3[k]!;
    const d = (k: number) => 3 * u * u * (p1[k]! - p0[k]!) + 6 * u * t * (p2[k]! - p1[k]!) + 3 * t * t * (p3[k]! - p2[k]!);
    const len = Math.hypot(d(0), d(1)) || 1;
    const nx = (-d(1) / len) * (w / 2);
    const ny = (d(0) / len) * (w / 2);
    left.push(`${+(at(0) + nx).toFixed(2)} ${+(at(1) + ny).toFixed(2)}`);
    right.unshift(`${+(at(0) - nx).toFixed(2)} ${+(at(1) - ny).toFixed(2)}`);
  }
  return `M${left.join(" L")} L${right.join(" L")} Z`;
}
const HOSE_TAIL = band([89.6, 70], [97, 60], [86, 58], [82.4, 49], 4.4);
/**
 * Puddles' Watering Hose (Spring Crate #1; Eric, Dec 17: "a little hose with a nozzle ... occasionally a tiny squirt"): a coiled garden
 * hose at the pawn's side in its second color, its end rising to a spray nozzle in its first. Every 8 s three drops squirt from the
 * nozzle and fall away (`ia-squirt`: transforms and opacity, like the Tommy Gun's puff); the rest of the time nothing moves.
 */
function WateringHose({ p, p2 }: { p: Paint; p2: Paint }) {
  const ring = (r: number) => `M${79 - r} 75 a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0 Z`;
  const hole = "M73.6 75 a5.4 5.4 0 1 1 10.8 0 a5.4 5.4 0 1 1 -10.8 0 Z";
  const drop = (x: number, y: number, r: number) => `M${x} ${y - r * 1.7} Q${x + r * 1.5} ${y + r * 0.6} ${x} ${y + r} Q${x - r * 1.5} ${y + r * 0.6} ${x} ${y - r * 1.7} Z`;
  const brass = { fill: "#e0b43a", stroke: "#1d1d1f", "stroke-linejoin": "round" as const, ...lw(1.2) };
  return (
    <g transform="translate(80 62) scale(1.12) translate(-80 -62)">
      <Region p={p2} name="tail" d={[HOSE_TAIL]} line={2} />
      <Region
        p={p2}
        name="coil"
        d={[`${ring(13.4)} ${hole}`]}
        over={
          <g fill="none" stroke="#000" opacity="0.32" {...lw(1.1)}>
            <circle cx="79" cy="75" r="9.4" />
            <path d="M68.6 68.6 A12 12 0 0 1 76 62.4" stroke="#fff" opacity="0.9" stroke-linecap="round" />
          </g>
        }
        line={2.2}
      />
      {/* The brass coupling where the hose meets the nozzle. */}
      <path d="M79.4 48.4 L85 46.4 L86 49.6 L80.6 51.6 Z" {...brass} />
      <Region p={p} name="grip" d={["M77.8 38.6 L83.6 36.6 L86.2 46.2 Q83.4 48.6 80.2 48.2 Z"]} line={1.8} />
      <Region p={p} name="barrel" d={["M75.6 37.4 Q74.6 34.6 77 33.4 L86.6 27.6 L90.4 33 L81.4 39.6 Q78.4 41 76.6 39.2 Z"]} line={1.8} />
      <path d="M86 27 L91.4 34.2 L93.6 32.6 L88.2 25.4 Z" {...brass} />
      <path d="M84.4 41.2 Q87.6 41.4 87.4 44.6" fill="none" stroke="#1d1d1f" stroke-linecap="round" {...lw(1.3)} />
      {[
        [5.6, -6.4, 0, 1.5],
        [8.2, -3.4, 0.12, 1.2],
        [3.4, -8.6, 0.2, 1.1],
      ].map(([dx, dy, delay, r], i) => (
        <Pivot key={i} x={91.4} y={28.6} cls="ia-squirt" style={`--dx:${dx}px;--dy:${dy}px;animation-delay:${delay}s`}>
          <path d={drop(91.4, 28.6, r!)} fill="#8fd8ff" stroke="#1f6f9c" stroke-linejoin="round" {...lw(0.5)} />
        </Pivot>
      ))}
    </g>
  );
}

/** A magician's bow tie (Spring Crate #1): two wings and a knot at the neck, all in its color. */
function BowTie({ p }: { p: Paint }) {
  const WING = "M49 36 L41.4 31.4 Q39.8 31 39.8 32.8 V39.2 Q39.8 41 41.4 40.6 Z";
  return (
    <g>
      <Region p={p} name="wings" d={[WING, mirror(WING)]} line={1.8} over={<path d="M42 34 L46 36 L42 38 M58 34 L54 36 L58 38" fill="none" stroke="#000" opacity="0.3" stroke-linecap="round" {...lw(0.9)} />} />
      <Region p={p} name="knot" d={["M47.4 34.4 Q47.4 33.4 48.4 33.4 H51.6 Q52.6 33.4 52.6 34.4 V37.6 Q52.6 38.6 51.6 38.6 H48.4 Q47.4 38.6 47.4 37.6 Z"]} line={1.6} />
    </g>
  );
}

/** A fan of three playing cards (Spring Crate #1, the magician's), held at the pawn's side, their backs in its color. */
function CardFan({ p }: { p: Paint }) {
  const CARD = "M71.6 53.4 Q71.6 52 73 52 H83 Q84.4 52 84.4 53.4 V71.6 Q84.4 73 83 73 H73 Q71.6 73 71.6 71.6 Z";
  const back = (
    <g fill="none" stroke="#fff" opacity="0.75" stroke-linejoin="round" {...lw(0.9)}>
      <rect x="73.6" y="54" width="8.8" height="17" rx="0.6" />
      <path d="M78 57.4 L80.8 62.5 L78 67.6 L75.2 62.5 Z" />
    </g>
  );
  return (
    <g>
      {[-26, 0, 26].map((turn, i) => (
        <g key={i} transform={`rotate(${turn} 78 80)`}>
          <Region p={p} name={`card${"abc"[i]}`} d={[CARD]} over={back} line={1.8} />
        </g>
      ))}
    </g>
  );
}

/** A gardener's sun hat (Spring Crate #1): a wide straw brim and a round crown in its color, a daisy on the band. */
function SunHat({ p }: { p: Paint }) {
  const PETAL = "M63 15.6 Q61.6 12.6 63 11.2 Q64.4 12.6 63 15.6 Z";
  return (
    <g>
      <Region
        p={p}
        name="brim"
        d={["M26 25 Q26 21.6 36 21.4 H64 Q74 21.6 74 25 Q74 28.4 64 28.6 H36 Q26 28.4 26 25 Z"]}
        over={<path d="M30 25.6 Q50 28 70 25.6" fill="none" stroke="#000" opacity="0.22" {...lw(1)} />}
        line={2.4}
      />
      <Region
        p={p}
        name="crown"
        d={["M38.6 23.4 Q38.2 9 50 9 Q61.8 9 61.4 23.4 Z"]}
        over={<path d="M38 20.6 H62" stroke="#000" opacity="0.35" {...lw(3.4)} />}
        line={2.4}
      />
      {[0, 72, 144, 216, 288].map((turn) => (
        <path key={turn} d={PETAL} transform={`rotate(${turn} 63 17.4)`} fill="#fbfbf8" stroke="#1d1d1f" stroke-linejoin="round" {...lw(0.7)} />
      ))}
      <circle cx="63" cy="17.4" r="1.9" fill="#f2c14e" stroke="#1d1d1f" {...lw(0.7)} />
    </g>
  );
}

/** A small five-point star centered on (x, y), `r` to its points. */
const star5 = (x: number, y: number, r: number) =>
  `M${Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI * i) / 5 - Math.PI / 2;
    const d = i % 2 ? r * 0.42 : r;
    return `${+(x + d * Math.cos(a)).toFixed(2)} ${+(y + d * Math.sin(a)).toFixed(2)}`;
  }).join(" L")} Z`;
/**
 * The Magician's Cape (Spring Crate #1, a skin): the pawn in a cape that hangs open from its shoulders, the outside in its color with a
 * few gold stars, the high collar and the lining in its second color, a gold clasp at the neck.
 */
function MagicianCape({ p, p2, side }: { p: Paint; p2: Paint; side: "w" | "b" }) {
  const PANEL = "M44.4 36.6 L36.6 38.6 Q30.6 40.8 29.6 47 L22.4 82.4 Q33 86.6 44 84.4 L46.6 52 Z";
  const LINING = "M44.4 36.6 L46.6 52 L44 84.4 L39.6 85.2 L42.4 52 L41.4 37.4 Z";
  const COLLAR = "M44.6 37 L36.4 39.2 Q31.4 33 33 25.6 Q39.6 28.6 43.6 34.4 Z";
  const gold = { fill: "#f2c14e", stroke: "#1d1d1f", "stroke-linejoin": "round" as const, ...lw(0.8) };
  return (
    <g>
      <g transform="scale(2.2222)">
        <path d={PAWN_PATH} fill={side === "w" ? "#fff" : "#000"} stroke="#000" stroke-width="1.5" stroke-linecap="round" />
      </g>
      <Region p={p} name="cape" d={[PANEL, mirror(PANEL)]} line={2.6} />
      <Region p={p2} name="lining" d={[LINING, mirror(LINING)]} line={1.4} />
      <Region p={p2} name="collar" d={[COLLAR, mirror(COLLAR)]} line={2.2} />
      {[
        [34.6, 56, 2.6],
        [31.4, 72, 2],
        [65.6, 62, 2.6],
        [69.4, 76, 1.8],
        [63.6, 47, 1.7],
      ].map(([x, y, r]) => (
        <path key={`${x}`} d={star5(x!, y!, r!)} {...gold} />
      ))}
      <path d="M45 39.4 Q50 42.4 55 39.4" fill="none" stroke="#1d1d1f" stroke-linecap="round" {...lw(2.6)} />
      <path d="M45 39.4 Q50 42.4 55 39.4" fill="none" stroke="#f2c14e" stroke-linecap="round" {...lw(1.3)} />
      <circle cx="44.8" cy="39.2" r="1.9" {...gold} />
      <circle cx="55.2" cy="39.2" r="1.9" {...gold} />
    </g>
  );
}

/**
 * Garden Overalls (Spring Crate #1, a skin): the pawn in bib overalls in its color over a shirt in its second color, brass buttons on
 * the straps and a carrot in the bib pocket.
 */
function GardenOveralls({ p, p2, side }: { p: Paint; p2: Paint; side: "w" | "b" }) {
  const STRAP = "M40.6 48 L43.2 36.8 L46.6 38.2 L44.6 48 Z";
  const brass = { fill: "#e0b43a", stroke: "#1d1d1f", ...lw(0.9) };
  return (
    <g>
      <g transform="scale(2.2222)">
        <path d={PAWN_PATH} fill={side === "w" ? "#fff" : "#000"} stroke="#000" stroke-width="1.5" stroke-linecap="round" />
      </g>
      <Region p={p2} name="shirt" d={[SUIT]} over={<path d="M44.2 36.4 Q50 41.6 55.8 36.4" fill="none" stroke="#000" opacity="0.3" {...lw(1.4)} />} />
      <Region
        p={p}
        name="overalls"
        d={["M40.4 47 H59.6 V60 H69.6 L70.4 74.5 Q50 79 29.6 74.5 L30.4 60 H40.4 Z"]}
        over={<path d="M30 63 Q50 66 70 63 M50 64.6 V78" fill="none" stroke="#000" opacity="0.25" {...lw(1.2)} />}
        line={2.4}
      />
      <Region p={p} name="straps" d={[STRAP, mirror(STRAP)]} line={1.8} />
      {/* The bib pocket and the carrot in it. */}
      <path d="M49.2 52.6 L47.4 47.6 L50 49.4 L52.6 47.6 L50.8 52.6 Z" fill="#3f9b4b" stroke="#1d1d1f" stroke-linejoin="round" {...lw(0.8)} />
      <path d="M47.6 51.6 H52.4 L50.6 56.6 H49.4 Z" fill="#f08a24" stroke="#1d1d1f" stroke-linejoin="round" {...lw(0.9)} />
      <path d="M45.4 53.4 H54.6 V57.4 Q50 59.8 45.4 57.4 Z" fill="none" stroke="#1d1d1f" stroke-linejoin="round" {...lw(1.2)} />
      <path d="M45.4 53.4 H54.6 V57.4 Q50 59.8 45.4 57.4 Z" fill="#000" opacity="0.14" />
      <circle cx="42.6" cy="48.6" r="1.5" {...brass} />
      <circle cx="57.4" cy="48.6" r="1.5" {...brass} />
    </g>
  );
}

// ---------------- Spring Crate #1 (Dec 17): the Easter and spring items ----------------

/** Bunny ears on a headband (Spring; Common): the ears and the band in its color, the insides pink. */
const BUNNY_EAR = "M43.6 20.4 Q37.4 7 41 -3 Q43.2 -6.6 45.6 -3 Q49.6 7 47.6 20 Z";
const BUNNY_EAR_IN = "M44.7 15.6 Q41.4 6.6 42.7 0.6 Q43.3 -1 44.1 0.6 Q46.5 6.6 45.9 15.6 Z";
function BunnyEars({ p }: { p: Paint }) {
  return (
    <g>
      <Region p={p} name="ears" d={[BUNNY_EAR, mirror(BUNNY_EAR)]} line={2.2} />
      <path d={`${BUNNY_EAR_IN} ${mirror(BUNNY_EAR_IN)}`} fill="#f7b8cc" />
      <Region p={p} name="band" d={["M39.6 26 Q39.6 17.4 50 17.4 Q60.4 17.4 60.4 26 L57.4 26 Q57.4 20.2 50 20.2 Q42.6 20.2 42.6 26 Z"]} line={2} />
    </g>
  );
}

/** A bunny nose (Spring; Common): a button nose in its color, whiskers and two front teeth. */
function BunnyNose({ p, side }: { p: Paint; side: "w" | "b" }) {
  const whisker = side === "w" ? "#1d1d1f" : "#e5e7eb";
  return (
    <g>
      <path d="M46 30.6 L37.6 28.6 M46 31.8 L37.4 32.8 M54 30.6 L62.4 28.6 M54 31.8 L62.6 32.8" fill="none" stroke={whisker} stroke-linecap="round" {...lw(1)} />
      <path d="M47.7 32.4 H52.3 V36.4 Q52.3 37.2 51.5 37.2 H48.5 Q47.7 37.2 47.7 36.4 Z" fill="#fbfbf8" {...LINE} {...lw(1.2)} />
      <path d="M50 33 V37" stroke="#1d1d1f" {...lw(0.9)} />
      <Region p={p} name="nose" d={["M47.2 29.4 Q50 28.2 52.8 29.4 Q53 31.6 50 33.2 Q47 31.6 47.2 29.4 Z"]} line={1.5} />
    </g>
  );
}

/** A tulip at the pawn's side (Spring; Uncommon): the bloom in its color, on a green stem with two leaves. */
function Tulip({ p }: { p: Paint }) {
  const leaf = { fill: "#3fa34d", stroke: "#1d1d1f", "stroke-linejoin": "round" as const, ...lw(1.8) };
  return (
    <g transform="rotate(10 80 60)">
      <path d="M80 46 V93" fill="none" stroke="#1d1d1f" stroke-linecap="round" {...lw(5)} />
      <path d="M80 46 V93" fill="none" stroke="#3fa34d" stroke-linecap="round" {...lw(2.4)} />
      <path d="M80 82 Q69.5 76 67.5 60 Q77.5 65 80 78 Z" {...leaf} />
      <path d="M80 74 Q90.5 68 92.5 52 Q82.5 57 80 70 Z" {...leaf} />
      <Region
        p={p}
        name="bloom"
        d={["M70.5 38 Q70.5 25.5 74.6 22.5 Q77.4 27 80 23 Q82.6 27 85.4 22.5 Q89.5 25.5 89.5 38 Q89.5 49 80 49 Q70.5 49 70.5 38 Z"]}
        over={<path d="M76 46 Q73.6 38 76.4 28.6 M84 46 Q86.4 38 83.6 28.6" fill="none" stroke="#000" opacity="0.26" {...lw(1.2)} />}
        line={2.4}
      />
    </g>
  );
}

/** A five-petal blossom round a point, as one path: five round petals, each an arc between two points near its middle. */
const blossom = (cx: number, cy: number, r: number) => {
  const at = (i: number) => `${+(cx + r * 0.62 * Math.sin((i * 2 * Math.PI) / 5)).toFixed(2)} ${+(cy - r * 0.62 * Math.cos((i * 2 * Math.PI) / 5)).toFixed(2)}`;
  const pr = +(r * 0.5).toFixed(2);
  let d = `M${at(0)}`;
  for (let i = 1; i <= 5; i++) d += ` A${pr} ${pr} 0 1 1 ${at(i)}`;
  return `${d} Z`;
};
const CROWN_FLOWERS: readonly [number, number][] = [
  [39.6, 24.2],
  [44.6, 21.4],
  [50, 20.4],
  [55.4, 21.4],
  [60.4, 24.2],
];
/** A flower crown (Spring; Rare): five blossoms in its color on a green vine round the brow, yellow at their middles. */
function FlowerCrown({ p }: { p: Paint }) {
  return (
    <g>
      <path d="M39.4 24.6 Q50 19.4 60.6 24.6" fill="none" stroke="#1d1d1f" stroke-linecap="round" {...lw(3.4)} />
      <path d="M39.4 24.6 Q50 19.4 60.6 24.6" fill="none" stroke="#3fa34d" stroke-linecap="round" {...lw(1.6)} />
      <Region p={p} name="petals" d={CROWN_FLOWERS.map(([x, y]) => blossom(x, y, 3.5))} line={1.3} />
      {CROWN_FLOWERS.map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="1.2" fill="#f59e0b" stroke="#1d1d1f" {...lw(0.6)} />
      ))}
    </g>
  );
}

/** An eggshell helmet (Spring; Epic): the top half of a painted eggshell, cracked along the brow, its zigzag stripe in the second color. */
function Eggshell({ p, p2 }: { p: Paint; p2: Paint }) {
  return (
    <g>
      <Region p={p} name="shell" d={["M39 27 L39 22 Q39.6 8.4 50 8.4 Q60.4 8.4 61 22 L61 27 L57.3 23.2 L53.7 27 L50 23.2 L46.3 27 L42.7 23.2 Z"]} line={2.4} />
      <Region p={p2} name="stripe" d={["M41.4 16.8 L44.4 13.8 L47.2 16.8 L50 13.8 L52.8 16.8 L55.6 13.8 L58.6 16.8 L58.6 20 L55.6 17 L52.8 20 L50 17 L47.2 20 L44.4 17 L41.4 20 Z"]} line={1.2} />
      <path d="M45.4 10.6 Q47.4 9.6 49.4 9.6" fill="none" stroke="#fff" opacity="0.7" stroke-linecap="round" {...lw(1.2)} />
    </g>
  );
}

/** One panel of the umbrella's canopy: from its top down two ribs to a scalloped hem. */
const UMBRELLA_RIBS: readonly [number, number, number][] = [
  [60, 60, 15],
  [69, 69.6, 20],
  [78, 78, 26],
  [87, 86.4, 20],
  [96, 96, 15],
];
const umbrellaPanel = (i: number) => {
  const [xa, ca, ya] = UMBRELLA_RIBS[i]!;
  const [xb, cb, yb] = UMBRELLA_RIBS[i + 1]!;
  return `M78 15 Q${ca} ${ya} ${xa} 38 Q${(xa + xb) / 2} 33 ${xb} 38 Q${cb} ${yb} 78 15 Z`;
};
/** An umbrella at the pawn's side (Spring; Epic): open, its panels in two colors by turns, on a wooden crook. */
function Umbrella({ p, p2 }: { p: Paint; p2: Paint }) {
  const shaft = "M78 11.4 V86.4 Q78 91 73.8 91 Q70.4 91 70.4 87.4";
  return (
    <g transform="rotate(4 80 60)">
      <path d={shaft} fill="none" stroke="#1d1d1f" stroke-linecap="round" {...lw(4.4)} />
      <path d={shaft} fill="none" stroke="#9a6a3a" stroke-linecap="round" {...lw(2)} />
      <Region p={p} name="panels" d={[umbrellaPanel(0), umbrellaPanel(2)]} line={2} />
      <Region p={p2} name="others" d={[umbrellaPanel(1), umbrellaPanel(3)]} line={2} />
    </g>
  );
}

/**
 * An Easter basket at the pawn's side (Spring; Legendary; Eric, Dec 17): full of eggs in fixed Easter colors, the basket's body in
 * its color and its handle in the second.
 */
function EasterBasket({ p, p2 }: { p: Paint; p2: Paint }) {
  const egg = (cx: number, cy: number, turn: number, fill: string, r = 4.2) => (
    <ellipse cx={cx} cy={cy} rx={r} ry={r * 1.32} transform={`rotate(${turn} ${cx} ${cy})`} fill={fill} stroke="#1d1d1f" {...lw(1.4)} />
  );
  return (
    <g transform="rotate(-6 78 74)">
      <Region p={p2} name="handle" d={["M63.6 68 Q63.6 46.6 78 46.6 Q92.4 46.6 92.4 68 L88.8 68 Q88.8 50.2 78 50.2 Q67.2 50.2 67.2 68 Z"]} line={1.8} />
      {egg(74.2, 61.6, -6, "#f29ac0", 3.8)}
      {egg(82, 61.6, 8, "#b18be0", 3.8)}
      {egg(70, 64.4, -16, "#f6d04d")}
      {egg(86, 64.4, 16, "#5aa7e8")}
      {egg(78, 63.6, 0, "#6cc56a", 4.5)}
      <Region
        p={p}
        name="body"
        d={["M63.4 68 H92.6 L90 85.6 Q89.6 88 87.2 88 H68.8 Q66.4 88 66 85.6 Z", "M61.4 66.6 Q61.4 65 63 65 H93 Q94.6 65 94.6 66.6 V68.6 Q94.6 70.2 93 70.2 H63 Q61.4 70.2 61.4 68.6 Z"]}
        over={
          <g fill="none" stroke="#000" opacity="0.24" {...lw(1.1)}>
            <path d="M64 76 H92 M65 82 H91" />
            <path d="M70 70.4 V76 M78 70.4 V76 M86 70.4 V76 M74 76 V82 M82 76 V82 M70 82 V88 M78 82 V88 M86 82 V88" />
          </g>
        }
        line={2.2}
      />
    </g>
  );
}

/**
 * A carrot sword at the pawn's side (Spring; Legendary; Eric, Dec 17): the carrot is the blade, in the item's own color (orange,
 * or now and then yellow or purple: core's CARROT_COLORS); its leafy top is the guard, on a wooden grip.
 */
function CarrotSword({ p }: { p: Paint }) {
  const leaf = { fill: "#3fa34d", stroke: "#1d1d1f", "stroke-linejoin": "round" as const, ...lw(1.8) };
  return (
    <g transform="rotate(12 80 60)">
      <rect x="77.5" y="70" width="5" height="17" rx="1.6" fill="#8a5a2b" {...LINE} {...lw(1.8)} />
      <path d="M77.8 75 H82.2 M77.8 79 H82.2 M77.8 83 H82.2" stroke="#1d1d1f" opacity="0.5" {...lw(0.9)} />
      <circle cx="80" cy="89" r="3" fill="#3fa34d" {...LINE} {...lw(1.8)} />
      <Region
        p={p}
        name="carrot"
        d={["M80 9 Q86.2 38 87 62 Q87 68 80 68 Q73 68 73 62 Q73.8 38 80 9 Z"]}
        over={<path d="M74.6 58 H79.6 M82 50 H86.4 M75.6 42 H79.4 M81.4 33 H84.6 M77.4 25 H80" fill="none" stroke="#000" opacity="0.3" stroke-linecap="round" {...lw(1.1)} />}
        line={2.4}
      />
      <path d="M80 70.6 Q72 62.6 66 66.4 Q69.6 73.8 80 72.6 Z" {...leaf} />
      <path d="M80 70.6 Q88 62.6 94 66.4 Q90.4 73.8 80 72.6 Z" {...leaf} />
    </g>
  );
}

/** The bunny hood's fuzzy outline: an egg round the head (wider low), its edge a ring of small tufts. Wound clockwise. */
const HOOD_FUZZ = (() => {
  const N = 26;
  const at = (i: number, grow: number) => {
    const a = (2 * Math.PI * i) / N;
    const up = Math.cos(a) > 0;
    const rx = 14 - (up ? 3.4 * Math.cos(a) : 0);
    const ry = up ? 18 : 13.4;
    return `${+(50 + (rx + grow) * Math.sin(a)).toFixed(2)} ${+(29.4 - (ry + grow) * Math.cos(a)).toFixed(2)}`;
  };
  let d = `M${at(0, 0)}`;
  for (let i = 0; i < N; i++) d += ` Q${at(i + 0.5, 1.5)} ${at(i + 1, 0)}`;
  return `${d} Z`;
})();
/** (The face hole is wound the other way from the hood, so it's a hole.) */
const HOOD_FACE = "M43.2 29.6 a6.8 6.8 0 1 0 13.6 0 a6.8 6.8 0 1 0 -13.6 0 Z";
/** (Upright, like a bunny's, since Dec 17: hanging down the sides the hood read as a lamb at avatar size. Their tips stay under the 9-point rise.) */
const HOOD_EAR = "M38.6 18 Q32.4 5.4 35.4 -4.2 Q38.2 -8.6 41.6 -4.8 Q47.8 4.8 48 15 Z";
const HOOD_EAR_IN = "M40.8 12.6 Q36.6 4.6 37.8 -1.8 Q38.7 -4 40 -2.2 Q44.4 4.8 44.7 11.6 Z";
const HOOD_FUR = "#fbfbf8";
const HOOD_FUR_SHINY = "#e4e8f0";
/**
 * The Easter Bunny hood (Spring; Mythic; Eric, Dec 17): a fuzzy white hood the shape of an Easter egg, the face popping out of its
 * middle as the Ninja Hood's eyes do, with two big ears standing up from its top. Always white; the insides of the ears take its color.
 * A shiny one shines across its fur too: the fur as a Region, a shade off its white (HOOD_FUR_SHINY) so the white band of light shows as it
 * crosses. Below shiny the fur is plain paths, so it never blotches or darkens.
 */
function EasterBunnyHood({ p, side, skin }: { p: Paint; side: "w" | "b"; skin?: string }) {
  const eye = side === "w" ? "#1d1d1f" : "#f8fafc";
  const fur = (name: string, d: string) =>
    p.look.finish === "shine" ? <Region p={p} name={name} d={[d]} fill={HOOD_FUR_SHINY} line={2.2} /> : <path d={d} fill={HOOD_FUR} {...LINE} {...lw(2.2)} />;
  return (
    <g>
      <g transform={hoodEars(skin)}>
        {fur("ear-fur", `${HOOD_EAR} ${mirror(HOOD_EAR)}`)}
        <Region p={p} name="ears" d={[HOOD_EAR_IN, mirror(HOOD_EAR_IN)]} line={1.1} />
      </g>
      {fur("hood-fur", `${HOOD_FUZZ} ${HOOD_FACE}`)}
      <path d="M46.8 16.8 Q48.4 14.4 50 16.6 Q51.6 14.4 53.2 16.8 M40.6 36.6 Q42 38.6 44 38.6 M56 38.6 Q58 38.6 59.4 36.6 M47.6 39.6 Q50 41 52.4 39.6" fill="none" stroke="#b9bcc4" stroke-linecap="round" {...lw(1.1)} />
      <circle cx="46.6" cy="29" r="1.25" fill={eye} />
      <circle cx="53.4" cy="29" r="1.25" fill={eye} />
    </g>
  );
}

/**
 * Santa's Board (Dec 19, the Christmas Board until Eric named it; core CRATE_BOARDS): a small board of its red and green squares in its band of tiny lights, in the real
 * board's colors (its squares, its frame's bulbs). A board isn't worn, and its look never changes with its roll.
 */
function ChristmasBoard() {
  const b = crateBoardOf("christmas-board")!;
  const L = CHRISTMAS_LIGHTS;
  // (Four by four squares of 18 from 14 to 86, in a band of lights 6 wide round them.)
  const sq = 18;
  const o = 14;
  const along = [20, 33, 46, 59, 72, 85].map((v) => v - 2.5);
  const bulb = (x: number, y: number, turn: number, i: number) => {
    const c = L.bulbs[i % L.bulbs.length]!;
    return (
      <g key={`${x},${y}`} transform={`translate(${x} ${y}) rotate(${turn})`}>
        <circle cy={-0.6} r={3.2} fill={c} opacity={0.25} />
        <ellipse cy={-0.6} rx={1.9} ry={2.6} fill={c} stroke="#000" stroke-opacity={0.35} stroke-width={0.3} />
        <ellipse cx={-0.6} cy={-1.4} rx={0.5} ry={0.9} fill="#fff" opacity={0.7} />
        <rect x={-1.1} y={1.6} width={2.2} height={1.5} rx={0.4} fill={L.socket} />
      </g>
    );
  };
  return (
    <g>
      <rect x={8} y={8} width={84} height={84} rx={3} fill={L.band} />
      <rect x={11} y={11} width={78} height={78} rx={2} fill="none" stroke={L.wire} stroke-width={0.8} />
      {Array.from({ length: 16 }, (_, k) => (
        <rect key={k} x={o + (k % 4) * sq} y={o + Math.floor(k / 4) * sq} width={sq} height={sq} fill={((k % 4) + Math.floor(k / 4)) % 2 === 0 ? b.light : b.dark} />
      ))}
      {along.map((v, i) => bulb(v, 11, 0, i))}
      {along.map((v, i) => bulb(89, v, 90, i + 1))}
      {along.map((v, i) => bulb(v, 89, 180, i + 2))}
      {along.map((v, i) => bulb(11, v, -90, i + 3))}
    </g>
  );
}

const ITEM_ART: Record<string, (p: { p: Paint; p2: Paint; side: "w" | "b"; skin?: string }) => ComponentChildren> = {
  // A crate board (Dec 19): the board itself.
  "christmas-board": ChristmasBoard,
  // Spring Crate #1 (Dec 17): the Easter and spring items.
  "bunny-ears": BunnyEars,
  "bunny-nose": BunnyNose,
  tulip: Tulip,
  "flower-crown": FlowerCrown,
  eggshell: Eggshell,
  umbrella: Umbrella,
  "easter-basket": EasterBasket,
  "carrot-sword": CarrotSword,
  "easter-bunny-hood": EasterBunnyHood,
  "santa-hat": SantaHat,
  antlers: Antlers,
  "santa-beard": SantaBeard,
  snowman: Snowman,
  "gift-tube": GiftTube,
  "fire-ice-crown": FireIceCrown,
  present: Present,
  "candy-cane": CandyCane,
  gingerbread: Gingerbread,
  chimney: Chimney,
  beanie: Beanie,
  "ski-goggles": SkiGoggles,
  "tree-tee": TreeTee,
  scarf: Scarf,
  "party-hat": PartyHat,
  "wizard-hat": WizardHat,
  "top-hat": TopHat,
  "viking-helm": VikingHelm,
  "little-crown": LittleCrown,
  eyepatch: Eyepatch,
  "dark-shades": DarkShades,
  "smiley-face": SmileyFace,
  "suit-and-tie": SuitAndTie,
  "tommy-gun": TommyGun,
  "fake-mustache": FakeMustache,
  fedora: Fedora,
  briefcase: Briefcase,
  "wire-earpiece": WireEarpiece,
  bandana: Bandana,
  hook: Hook,
  cutlass: Cutlass,
  spyglass: Spyglass,
  "captains-coat": CaptainsCoat,
  "pirate-hat": PirateHat,
  parrot: Parrot,
  "ninja-headband": NinjaHeadband,
  shuriken: Shuriken,
  "ninja-mask": NinjaMask,
  nunchucks: Nunchucks,
  katana: Katana,
  "ninja-hood": NinjaHood,
  "ninja-gi": NinjaGi,
  "magician-staff": MagicStaff,
  "rabbit-top-hat": MagicHat,
  "puddles-hose": WateringHose,
  "bow-tie": BowTie,
  "card-fan": CardFan,
  "sun-hat": SunHat,
  "magician-cape": MagicianCape,
  "garden-overalls": GardenOveralls,
};

/** The shine's box where an item is drawn in its own coordinates (the tube is drawn tilted, in a group). */
const SHINE_BOX: Record<string, [number, number, number, number]> = {
  tulip: [68, 20, 24, 32],
  umbrella: [58, 12, 40, 28],
  "easter-basket": [60, 45, 36, 44],
  "carrot-sword": [71, 8, 18, 62],
  "gift-tube": [78, 16, 8, 84],
  "candy-cane": [56, 14, 32, 84],
  "tommy-gun": [-2, -7, 85, 23],
  briefcase: [62, 57, 32, 32],
  hook: [58, 42, 28, 44],
  cutlass: [64, 12, 30, 82],
  spyglass: [-1, -7, 62, 14],
  // (The parrot is drawn on the right and mirrored onto the left shoulder.)
  parrot: [58, 9, 23, 49],
  shuriken: [59, 44, 36, 36],
  katana: [-2, -6, 89, 12],
  "magician-staff": [74, 9, 18, 88],
};

/** Where each item sits on the pawn's square, to frame it alone (a card, the strip): x, y, w, h. */
export const FRAMES: Record<string, [number, number, number, number]> = {
  "christmas-board": [8, 8, 84, 84],
  "bunny-ears": [36, -8, 28, 35],
  "bunny-nose": [36, 26, 28, 13],
  tulip: [62, 18, 36, 80],
  "flower-crown": [35, 15, 30, 13],
  eggshell: [36, 5, 28, 24],
  umbrella: [58, 8, 40, 88],
  "easter-basket": [58, 42, 40, 48],
  "carrot-sword": [62, 6, 36, 88],
  "easter-bunny-hood": [31, -9, 38, 55],
  "santa-hat": [30, 0, 46, 30],
  antlers: [26, -4, 48, 22],
  "santa-beard": [36, 18, 28, 28],
  snowman: [16, 6, 68, 88],
  "gift-tube": [65, 10, 34, 91],
  "fire-ice-crown": [30, -6, 40, 34],
  present: [31, 1, 38, 41],
  "candy-cane": [60, 12, 38, 88],
  gingerbread: [14, 8, 72, 86],
  chimney: [16, 14, 68, 84],
  beanie: [38, 10, 24, 18],
  "ski-goggles": [33, 22, 34, 14],
  "tree-tee": [20, 15, 60, 76],
  scarf: [35, 30, 30, 30],
  "party-hat": [37, 1, 26, 26],
  "wizard-hat": [30, 2, 40, 28],
  "top-hat": [32, 3, 36, 26],
  "viking-helm": [22, 3, 56, 25],
  "little-crown": [33, 2, 34, 25],
  eyepatch: [39, 21, 23, 15],
  "dark-shades": [36, 24, 28, 11],
  "smiley-face": [34, 13, 32, 32],
  "suit-and-tie": [20, 15, 60, 76],
  "tommy-gun": [60, 8, 40, 88],
  "fake-mustache": [37, 27, 26, 11],
  fedora: [29, 8, 42, 20],
  briefcase: [61, 55, 34, 36],
  "wire-earpiece": [52, 28, 20, 22],
  bandana: [38, 15, 31, 16],
  hook: [56, 40, 32, 46],
  cutlass: [62, 12, 34, 84],
  spyglass: [62, 30, 36, 62],
  "captains-coat": [20, 15, 60, 76],
  "pirate-hat": [23.5, 5.5, 53, 23.5],
  parrot: [21.5, 8.5, 23, 49],
  "ninja-headband": [39, 15, 35, 19],
  shuriken: [58, 43, 38, 38],
  "ninja-mask": [39, 28, 22, 13],
  nunchucks: [62, 40, 34, 40],
  katana: [60, 10, 36, 84],
  "ninja-hood": [32, 15, 36, 34],
  "ninja-gi": [20, 15, 60, 76],
  "magician-staff": [62, 6, 36, 92],
  "rabbit-top-hat": [29, -6, 42, 35],
  "puddles-hose": [61, 16, 38, 78],
  "bow-tie": [37, 27, 26, 18],
  "card-fan": [60, 46, 36, 36],
  "sun-hat": [24, 5, 52, 26],
  "magician-cape": [18, 14, 64, 76],
  "garden-overalls": [20, 15, 60, 76],
};

/**
 * Fitting items to the piece. A piece (the pawn, or a skin) has anchor points on its 100 × 100 square: where a
 * hat's brim sits (a few points below the top of its head, like a real hat), where a beard starts (just below the
 * middle of its head) and its eye line. Each item names the line in its own drawing that meets its anchor (a hat's
 * brim, a beard's top edge, goggles' lens line, a scarf's middle at the neck), and the avatar lines them up. A head or face item meets its slot's
 * anchor, unless `ATTACH_TO` names another (goggles are a face item worn at the eyes). A new item needs only that
 * number; a new skin, its anchors. (The pawn's head: top at y 20, center 29, radius 9.)
 */
type Anchors = { head: number; face: number; eyes: number; neck: number; mouth: number };
/**
 * (The pawn's neck: where its head meets its collar, y 34.2. Its mouth line, where a mustache goes: y 33, a little
 * below the middle of its head; a snowman's is under its carrot nose, a gingerbread man's at his smile.)
 */
const PAWN_ANCHORS: Anchors = { head: 25, face: 40, eyes: 29, neck: 34, mouth: 33 };
const SKIN_ANCHORS: Record<string, Anchors> = {
  snowman: { head: 14, face: 22, eyes: 18, neck: 30, mouth: 27 },
  gingerbread: { head: 15, face: 26, eyes: 21, neck: 34, mouth: 28 },
  // The chimney, the T-shirt and the suit show the pawn itself, so their anchors are the pawn's.
  chimney: PAWN_ANCHORS,
  "tree-tee": PAWN_ANCHORS,
  "suit-and-tie": PAWN_ANCHORS,
  "captains-coat": PAWN_ANCHORS,
  "ninja-gi": PAWN_ANCHORS,
  "magician-cape": PAWN_ANCHORS,
  "garden-overalls": PAWN_ANCHORS,
};
/** The line in each item's drawing that meets its anchor (head and face items). */
const ATTACH: Record<string, number> = {
  "bunny-ears": 25,
  "bunny-nose": 33,
  "flower-crown": 25,
  eggshell: 25,
  "easter-bunny-hood": 29,
  "santa-hat": 22,
  antlers: 16,
  "fire-ice-crown": 24,
  "santa-beard": 23,
  present: 25,
  beanie: 25,
  "ski-goggles": 29,
  scarf: 34,
  "party-hat": 25,
  "wizard-hat": 25,
  "top-hat": 25,
  "viking-helm": 25,
  "little-crown": 25,
  eyepatch: 29,
  "dark-shades": 29,
  "smiley-face": 29,
  "fake-mustache": 33,
  fedora: 25,
  "wire-earpiece": 29,
  bandana: 25,
  "pirate-hat": 25,
  "ninja-headband": 25,
  "ninja-mask": 29,
  "ninja-hood": 29,
  "rabbit-top-hat": 25,
  "bow-tie": 33,
  "sun-hat": 25,
};
/** Items that meet another anchor than their slot's. */
const ATTACH_TO: Record<string, keyof Anchors> = {
  "bunny-nose": "mouth",
  // (The bunny hood's face hole meets the piece's own eyes, as the Ninja Hood's slit does.)
  "easter-bunny-hood": "eyes",
  "ski-goggles": "eyes",
  scarf: "neck",
  "bow-tie": "neck",
  eyepatch: "eyes",
  "dark-shades": "eyes",
  "smiley-face": "eyes",
  "fake-mustache": "mouth",
  // (The earpiece is a head item, but it sits at the ear: it follows the eye line, which tracks each head's middle.)
  "wire-earpiece": "eyes",
  "ninja-mask": "eyes",
  // (The hood's eye slit meets the piece's own eyes: a snowman's coal, a gingerbread man's icing.)
  "ninja-hood": "eyes",
};
/** A piece's anchors (a skin's, or the pawn's). */
const anchorsFor = (skin?: string) => (skin && SKIN_ANCHORS[skin]) || PAWN_ANCHORS;
/** The highest an item may rise on the pawn's square (`avatar-cap` cuts it there). */
export const CAP = -9;
/** The top of each tall head item's drawing, its outline included: on a head higher than the pawn's (the snowman's, the gingerbread man's) it would pass the cap. */
export const TALL: Record<string, number> = { "bunny-ears": -6.2, "rabbit-top-hat": -6.2, "party-hat": 0.8, "fire-ice-crown": -3.3 };
/**
 * Where a head or face item goes on a piece: its attach line moved onto its anchor, and a tall one drawn smaller about that line where it
 * would pass the cap, so all of it shows (Dec 24: the ears were cut off flat). On the pawn, and the skins that show it, always its own size.
 */
export function fitOn(skin: string | undefined, slot: ItemSlot, def: string): string {
  const line = ATTACH[def];
  if ((slot !== "head" && slot !== "face") || line === undefined) return "translate(0 0)";
  const to = anchorsFor(skin)[ATTACH_TO[def] ?? slot];
  const top = TALL[def];
  const k = top === undefined ? 1 : Math.min(1, (to - CAP) / (line - top));
  return k === 1 ? `translate(0 ${to - line})` : `translate(${(50 * (1 - k)).toFixed(2)} ${(to - line * k).toFixed(2)}) scale(${k.toFixed(3)})`;
}
/** The top of the bunny hood's ears, and where they go into the hood. */
export const HOOD_EARS = { top: -7.8, foot: 14 };
/** How high the bunny hood's drawing may go on a piece: the cap, in the drawing's own heights. */
const hoodCap = (skin?: string) => CAP - (anchorsFor(skin).eyes - ATTACH["easter-bunny-hood"]!);
/**
 * The bunny hood's ears on a piece: the hood keeps its size, so the face shows whole in it, and only its ears are smaller where they
 * would pass the cap (Dec 24).
 */
export function hoodEars(skin?: string): string | undefined {
  const k = Math.min(1, (HOOD_EARS.foot - hoodCap(skin)) / (HOOD_EARS.foot - HOOD_EARS.top));
  const w = Math.sqrt(k);
  return k === 1 ? undefined : `translate(${(50 * (1 - w)).toFixed(2)} ${(HOOD_EARS.foot * (1 - k)).toFixed(2)}) scale(${w.toFixed(3)} ${k.toFixed(3)})`;
}

/** An item's box as worn on a piece: the bunny hood's is lower with its smaller ears, so its sparkle stays on it. */
export function frameOn(skin: string | undefined, def: string): [number, number, number, number] {
  const f = FRAMES[def] ?? [0, 0, 100, 100];
  const cut = def === "easter-bunny-hood" ? Math.max(0, hoodCap(skin) - f[1]) : 0;
  return cut ? [f[0], f[1] + cut, f[2], f[3] - cut] : f;
}
/** The top of a head item worn on a piece, on the pawn's square. (One not listed as tall by its frame, which leaves a little room over it.) */
export function headTop(skin: string | undefined, def: string): number {
  if (def === "easter-bunny-hood") return Math.max(CAP, HOOD_EARS.top + anchorsFor(skin).eyes - ATTACH[def]!);
  const line = ATTACH[def] ?? 0;
  const to = ATTACH[def] === undefined ? 0 : anchorsFor(skin)[ATTACH_TO[def] ?? "head"];
  return Math.max(CAP, to - line + (TALL[def] ?? (FRAMES[def]?.[1] ?? 0) + 1));
}
/** Whether a look's hat reaches the top of its box, within 3 points of the cap: home's pawn makes room for it under your tag. (A riding pawn's whole picture, its hat too, sits lower in the box.) */
export function hatAtCap(equipped?: ItemLook): boolean {
  const look = shownLook(equipped);
  return !!look?.head && !look.ride && headTop(look.skin?.def, look.head.def) <= CAP + 3;
}

/** One item, drawn into an existing svg on the pawn's square. `skin`: the one it's worn on. */
export function ItemLayer({ def, finish: asked, side = "w", skin }: { def: string; finish: Finish; side?: "w" | "b"; skin?: string }) {
  // (An item with colors of its own, the Carrot sword: never drawn in another, e.g. a list's sample color. Its first is its usual one.)
  const own = ownColors(def);
  const finish = own && !own.some((c) => c.id === asked.color) ? { ...asked, color: own[0]!.id } : asked;
  const p = usePaint(finish, def);
  // The second color (two-color items): the same blemish, its own blotches.
  const p2 = usePaint({ color: secondColor({ def, ...finish }) ?? finish.color, blemish: finish.blemish, seed: finish.seed + 101, blemishes: finish.blemishes }, def);
  const Art = ITEM_ART[def];
  if (!Art) return null;
  return (
    <g>
      <defs>
        {p.defs}
        {p2.defs}
      </defs>
      <Art p={p} p2={p2} side={side} skin={skin} />
      <Sparkle p={p} frame={frameOn(skin, def)} />
    </g>
  );
}

/**
 * One item on its own, framed square (cards, the strip, the reveal). A sparkle when shiny. A ride: with a pawn on it (its tile's
 * box measured ahead, so the pawn sits in place while the ride's drawing loads, and the ride appears under it: `data-drawn` once it has).
 * `live` (Nov 25): its animation plays (the crate's reveal, a profile's cosmetics); in the grids and lists it rests still.
 */
export function ItemArt({
  def,
  finish,
  side = "w",
  class: cls,
  live = false,
  kept = false,
  later = false,
  bare = false,
}: {
  def: string;
  finish: Finish;
  side?: "w" | "b";
  class?: string;
  live?: boolean;
  /** A ride on its own, no pawn on it (Dec 5 mockup: a boss crate's rider tile). */
  bare?: boolean;
  /** Its drawing kept for the session (item-art-cache.ts): set from the kept markup when there is one, kept once drawn otherwise. */
  kept?: boolean;
  /** Drawn before the first paint only if it's in view then, otherwise a slice a frame after it, in order (the locker's cells). Its box is there from the start. */
  later?: boolean;
}) {
  const ride = rideCells(def);
  const d = useRide(ride && def);
  const [ready, setReady] = useState(!later);
  const box = useRef<HTMLSpanElement>(null);
  // (In view as it shows: drawn before the first paint. Otherwise a slice a frame after it, in order. Where its frame is, not where it is:
  // inside a frame with content-visibility, as the locker's, asking where it is lays the frame out to answer, 79 times a slowed phone's
  // 3 ms on opening an admin's locker.)
  useLayoutEffect(() => {
    if (ready) return;
    const r = (box.current!.parentElement ?? box.current!).getBoundingClientRect();
    if (r.top < innerHeight && r.bottom > 0) setReady(true);
    else return drawLater(() => setReady(true));
  }, []);
  const key = kept && (ride || ITEM_ART[def]) ? artKey(def, finish, side) : "";
  const markup = useMemo(() => (key && ready ? keptArt(key) : undefined), [key, ready]);
  const svg = useRef<SVGSVGElement>(null);
  // (Kept once drawn: a ride once its drawing has loaded, not while it's the pawn alone.)
  useLayoutEffect(() => {
    if (key && ready && !markup && (!ride || d) && svg.current && !artKept(key)) keepArt(key, svg.current.innerHTML);
  });
  // (A bare ride, Dec 5: framed on its side view's box as measured ahead (ride-cells.ts: the ride round every frame, no pawn), so its
  // shape fills the tile; nothing measured in the page.)
  const [x, y, w, h] = FRAMES[def] ?? (bare && ride ? ride.side.cell : ride?.frame) ?? [0, 0, 100, 100];
  const s = Math.max(w, h) * (bare && ride ? 1.08 : 1.12);
  const vb = `${x + w / 2 - s / 2} ${y + h / 2 - s / 2} ${s} ${s}`;
  return (
    <span
      ref={box}
      class={`item-art${isShiny(finish.blemish) && showsPurity(def) ? " shiny" : ""}${live ? " ia-live" : ""}${cls ? ` ${cls}` : ""}`}
      style={{ "--sw": String(Math.max(0.4, s / 100)) }}
      data-drawn={ride ? String(+(!!markup || (!!d && ready))) : undefined}
    >
      {markup ? (
        <svg key="kept" viewBox={vb} aria-hidden="true" dangerouslySetInnerHTML={{ __html: markup }} />
      ) : (
        <svg key="drawn" ref={svg} viewBox={vb} aria-hidden="true">
          {ready && <ArtInside def={def} finish={finish} side={side} d={d} bare={bare} />}
        </svg>
      )}
    </span>
  );
}

/** What's inside an item's framed svg: a ride with a pawn on it (its drawing `d` once loaded), or the item. */
function ArtInside({ def, finish, side, d, bare = false }: { def: string; finish: Finish; side: "w" | "b"; d: RiderDraft | undefined; bare?: boolean }) {
  const ride = rideCells(def);
  return ride ? (
    <RideLayers id={def} c={ride} d={d} finish={{ ...finish, def }} side={side} anim="idle" f={0}>
      {!bare && <PawnShape side={side} />}
    </RideLayers>
  ) : (
    <ItemLayer def={def} finish={finish} side={side} />
  );
}

/**
 * Draws these items' drawings ahead into the session's keep (item-art-cache.ts), as the locker's cells draw them (white's side), in the
 * page's idle time a few at a time while `go()` answers true (home's warm-up: Crates.tsx, warmLocker). A ride whose drawing hasn't
 * loaded is asked for and tried again at the end (once). Answers a stop.
 */
export function warmItemArt(items: readonly (Finish & { def: string })[], go: () => boolean): () => void {
  const todo = items.filter((it) => rideCells(it.def) || ITEM_ART[it.def]).map((it) => ({ it, tries: 0 }));
  return inIdle(() => {
    const next = todo.shift();
    if (!next) return false;
    const { it } = next;
    const key = artKey(it.def, it, "w");
    const d = rideDrawing(it.def);
    if (artKept(key)) return todo.length > 0;
    if (rideCells(it.def) && !d) {
      if (next.tries++ < 1) {
        void loadRide(it.def);
        todo.push(next);
      }
      return todo.length > 0;
    }
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    render(<ArtInside def={it.def} finish={it} side="w" d={d} />, svg);
    keepArt(key, svg.innerHTML);
    return todo.length > 0;
  }, go);
}

// ---------------- Rides (Oct 31) ----------------

/** The plain pawn on its 100 × 100 square (the board's pawn, as the chimney draws it), in SVG: what rides a ride. */
function PawnShape({ side, outlined = false }: { side: "w" | "b"; outlined?: boolean | "dark" | "town" }) {
  // (`outlined`: the default color's black pawn, its outline light, or only on the dark page; a match's black piece keeps its own.)
  return (
    <g transform="scale(2.2222)">
      <path class={outlined === "dark" && side === "b" ? "dark-edge" : undefined} d={PAWN_PATH} fill={side === "w" ? "#fff" : "#000"} stroke={outlined === true && side === "b" ? PAWN_OUTLINE_ON_BLACK : "#000"} stroke-width="1.5" stroke-linecap="round" />
    </g>
  );
}

/** Where the pawn sits on a frame, from its measured row ([ms, x, y, tilt, cut]: ride-cells.ts). */
const seatOf = (row: readonly number[]): [number, number, number, number] => [row[1]!, row[2]!, row[3]!, row[4]!];
/** A ride's saddle on its first idle frame: the point it's drawn at its scale about (rides/scale.ts). */
const rideAnchor = (c: RideCells): [number, number] => seatAnchor(seatOf(c.side.idle[0]!));
/** Where the pawn sits on each frame of a ride (its side) drawn at `k` (x, y, tilt, cut), worked out once a ride and size. */
const rideSeats = new Map<string, { idle: [number, number, number, number][]; move: [number, number, number, number][] }>();
function seatsAt(id: string, c: RideCells, k: number) {
  const key = `${id}|${k}`;
  let v = rideSeats.get(key);
  if (!v) {
    const a = rideAnchor(c);
    const at = (anim: "idle" | "move") => c.side[anim].map((r) => scaledSeat(seatOf(r), a, k));
    rideSeats.set(key, (v = { idle: at("idle"), move: at("move") }));
  }
  return v;
}

/**
 * A ride with its rider, on the pawn's square (rides/kit.ts): the ride's back, then the rider (`children`: the pawn and what
 * it wears, on its own square) raised onto the seat, tilted round its base and hidden below the seat (the pose's `cut`),
 * then the ride's front. What it holds (`held`, Dec 29) sits on the same seat but is never cut: only the ride's front, drawn over
 * it, hides any of it. The ride's own move across a square (`dx`, `dy`) isn't drawn here: the town moves it. `k` (Nov 1):
 * the ride's size, drawn about its saddle, the pawn at its own size on the scaled saddle (rides/scale.ts); the tiles keep 1.
 * Where the pawn sits comes from the ride's measured numbers (`c`, ride-cells.ts), so until its drawing `d` has loaded (its own
 * chunk: rides/load.ts) the pawn sits there whole, and the ride appears under it (Nov 1, rides lazy: nothing moves).
 */
export function RideLayers({ id, c, d, finish, side, anim, f, k = 1, held, children }: { id: string; c: RideCells; d: RiderDraft | undefined; finish: Finish & { def: string }; side: "w" | "b"; anim: "idle" | "move"; f: number; k?: number; held?: ComponentChildren; children: ComponentChildren }) {
  const p = paintIn(finish, c.frame as [number, number, number, number]);
  const p2 = paintIn({ color: secondColor(finish) ?? finish.color, blemish: finish.blemish, seed: finish.seed + 101, blemishes: finish.blemishes }, c.frame as [number, number, number, number]);
  const [pawnX, pawnY, tilt, cut] = seatsAt(id, c, k)[anim][f]!;
  const a = rideAnchor(c);
  const sized = k === 1 ? undefined : `translate(${a[0]} ${a[1]}) scale(${k}) translate(${-a[0]} ${-a[1]})`;
  const seat = `${p.id}-seat`;
  // (A ride that hides its rider by a shape of its own, behind its seat's lip, in place of the straight cut: the pose's `hide`.)
  const hide = d?.pose(anim, f).hide;
  const seated = `translate(${pawnX} ${pawnY}) rotate(${tilt} 50 88)`;
  return (
    <g>
      <defs>
        {p.defs}
        {p2.defs}
        <clipPath id={seat}>
          {hide ? <path transform={sized} clip-rule="evenodd" d={`${HIDE_ALL} ${hide}`} /> : <rect x="-60" y="-60" width="220" height={60 + cut} />}
        </clipPath>
      </defs>
      {d ? <g transform={sized}>{d.Back({ p, p2, side, f, anim })}</g> : null}
      {hide ? (
        <g clip-path={`url(#${seat})`}>
          <g class="ride-pawn" transform={seated}>
            {children}
          </g>
        </g>
      ) : (
        <g class="ride-pawn" transform={seated}>
          <g clip-path={d ? `url(#${seat})` : undefined}>{children}</g>
        </g>
      )}
      {held ? (
        <g class="ride-held" transform={seated}>
          {held}
        </g>
      ) : null}
      {d ? <g transform={sized}>{d.Front({ p, p2, side, f, anim })}</g> : null}
      {d ? (
        <g transform={sized}>
          <Sparkle p={p} frame={c.frame as [number, number, number, number]} ride />
        </g>
      ) : null}
    </g>
  );
}

/**
 * The square a riding avatar shows (x, y, side, in the pawn's square's units): the ride's frame and its rider raised onto
 * it, its items' cap included, standing on the square's foot. The rider is smaller than a pawn alone in the same box, so a
 * box never grows when its pawn mounts (Eric's "nothing shifts"). With the ride at `k` (Nov 1) the box is the same; the pawn
 * keeps its size in it (the square is never smaller than at 1, bigger only if a bigger ride needs it) and the ride stands on its foot.
 */
const rideViews = new Map<string, { s: number; v: string }>();
function rideSquare(id: string, c: RideCells, k: number): { s: number; v: string } {
  const key = `${id}|${k}`;
  let v = rideViews.get(key);
  if (v) return v;
  const a = rideAnchor(c);
  const [fx, fy, fw, fh] = c.frame;
  const [rx, ry] = [scaledAt(fx, a[0], k), scaledAt(fy, a[1], k)];
  const lift = Math.min(...seatsAt(id, c, k).idle.map((s) => s[1]));
  const x0 = Math.min(rx, -12);
  const x1 = Math.max(rx + fw * k, 112);
  const y0 = Math.min(ry, -9 + lift);
  // (Its foot: the ride's, at its size.)
  const y1 = scaledAt(Math.max(fy + fh, 100), a[1], k);
  const s = Math.max(x1 - x0, y1 - y0, k === 1 ? 0 : rideSquare(id, c, 1).s);
  v = { s, v: `${((x0 + x1) / 2 - s / 2).toFixed(1)} ${(y1 - s).toFixed(1)} ${s.toFixed(1)} ${s.toFixed(1)}` };
  rideViews.set(key, v);
  return v;
}
export const rideView = (id: string, c: RideCells, k = 1): string => rideSquare(id, c, k).v;

/** A ride's idle times (its side's, measured), one array a ride, so a riding avatar's timer keeps going as it draws again. */
const idleTimes = new Map<string, number[]>();
const idleMs = (id: string, c: RideCells): number[] => {
  let ms = idleTimes.get(id);
  if (!ms) idleTimes.set(id, (ms = c.side.idle.map((r) => r[0]!)));
  return ms;
};

/**
 * A ride's idle, frame by frame on its own times (still under reduced motion): one timer per riding avatar on the screen. The frame
 * is kept with the ride's times it counts: an avatar that changes ride (another player's in the same place, a ride put on) starts at
 * the new ride's first frame. (Until Nov 15 it kept the old ride's frame for a render, past the new ride's last on one with fewer: the
 * Safari error "undefined is not an object (evaluating '[d,f,p,m]')", RideLayers' seat of a frame it doesn't have.)
 */
function useIdleFrame(ms: readonly number[]): number {
  const [at, setAt] = useState({ ms, f: 0 });
  useEffect(() => {
    if (ms.length < 2 || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let i = 0;
    let t: ReturnType<typeof setTimeout>;
    const next = () => {
      t = setTimeout(() => {
        i = (i + 1) % ms.length;
        setAt({ ms, f: i });
        next();
      }, ms[i]);
    };
    next();
    return () => clearTimeout(t);
  }, [ms]);
  return at.ms === ms ? at.f : 0;
}

/**
 * A pawn riding (Avatar with `ride`): the ride's idle, the pawn and its items on the seat, all in one picture fitted to the box.
 * Its box and the pawn's seat are measured ahead (ride-cells.ts): until the ride's drawing has loaded (rides/load.ts) the pawn
 * sits in place and the ride appears under it (`data-drawn` once it has).
 */
function RidingAvatar({ id, c, mount, side, rider, held, live }: { id: string; c: RideCells; mount: NonNullable<ItemLook["ride"]>; side: "w" | "b"; rider: ComponentChildren; held: ComponentChildren; live?: boolean }) {
  const d = useRide(id);
  const f = useIdleFrame(idleMs(id, c));
  // (Its size: RIDES.scale, or an admin's `?rideScale=`.)
  const k = rideScale(id);
  return (
    <span class={`avatar riding${live ? " ia-live" : ""}`} aria-hidden="true" data-ride={id} data-scale={k} data-drawn={String(+!!d)}>
      <svg class="avatar-ride" viewBox={rideView(id, c, k)}>
        <defs>
          <clipPath id="avatar-cap">
            <rect x="-12" y={CAP} width="124" height="112" />
          </clipPath>
        </defs>
        <RideLayers id={id} c={c} d={d} finish={mount} side={side} anim="idle" f={f} k={k} held={held}>
          {rider}
        </RideLayers>
      </svg>
    </span>
  );
}

/**
 * How far down its box a drawn figure starts (its hat, or its head), as a share of the box; `box` holds one Avatar. Read off the shapes
 * themselves, as a skin moves a hat up or down.
 */
export function figureTop(box: Element): number {
  const at = box.getBoundingClientRect();
  if (!at.height) return PAWN_TOP;
  let top = box.querySelector(".avatar > piece") ? PAWN_TOP : 1;
  for (const e of box.querySelectorAll(".avatar svg :is(path, circle, ellipse, rect, polygon, polyline, line, image, use)")) {
    if (e.closest("defs, clipPath, mask, pattern, symbol")) continue;
    const r = e.getBoundingClientRect();
    if (r.width || r.height) top = Math.min(top, (r.top - at.top) / at.height);
  }
  return Math.max(CAP / 100, top);
}
/** The bare pawn's head (captures.ts PIECE_INK: its foot less its height). */
const PAWN_TOP = 0.1875;

/**
 * A player as a pawn (or a snowman) wearing their items: skin, then face, head and a weapon at their side. Used in
 * the votes, the cut screen, the queue and profiles. `ride` (the locker and the profiles, Oct 31): on their ride, if they
 * have one on, in its idle; everywhere else a ride isn't drawn (a match's screens, the crowd, home's pawn). `live` (Nov 25): its
 * items' animations play (your own pawn, a profile's); everywhere else (the crowd, the grids) they rest still. `outlined`: a
 * black pawn's light edge, in both themes, or "dark" (Dec 22): a thin one on the dark page only, the light page's pawn unchanged; "town": all
 * black, as the town draws it (render.ts `paintPawn`).
 */
export function Avatar({ look: equipped, side = "w", ride = false, outlined = false, live = false }: { look?: ItemLook; side?: "w" | "b"; ride?: boolean; outlined?: boolean | "dark" | "town"; live?: boolean }) {
  // (An outfit, Nov 10: only it and any eyewear show; it's drawn round the pawn everywhere, with or without `ride`: core's shownLook.)
  const look = shownLook(equipped);
  const at = (slot: WornSlot) => look?.[slot];
  const skin = at("skin");
  // Worn items in drawing order (face, head, then a weapon; a face item tagged "above" goes over a hat: goggles, shades;
  // crates.ts's `faceLayer`), split by layer: behind the piece or in front of it.
  const order = (slot: ItemSlot, def: string) => (slot === "face" ? (aboveHat(def) ? 2 : 0) : slot === "head" ? 1 : 3);
  const worn = (["face", "head", "weapon"] as const)
    .flatMap((slot) => {
      const it = at(slot);
      return it ? [{ slot, it }] : [];
    })
    .sort((a, b) => order(a.slot, a.it.def) - order(b.slot, b.it.def));
  // (Items may rise a little above the square, never more: the clip caps their height.)
  // Behind the piece, worn on it, or held in front of it: a ride hides what sits in its seat, never what's held (Dec 29).
  const partOf = ({ slot, it }: (typeof worn)[number]) => (behindPiece(it.def) ? "back" : slot === "weapon" ? "held" : "worn");
  const items = (part: "back" | "worn" | "held") => {
    const these = worn.filter((w) => partOf(w) === part);
    return these.length ? (
      <g key={part} clip-path="url(#avatar-cap)" data-part={part}>
        {these.map(({ slot, it }) => (
          <g key={slot} transform={fitOn(skin?.def, slot, it.def)}>
            <ItemLayer def={it.def} finish={it} side={side} skin={skin?.def} />
          </g>
        ))}
      </g>
    ) : null;
  };
  const mount = at("outfit") ?? (ride ? at("ride") : undefined);
  const c = rideCells(mount?.def);
  if (mount && c)
    return (
      <RidingAvatar
        id={mount.def}
        c={c}
        mount={mount}
        side={side}
        live={live}
        rider={
          <>
            {items("back")}
            {skin ? <ItemLayer def={skin.def} finish={skin} side={side} /> : <PawnShape side={side} outlined={outlined} />}
            {items("worn")}
          </>
        }
        held={items("held")}
      />
    );
  // (A layer with nothing worn in it isn't drawn: it drew nothing, and a crowd of a hundred pawns built two, each with its clip. Dec 11.)
  const layer = (back: boolean) =>
    worn.some(({ it }) => behindPiece(it.def) === back) && (
      <svg class={`avatar-items ${back ? "back" : "front"}`} viewBox="0 0 100 100">
        <defs>
          <clipPath id="avatar-cap">
            <rect x="-12" y={CAP} width="124" height="112" />
          </clipPath>
        </defs>
        {back ? items("back") : [items("worn"), items("held")]}
      </svg>
    );
  return (
    <span class={`avatar hb-pieces${live ? " ia-live" : ""}`} aria-hidden="true">
      {layer(true)}
      {skin ? (
        <svg class="avatar-skin" viewBox="0 0 100 100">
          <ItemLayer def={skin.def} finish={skin} side={side} />
        </svg>
      ) : (outlined === true || outlined === "town") && side === "b" ? (
        // The default color's black pawn: the piece's own drawing in black, its outline light (PAWN_OUTLINE_ON_BLACK).
        <svg class="avatar-skin default-black" viewBox="0 0 100 100">
          <g transform="scale(2.2222)">
            <path d={PAWN_PATH} fill="#000000" stroke={outlined === true ? PAWN_OUTLINE_ON_BLACK : "#000000"} stroke-width="1.5" stroke-linecap="round" stroke-linejoin="miter" />
          </g>
        </svg>
      ) : (
        <piece class={`${side === "w" ? "white" : "black"} pawn`} />
      )}
      {!skin && outlined === "dark" && side === "b" && (
        // (Shown on the dark page only, in the piece's place: styles.css, `.dark-edged`.)
        <svg class="avatar-skin dark-edged" viewBox="0 0 100 100">
          <PawnShape side="b" outlined="dark" />
        </svg>
      )}
      {layer(false)}
    </span>
  );
}

/**
 * Transcendent's tile (Nov 24: "Fischer Random" renamed after the highest rank; Eric: "do away with the little king with the question
 * mark and we actually make a cooler looking crate in its place"): a supply crate (SupplyBoxArt's shape) gone prismatic, its sides an
 * iridescent sheen, a glowing star on its band, light breaking out over its lid and sparkles round it.
 */
export function TranscendentArt() {
  const star = (x: number, y: number, r: number) => `M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r} Z`;
  const corner = (x: number, y: number, sx: number, sy: number) => `M${x} ${y + 9 * sy} V${y} H${x + 9 * sx}`;
  return (
    <span class="item-art transcendent-art">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <radialGradient id="transcendent-glow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stop-color="#f5f3ff" stop-opacity="0.9" />
            <stop offset="0.55" stop-color="#c4b5fd" stop-opacity="0.45" />
            <stop offset="1" stop-color="#a78bfa" stop-opacity="0" />
          </radialGradient>
          <linearGradient id="transcendent-prism" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#a78bfa" />
            <stop offset="0.35" stop-color="#67e8f9" />
            <stop offset="0.68" stop-color="#f0abfc" />
            <stop offset="1" stop-color="#fde68a" />
          </linearGradient>
          <linearGradient id="transcendent-lid" x1="1" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#c4b5fd" />
            <stop offset="0.5" stop-color="#a5f3fc" />
            <stop offset="1" stop-color="#f5d0fe" />
          </linearGradient>
        </defs>
        <circle cx="50" cy="52" r="49" fill="url(#transcendent-glow)" />
        <g stroke="#fefce8" stroke-linecap="round" opacity="0.85" {...lw(2.4)}>
          <path d="M50 20 V6 M38 21 L31 9 M62 21 L69 9 M28 25 L17 17 M72 25 L83 17" />
        </g>
        <rect x="14" y="34" width="72" height="52" rx="3" fill="url(#transcendent-prism)" {...LINE} />
        <g fill="none" stroke="#ffffff" opacity="0.55" {...lw(1.6)}>
          <path d="M16 47 H84 M16 73 H84" />
          <path d="M22 84 L40 74 M62 46 L80 36" />
        </g>
        <rect x="14" y="48" width="72" height="24" fill="#4c1d95" stroke="#1d1d1f" {...lw(2.2)} />
        <path d={star(50, 60, 10)} fill="#fefce8" />
        <path d={star(50, 60, 4.5)} fill="#ffffff" />
        <rect x="10" y="24" width="80" height="12" rx="3" fill="url(#transcendent-lid)" {...LINE} />
        <path d="M14 30 H86" stroke="#ffffff" opacity="0.6" {...lw(1.4)} />
        <g fill="none" stroke="#f5f3ff" stroke-linecap="square" {...lw(4)}>
          <path d={corner(16.5, 38, 1, 1)} />
          <path d={corner(83.5, 38, -1, 1)} />
          <path d={corner(16.5, 83.5, 1, -1)} />
          <path d={corner(83.5, 83.5, -1, -1)} />
        </g>
        <g fill="#fefce8">
          <path d={star(9, 48, 5)} />
          <path d={star(92, 70, 4)} />
          <path d={star(88, 44, 2.5)} />
          <path d={star(12, 80, 2.5)} />
        </g>
      </svg>
    </span>
  );
}

/** A tier's present (the crate's strip): a gift box in the tier's color, the lid a shade darker, a white ribbon. */
export function PresentArt({ color }: { color: string }) {
  return (
    <span class="item-art present-art">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <rect x="19" y="44" width="62" height="42" rx="4" fill={color} {...LINE} />
        <rect x="14" y="31" width="72" height="15" rx="4" fill={darken(color, 0.18)} {...LINE} />
        <path d="M45 31 H55 V86 H45 Z" fill="#fbfbf8" stroke="#1d1d1f" {...lw(2)} />
        <path d="M50 31 C40 12 22 17 33 30 Z M50 31 C60 12 78 17 67 30 Z" fill="#fbfbf8" {...LINE} {...lw(2.4)} />
        <circle cx="50" cy="30" r="5" fill="#fbfbf8" {...LINE} {...lw(2.4)} />
      </svg>
    </span>
  );
}

/**
 * A tier's supply box (Beta's strip): a wooden crate with metal corners, a band in the tier's color and a stenciled
 * star. Same size and place as a present, so the strip, the odds and the unwrap use either.
 */
export function SupplyBoxArt({ color }: { color: string }) {
  const corner = (x: number, y: number, sx: number, sy: number) => `M${x} ${y + 9 * sy} V${y} H${x + 9 * sx}`;
  return (
    <span class="item-art present-art supply-art">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <rect x="14" y="34" width="72" height="52" rx="3" fill="#b07a45" {...LINE} />
        <g fill="none" stroke="#6b4423" {...lw(1.6)}>
          <path d="M16 47 H84 M16 73 H84" />
          <path d="M30 36 V47 M58 36 V47 M42 73 V84 M70 73 V84" opacity="0.7" />
        </g>
        <rect x="14" y="48" width="72" height="24" fill={color} stroke="#1d1d1f" {...lw(2.2)} />
        <path d="M50 51.5 l3.3 6.7 7.4 1.1 -5.35 5.2 1.26 7.36 -6.6-3.48 -6.6 3.48 1.26-7.36 -5.35-5.2 7.4-1.1 Z" fill="#fbfbf8" opacity="0.92" transform="translate(0 -1.2)" />
        <rect x="10" y="24" width="80" height="12" rx="3" fill="#8f5f33" {...LINE} />
        <path d="M14 30 H86" stroke="#6b4423" {...lw(1.4)} />
        <g fill="none" stroke="#4b5563" stroke-linecap="square" {...lw(4)}>
          <path d={corner(16.5, 38, 1, 1)} />
          <path d={corner(83.5, 38, -1, 1)} />
          <path d={corner(16.5, 83.5, 1, -1)} />
          <path d={corner(83.5, 83.5, -1, -1)} />
        </g>
        <g fill="#9ca3af">
          <circle cx="19" cy="40.5" r="1.3" />
          <circle cx="81" cy="40.5" r="1.3" />
          <circle cx="19" cy="81" r="1.3" />
          <circle cx="81" cy="81" r="1.3" />
        </g>
      </svg>
    </span>
  );
}

/** A Beta Crate: an olive-drab supply crate, stenciled BETA 001, with rope handles and steel corners. */
export function BetaCrateArt() {
  return (
    <span class="item-art crate-art beta-crate-art">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <path d="M6 52 Q2 52 2 58 Q2 64 6 64 M94 52 Q98 52 98 58 Q98 64 94 64" fill="none" stroke="#c9a66b" stroke-linecap="round" {...lw(3.2)} />
        <rect x="8" y="30" width="84" height="58" rx="4" fill="#556b3a" {...LINE} />
        <rect x="4" y="20" width="92" height="14" rx="4" fill="#64803f" {...LINE} />
        <g fill="none" stroke="#3b4a27" {...lw(1.6)}>
          <path d="M10 46 H90 M10 72 H90" />
        </g>
        <text x="50" y="65" text-anchor="middle" font-size="19" font-weight="900" letter-spacing="2" fill="#e8dcb4" font-family="ui-monospace, Menlo, Consolas, monospace" opacity="0.92">
          BETA
        </text>
        <text x="50" y="84" text-anchor="middle" font-size="11" font-weight="900" letter-spacing="3" fill="#e8dcb4" font-family="ui-monospace, Menlo, Consolas, monospace" opacity="0.8">
          001
        </text>
        <path d="M50 37 l1.9 3.8 4.2 .6 -3 3 .7 4.2 -3.8-2 -3.8 2 .7-4.2 -3-3 4.2-.6 Z" fill="#fbbf24" stroke="#1d1d1f" stroke-linejoin="round" {...lw(1)} />
        <g fill="#9ca3af" stroke="#1d1d1f" {...lw(1.6)}>
          <path d="M8 76 V88 H20 V84 H12 V76 Z" />
          <path d="M92 76 V88 H80 V84 H88 V76 Z" />
          <path d="M4 30 V20 H16 V24 H8 V30 Z" />
          <path d="M96 30 V20 H84 V24 H92 V30 Z" />
        </g>
      </svg>
    </span>
  );
}

/**
 * The HunChess Welcome Crate (Eric, Nov 6: "a HunChess-theme gold and black crate"): a deep black chest with the logo's gold
 * (#f2c14e) trim, banding and corners, a gold pawn on its front and "HC" under it, and an idle glint that sweeps across it now and
 * then (CSS: `.hc-crate-glint`; still under reduced motion).
 */
export function HunchessCrateArt() {
  return (
    <span class="item-art crate-art hc-crate-art">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <linearGradient id="hc-crate-body" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#2a2318" />
            <stop offset="1" stop-color="#0b0906" />
          </linearGradient>
          <linearGradient id="hc-crate-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#fff0b8" />
            <stop offset="0.45" stop-color="#f2c14e" />
            <stop offset="1" stop-color="#a87a14" />
          </linearGradient>
          <clipPath id="hc-crate-clip">
            <rect x="4" y="20" width="92" height="68" rx="4" />
          </clipPath>
        </defs>
        <rect x="8" y="30" width="84" height="58" rx="4" fill="url(#hc-crate-body)" {...LINE} />
        <rect x="4" y="20" width="92" height="14" rx="4" fill="#1c1710" {...LINE} />
        <g fill="none" stroke="url(#hc-crate-gold)" {...lw(2.4)}>
          <path d="M6 27 H94" />
          <rect x="12" y="36" width="76" height="47" rx="3" />
        </g>
        <g fill="url(#hc-crate-gold)" stroke="#1d1d1f" stroke-linejoin="round" {...lw(1.4)}>
          <path d="M44 66 L46.5 55 H53.5 L56 66 Z" />
          <rect x="40" y="65" width="20" height="5" rx="1.5" />
          <rect x="44.5" y="52.5" width="11" height="3.5" rx="1.5" />
          <circle cx="50" cy="47" r="6" />
        </g>
        <text x="50" y="80" text-anchor="middle" font-size="9" font-weight="900" letter-spacing="2.5" fill="#f2c14e" font-family="ui-monospace, Menlo, Consolas, monospace">
          HUNCHESS
        </text>
        <g fill="url(#hc-crate-gold)" stroke="#1d1d1f" {...lw(1.4)}>
          <path d="M8 76 V88 H20 V84 H12 V76 Z" />
          <path d="M92 76 V88 H80 V84 H88 V76 Z" />
          <path d="M4 30 V20 H16 V24 H8 V30 Z" />
          <path d="M96 30 V20 H84 V24 H92 V30 Z" />
        </g>
        <g clip-path="url(#hc-crate-clip)">
          <path class="hc-crate-glint" d="M-30 100 L0 100 L40 10 L10 10 Z" fill="#fff8dc" opacity="0" />
        </g>
      </svg>
    </span>
  );
}

/** The Welcome Crate's box on the strip (a small black box with a gold band): it only ever shows Fischer Random, so this is a stand-in for the type. */
export function HunchessBoxArt({ color }: { color: string }) {
  return (
    <span class="item-art present-art">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <rect x="14" y="34" width="72" height="52" rx="3" fill="#14100a" {...LINE} />
        <rect x="45" y="34" width="10" height="52" fill={color} stroke="#1d1d1f" {...lw(1.6)} />
        <rect x="10" y="26" width="80" height="12" rx="3" fill="#f2c14e" {...LINE} />
      </svg>
    </span>
  );
}

/** A Winter Crate: a frosted box with a ribbon and a snowflake. */
export function WinterCrateArt() {
  return (
    <span class="item-art crate-art">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <linearGradient id="crate-ice" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#3b6fd8" />
            <stop offset="1" stop-color="#1b2f74" />
          </linearGradient>
        </defs>
        <rect x="14" y="34" width="72" height="52" rx="5" fill="url(#crate-ice)" {...LINE} />
        <rect x="10" y="24" width="80" height="14" rx="4" fill="#4f86f0" {...LINE} />
        <rect x="45" y="24" width="10" height="62" fill="#e11d48" stroke="#1d1d1f" {...lw(2)} />
        <path d="M50 24 C40 10 30 16 38 22 Z M50 24 C60 10 70 16 62 22 Z" fill="#e11d48" {...LINE} {...lw(2)} />
        <g stroke="#e0f2fe" {...lw(2.4)} stroke-linecap="round">
          <path d="M28 52 v18 M20 61 h16 M22.5 55.5 l11 11 M33.5 55.5 l-11 11" />
          <path d="M72 52 v18 M64 61 h16 M66.5 55.5 l11 11 M77.5 55.5 l-11 11" />
        </g>
      </svg>
    </span>
  );
}

/**
 * A Spring Crate (Eric, Dec 17: "spring themed, yellow with some green"): the Winter Crate's box in yellow, a green ribbon and bow,
 * and a daisy on each side.
 */
export function SpringCrateArt() {
  const daisy = (x: number, y: number) => (
    <g>
      {[0, 60, 120].map((a) => (
        <ellipse cx={x} cy={y} rx="9" ry="3.6" transform={`rotate(${a} ${x} ${y})`} fill="#fffdf5" stroke="#1d1d1f" {...lw(1.2)} />
      ))}
      <circle cx={x} cy={y} r="3.4" fill="#f59e0b" stroke="#1d1d1f" {...lw(1.2)} />
    </g>
  );
  return (
    <span class="item-art crate-art">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <linearGradient id="crate-spring" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#fde047" />
            <stop offset="1" stop-color="#eab308" />
          </linearGradient>
        </defs>
        <rect x="14" y="34" width="72" height="52" rx="5" fill="url(#crate-spring)" {...LINE} />
        <rect x="10" y="24" width="80" height="14" rx="4" fill="#fef08a" {...LINE} />
        <rect x="45" y="24" width="10" height="62" fill="#22a04b" stroke="#1d1d1f" {...lw(2)} />
        <path d="M50 24 C40 10 30 16 38 22 Z M50 24 C60 10 70 16 62 22 Z" fill="#22a04b" {...LINE} {...lw(2)} />
        {daisy(29, 61)}
        {daisy(71, 61)}
      </svg>
    </span>
  );
}

/**
 * A tier's egg (the Spring Crate's strip): an Easter egg in the tier's color with a white zigzag round its middle. Same size and
 * place as a present, so the strip, the odds and the unwrap use either; the opening cracks it across the zigzag (its `lid`: 0.5).
 */
export function EggBoxArt({ color }: { color: string }) {
  const egg = "M50 13 C67 13 80 41 80 60 C80 78 67 88 50 88 C33 88 20 78 20 60 C20 41 33 13 50 13 Z";
  return (
    <span class="item-art present-art egg-art">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <clipPath id="egg-box-clip">
            <path d={egg} />
          </clipPath>
        </defs>
        <path d={egg} fill={color} />
        <g clip-path="url(#egg-box-clip)">
          <path d="M14 10 H86 V50 H14 Z" fill={darken(color, 0.18)} />
          <path d="M14 46 L23 54 L32 46 L41 54 L50 46 L59 54 L68 46 L77 54 L86 46 V56 L77 64 L68 56 L59 64 L50 56 L41 64 L32 56 L23 64 L14 56 Z" fill="#fbfbf8" stroke="#1d1d1f" stroke-linejoin="round" {...lw(1.8)} />
          <circle cx="50" cy="30" r="3.2" fill="#fbfbf8" />
          <circle cx="37" cy="36" r="2.4" fill="#fbfbf8" />
          <circle cx="63" cy="36" r="2.4" fill="#fbfbf8" />
          <circle cx="42" cy="75" r="2.4" fill="#fbfbf8" />
          <circle cx="58" cy="75" r="2.4" fill="#fbfbf8" />
        </g>
        <path d={egg} fill="none" {...LINE} />
      </svg>
    </span>
  );
}

/**
 * HunChess's own key (Eric, Nov 9: "our own proprietary key … just the head of the king [from] the king piece that we use for the
 * normal chessboard"), on the 100 × 100 square, its bow's center at 32, 50: a gold bow, and in its navy middle the top of our board's
 * king (its cross, its center bulb and its crown, cut off at the crown's band) in gold. The only key the game
 * draws: the key's tile, the rewards, the quests and the shop bundle's stack.
 */
function KeyShape({ id = "k" }: { id?: string }) {
  return (
    <>
      <defs>
        <clipPath id={`${id}-head`}>
          <rect x="0" y="0" width="45" height="30.6" />
        </clipPath>
      </defs>
      <circle cx="32" cy="50" r="17" fill="#fbbf24" {...LINE} />
      <circle cx="32" cy="50" r="12.5" fill="#1b2f74" stroke="#1d1d1f" {...lw(2)} />
      {/* (The board's king, hunchess/wk.svg, its top only: scaled into the bow.) */}
      <g transform="translate(18.05 39.27) scale(0.62)" clip-path={`url(#${id}-head)`} fill="#fbbf24" stroke="#1d1d1f" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.4">
        <path d="M22.5 24.2C24.6 17.8 30.4 15.2 34.6 17C38.8 19 39 24.6 35.6 27.6C34.6 28.6 33.4 29.4 32.7 29.8V36H12.3V29.8C11.6 29.4 10.4 28.6 9.4 27.6C6 24.6 6.2 19 10.4 17C14.6 15.2 20.4 17.8 22.5 24.2Z" />
        <path d="M22.5 12.4C24.6 12.4 26 14.2 25.6 16.4C25.2 18.8 23.7 21.8 22.5 24.6C21.3 21.8 19.8 18.8 19.4 16.4C19 14.2 20.4 12.4 22.5 12.4Z" />
        <path d="M21.3 5.6H23.7L24 7.5L26 7.3V9.5L24 9.3L23.7 12.6H21.3L21 9.3L19 9.5V7.3L21 7.5Z" />
        <path fill="none" stroke-width="1.8" d="M22.5 24.4V28.2" />
      </g>
      <path d="M48.5 46 H86 V54 H80 V62 H72 V54 H66 V60 H58 V54 H48.5 Z" fill="#fbbf24" {...LINE} />
    </>
  );
}

/** A key. */
export function KeyArt() {
  return (
    <span class="item-art key-art">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <KeyShape />
      </svg>
    </span>
  );
}

/** The gold every shop crate shares (the HunChess crate's and the Boss Crate's): pale at the top left, deep at the bottom right. */
function GoldStops() {
  return (
    <>
      <stop offset="0" stop-color="#fff0b8" />
      <stop offset="0.45" stop-color="#f2c14e" />
      <stop offset="1" stop-color="#a87a14" />
    </>
  );
}

/** The Boss Crate's seal and the mystery crates': a gold ring round a navy disc, a gold "?" (centered at 50, cy; r the ring's). */
function QuestionSeal({ cy, r = 16, gold }: { cy: number; r?: number; gold: string }) {
  const k = r / 16;
  return (
    <>
      <circle cx="50" cy={cy} r={r} fill={`url(#${gold})`} stroke="#1d1d1f" {...lw(2.4 * k)} />
      <circle cx="50" cy={cy} r={13.2 * k} fill="#16213e" stroke="#1d1d1f" {...lw(1.2 * k)} />
      <text x="50" y={cy + 7.5 * k} text-anchor="middle" font-size={21 * k} font-weight="900" fill="#f2c14e" stroke="#1d1d1f" {...lw(1.2 * k)} font-family="Arial Black, Archivo, system-ui, sans-serif">
        ?
      </text>
    </>
  );
}

/**
 * The Boss Crate (Eric approved its mock, Nov 9: notes/briefs/assets/boss-crate-mock-approved.png): a crimson chest with gold
 * horns, iron bands and a BOSS plate. Its seal is a gold "?" (the shop's random boss crate) or, given `boss`, that boss's token
 * (a crate in your inventory), laid over the seal's disc.
 */
export function BossCrateArt({ boss }: { boss?: string }) {
  return (
    <span class="item-art crate-art boss-crate-art">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <linearGradient id="bc-body" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#7a1f2b" />
            <stop offset="1" stop-color="#3d0c14" />
          </linearGradient>
          <linearGradient id="bc-lid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#8f2634" />
            <stop offset="1" stop-color="#5a1420" />
          </linearGradient>
          <linearGradient id="bc-gold" x1="0" y1="0" x2="1" y2="1">
            <GoldStops />
          </linearGradient>
          <linearGradient id="bc-iron" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#4b4f5a" />
            <stop offset="1" stop-color="#23262d" />
          </linearGradient>
        </defs>
        <g stroke="#1d1d1f" stroke-linejoin="round" {...lw(3)}>
          <path d="M10 22 Q2 12 6 4 Q11 12 18 18 Z" fill="url(#bc-gold)" {...lw(2)} />
          <path d="M90 22 Q98 12 94 4 Q89 12 82 18 Z" fill="url(#bc-gold)" {...lw(2)} />
          <rect x="8" y="34" width="84" height="56" rx="4" fill="url(#bc-body)" />
          <path d="M4 34 Q4 18 20 16 H80 Q96 18 96 34 Z" fill="url(#bc-lid)" />
          <rect x="22" y="16.5" width="9" height="73" fill="url(#bc-iron)" {...lw(2)} />
          <rect x="69" y="16.5" width="9" height="73" fill="url(#bc-iron)" {...lw(2)} />
          <rect x="4" y="31" width="92" height="6" rx="1.5" fill="url(#bc-iron)" {...lw(2)} />
        </g>
        <g fill="url(#bc-gold)" stroke="#1d1d1f" {...lw(1)}>
          {[24, 48, 80].flatMap((y) => [26.5, 73.5].map((x) => <circle key={`${x},${y}`} cx={x} cy={y} r="1.8" />))}
        </g>
        {boss ? (
          <>
            <circle cx="50" cy="58" r="16" fill="url(#bc-gold)" stroke="#1d1d1f" {...lw(2.4)} />
            <circle cx="50" cy="58" r="13.2" fill="#16213e" stroke="#1d1d1f" {...lw(1.2)} />
          </>
        ) : (
          <QuestionSeal cy={58} gold="bc-gold" />
        )}
        {/* (Its letters 8 px or more wherever the shop shows it, from 80 px up; a prize's tiny crate, in Daily Quests, leaves the plate out.) */}
        <g class="boss-crate-plate">
          <rect x="33" y="76" width="34" height="11.6" rx="2" fill="#1d1d1f" />
          <text x="50" y="85.5" text-anchor="middle" font-size="10.6" font-weight="900" letter-spacing="0.6" fill="#f2c14e" font-family="ui-monospace, Menlo, Consolas, monospace">
            BOSS
          </text>
        </g>
      </svg>
      {boss && (
        <span class="boss-crate-seal">
          <TokenArt boss={boss} />
        </span>
      )}
    </span>
  );
}

/**
 * The Mythic Crate (Eric, Nov 9: "the exceedingly rare crate"; it holds what a Fischer Random pull holds, Legendary or Mythic):
 * the HunChess crate's shape in deep purple and black with bright gold trim, a gold crown on its front and a MYTHIC plate, and the
 * HunChess crate's idle glint, tinted lilac (still under reduced motion: `.hc-crate-glint`).
 */
export function MythicCrateArt() {
  return (
    <span class="item-art crate-art mythic-crate-art">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <linearGradient id="my-crate-body" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#4a1d7a" />
            <stop offset="1" stop-color="#12061f" />
          </linearGradient>
          <linearGradient id="my-crate-gold" x1="0" y1="0" x2="1" y2="1">
            <GoldStops />
          </linearGradient>
          <clipPath id="my-crate-clip">
            <rect x="4" y="20" width="92" height="68" rx="4" />
          </clipPath>
        </defs>
        <rect x="8" y="30" width="84" height="58" rx="4" fill="url(#my-crate-body)" {...LINE} />
        <rect x="4" y="20" width="92" height="14" rx="4" fill="#2a0f45" {...LINE} />
        <g fill="none" stroke="url(#my-crate-gold)" {...lw(2.4)}>
          <path d="M6 27 H94" />
          <rect x="12" y="36" width="76" height="47" rx="3" />
        </g>
        <g fill="url(#my-crate-gold)" stroke="#1d1d1f" stroke-linejoin="round" {...lw(1.4)}>
          <path d="M35 68 L32 46 L41 55 L50 41 L59 55 L68 46 L65 68 Z" />
          <rect x="34" y="66" width="32" height="5" rx="1.5" />
          <circle cx="32" cy="45" r="2.4" />
          <circle cx="50" cy="39.5" r="2.6" />
          <circle cx="68" cy="45" r="2.4" />
        </g>
        <circle cx="50" cy="60" r="3" fill="#c084fc" stroke="#1d1d1f" {...lw(1.2)} />
        <text x="50" y="80" text-anchor="middle" font-size="8.5" font-weight="900" letter-spacing="2.2" fill="#f2c14e" font-family="ui-monospace, Menlo, Consolas, monospace">
          MYTHIC
        </text>
        <g fill="url(#my-crate-gold)" stroke="#1d1d1f" {...lw(1.4)}>
          <path d="M8 76 V88 H20 V84 H12 V76 Z" />
          <path d="M92 76 V88 H80 V84 H88 V76 Z" />
          <path d="M4 30 V20 H16 V24 H8 V30 Z" />
          <path d="M96 30 V20 H84 V24 H92 V30 Z" />
        </g>
        <g clip-path="url(#my-crate-clip)">
          <path class="hc-crate-glint" d="M-30 100 L0 100 L40 10 L10 10 Z" fill="#f3e3ff" opacity="0" />
        </g>
      </svg>
    </span>
  );
}

/**
 * The Claus Crate (Dec 17; Santa's prize: core CLAUS_CRATE): the Mythic Crate's shape in Christmas red with a green lid, its gold frame
 * and corners, a strip of white fur under the lid as on Santa's coat, on its front a gold "C" on a green seal with a sprig of holly, and
 * "CLAUS" under it; the HunChess crate's idle glint, warm (still under reduced motion: `.hc-crate-glint`).
 */
export function ClausCrateArt() {
  return (
    <span class="item-art crate-art claus-crate-art">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <linearGradient id="cl-crate-body" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#d42a35" />
            <stop offset="1" stop-color="#5e0a12" />
          </linearGradient>
          <linearGradient id="cl-crate-lid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#2f8a4c" />
            <stop offset="1" stop-color="#14552b" />
          </linearGradient>
          <linearGradient id="cl-crate-gold" x1="0" y1="0" x2="1" y2="1">
            <GoldStops />
          </linearGradient>
          <clipPath id="cl-crate-clip">
            <rect x="4" y="20" width="92" height="68" rx="4" />
          </clipPath>
        </defs>
        <rect x="8" y="30" width="84" height="58" rx="4" fill="url(#cl-crate-body)" {...LINE} />
        <rect x="4" y="20" width="92" height="14" rx="4" fill="url(#cl-crate-lid)" {...LINE} />
        {/* (Santa's coat's fur, under the lid: a white band with a soft scalloped edge.) */}
        <path
          d="M9 33 H91 V36 Q88.5 39 86 36 Q83.5 39 81 36 Q78.5 39 76 36 Q73.5 39 71 36 Q68.5 39 66 36 Q63.5 39 61 36 Q58.5 39 56 36 Q53.5 39 51 36 Q48.5 39 46 36 Q43.5 39 41 36 Q38.5 39 36 36 Q33.5 39 31 36 Q28.5 39 26 36 Q23.5 39 21 36 Q18.5 39 16 36 Q13.5 39 11 36 Q10 37.5 9 36 Z"
          fill="#fbfbf8"
          stroke="#1d1d1f"
          stroke-linejoin="round"
          {...lw(1.4)}
        />
        <g fill="none" stroke="url(#cl-crate-gold)" {...lw(2.4)}>
          <path d="M6 27 H94" />
          <rect x="12" y="41" width="76" height="42" rx="3" />
        </g>
        {/* (The seal: a gold ring round a green disc, a gold "C" on it, and a sprig of holly at its top right.) */}
        <circle cx="50" cy="58" r="14" fill="url(#cl-crate-gold)" stroke="#1d1d1f" {...lw(2.2)} />
        <circle cx="50" cy="58" r="11.4" fill="#1d6b38" stroke="#1d1d1f" {...lw(1.2)} />
        <text x="50" y="65.4" text-anchor="middle" font-size="20" font-weight="900" fill="#f2c14e" stroke="#1d1d1f" {...lw(1.1)} font-family="Arial Black, Archivo, system-ui, sans-serif">
          C
        </text>
        <g stroke="#1d1d1f" stroke-linejoin="round" {...lw(1.2)}>
          <path d="M60 46 C62 42 67 41 70 43 C68 44 68 46.5 66.5 47 C65 46.5 63 48 60 46 Z" fill="#2f8a4c" />
          <path d="M60 46 C58.5 42 60 37.5 63.5 36 C63.5 38.5 65.5 39.5 64.5 41.5 C63 41.5 62 44 60 46 Z" fill="#2f8a4c" />
          <circle cx="58.6" cy="47.6" r="2.1" fill="#e11d48" />
          <circle cx="61.8" cy="48.8" r="1.8" fill="#e11d48" />
        </g>
        <text x="50" y="80" text-anchor="middle" font-size="8.5" font-weight="900" letter-spacing="2.2" fill="#f2c14e" font-family="ui-monospace, Menlo, Consolas, monospace">
          CLAUS
        </text>
        <g fill="url(#cl-crate-gold)" stroke="#1d1d1f" {...lw(1.4)}>
          <path d="M8 76 V88 H20 V84 H12 V76 Z" />
          <path d="M92 76 V88 H80 V84 H88 V76 Z" />
          <path d="M4 30 V20 H16 V24 H8 V30 Z" />
          <path d="M96 30 V20 H84 V24 H92 V30 Z" />
        </g>
        <g clip-path="url(#cl-crate-clip)">
          <path class="hc-crate-glint" d="M-30 100 L0 100 L40 10 L10 10 Z" fill="#fff4dc" opacity="0" />
        </g>
      </svg>
    </span>
  );
}

/**
 * The Forge Crate (Dec 17; the Item Forger quest's: core FORGE_CRATE_NAME): the Mythic Crate's shape in forge iron, its gold frame and
 * corners, on its front a sword point down in an ember's glow and "FORGE" under it. Drawn on the 100 × 100 square, as every crate.
 */
export function ForgeCrateArt() {
  return (
    <span class="item-art crate-art forge-crate-art">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <linearGradient id="fc-crate-body" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#4b4f58" />
            <stop offset="1" stop-color="#16171b" />
          </linearGradient>
          <linearGradient id="fc-crate-gold" x1="0" y1="0" x2="1" y2="1">
            <GoldStops />
          </linearGradient>
          <radialGradient id="fc-crate-ember" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stop-color="#fdba74" stop-opacity="0.95" />
            <stop offset="0.55" stop-color="#f97316" stop-opacity="0.55" />
            <stop offset="1" stop-color="#7c2d12" stop-opacity="0" />
          </radialGradient>
          <clipPath id="fc-crate-clip">
            <rect x="4" y="20" width="92" height="68" rx="4" />
          </clipPath>
        </defs>
        <rect x="8" y="30" width="84" height="58" rx="4" fill="url(#fc-crate-body)" {...LINE} />
        <rect x="4" y="20" width="92" height="14" rx="4" fill="#26272c" {...LINE} />
        <g fill="none" stroke="url(#fc-crate-gold)" {...lw(2.4)}>
          <path d="M6 27 H94" />
          <rect x="12" y="36" width="76" height="47" rx="3" />
        </g>
        <circle cx="50" cy="56" r="17" fill="url(#fc-crate-ember)" />
        {/* (The sword, point down: its pommel, the guard, the blade.) */}
        <g stroke="#1d1d1f" stroke-linejoin="round" {...lw(1.4)}>
          <circle cx="50" cy="40.5" r="2.6" fill="url(#fc-crate-gold)" />
          <rect x="48" y="42.5" width="4" height="6" rx="1" fill="#3f3f46" />
          <rect x="40" y="48" width="20" height="3.6" rx="1.4" fill="url(#fc-crate-gold)" />
          <path d="M46.6 51.6 H53.4 V66 L50 72 L46.6 66 Z" fill="#e5e7eb" />
        </g>
        <path d="M50 52.5 V69" stroke="#9ca3af" {...lw(1)} />
        <text x="50" y="80" text-anchor="middle" font-size="8.5" font-weight="900" letter-spacing="2.2" fill="#f2c14e" font-family="ui-monospace, Menlo, Consolas, monospace">
          FORGE
        </text>
        <g fill="url(#fc-crate-gold)" stroke="#1d1d1f" {...lw(1.4)}>
          <path d="M8 76 V88 H20 V84 H12 V76 Z" />
          <path d="M92 76 V88 H80 V84 H88 V76 Z" />
          <path d="M4 30 V20 H16 V24 H8 V30 Z" />
          <path d="M96 30 V20 H84 V24 H92 V30 Z" />
        </g>
        <g clip-path="url(#fc-crate-clip)">
          <path class="hc-crate-glint" d="M-30 100 L0 100 L40 10 L10 10 Z" fill="#fde7c8" opacity="0" />
        </g>
      </svg>
    </span>
  );
}

/** A mystery crate (the bundle's): the HunChess crate's black and gold, its front a gold "?" seal, drawn on the 100 × 100 square. */
function MysteryCrate({ at }: { at: string }) {
  return (
    <g transform={at}>
      <rect x="8" y="30" width="84" height="58" rx="4" fill="url(#bd-body)" {...LINE} />
      <rect x="4" y="20" width="92" height="14" rx="4" fill="#1c1710" {...LINE} />
      <path d="M6 27 H94" fill="none" stroke="url(#bd-gold)" {...lw(2.4)} />
      <g fill="url(#bd-gold)" stroke="#1d1d1f" {...lw(1.4)}>
        <path d="M8 76 V88 H20 V84 H12 V76 Z" />
        <path d="M92 76 V88 H80 V84 H88 V76 Z" />
        <path d="M4 30 V20 H16 V24 H8 V30 Z" />
        <path d="M96 30 V20 H84 V24 H92 V30 Z" />
      </g>
      <QuestionSeal cy={60} r={19} gold="bd-gold" />
    </g>
  );
}

/**
 * The shop's Crate + Key Bundle (Eric's mockup, Nov 9, in our own art): three mystery crates stacked (two below, one on top) and
 * three crate keys stacked beside them (×3), on a soft gold glow, with a few still sparkles. 200 × 140.
 */
export function BundleArt() {
  const sparkle = (x: number, y: number, r: number) => `M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r} Z`;
  return (
    <span class="item-art bundle-art">
      <svg viewBox="0 0 200 140" aria-hidden="true">
        <defs>
          <radialGradient id="bd-glow" cx="0.45" cy="0.55" r="0.55">
            <stop offset="0" stop-color="#ffd36b" stop-opacity="0.75" />
            <stop offset="0.55" stop-color="#f2a71b" stop-opacity="0.25" />
            <stop offset="1" stop-color="#f2a71b" stop-opacity="0" />
          </radialGradient>
          <linearGradient id="bd-body" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#2a2318" />
            <stop offset="1" stop-color="#0b0906" />
          </linearGradient>
          <linearGradient id="bd-gold" x1="0" y1="0" x2="1" y2="1">
            <GoldStops />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="200" height="140" fill="url(#bd-glow)" />
        <ellipse cx="80" cy="136" rx="80" ry="5" fill="#f2c14e" opacity="0.35" />
        <MysteryCrate at="translate(-1 69) scale(0.78)" />
        <MysteryCrate at="translate(63 69) scale(0.78)" />
        <MysteryCrate at="translate(31 16) scale(0.78)" />
        {/* (Three keys flat and stacked tight, the back ones peeking up and to the right, and "×3": Eric, Nov 9.) */}
        {[2, 1, 0].map((k) => (
          <g key={k} transform={`translate(${140 + k * 4} ${66 - k * 6}) scale(0.82) translate(-32 -50)`}>
            <KeyShape id={`bd-key${k}`} />
          </g>
        ))}
        <text x="186" y="100" text-anchor="middle" font-size="19" font-family="'Archivo Black', Archivo, system-ui, sans-serif" fill="#fbbf24" stroke="#1d1d1f" stroke-width="3.2" paint-order="stroke" stroke-linejoin="round">
          ×3
        </text>
        <g fill="#fff4c8">
          <path d={sparkle(14, 26, 5)} />
          <path d={sparkle(118, 10, 4)} />
          <path d={sparkle(192, 124, 4)} />
          <path d={sparkle(112, 58, 3)} />
        </g>
      </svg>
    </span>
  );
}
