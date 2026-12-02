// Copied as drawn from `claude/boss-art` (scripts/boss-art/out/hollow-smoke-ride/hollow-smoke-ride.tsx, Nov 28: Eric's redesign, a small cloud of
// Hollow's dark smoke in place of the bulb, its three views and the bulb's old smudge trail kept): only the import lines, its id (the item's,
// `hollow-bulb`, kept: players own it) and its export's name changed, and the `!`s the app's stricter typecheck asks for.
// docs/decisions/2026-11-28-hollow-ride-smoke.md; notes: docs/areas/shop.md, "Rides".
import { Region, LINE, lw, darken, lighten, type Paint } from "../item-paint.tsx";
import type { RiderDraft, RiderProps, RiderViewDraft, RiderFacing, TrailProps } from "./kit.ts";

const TAU = Math.PI * 2;
const n2 = (v: number) => v.toFixed(2);
const circ = (cx: number, cy: number, r: number) =>
  `M ${n2(cx - r)} ${n2(cy)} a ${n2(r)} ${n2(r)} 0 1 0 ${n2(2 * r)} 0 a ${n2(r)} ${n2(r)} 0 1 0 ${n2(-2 * r)} 0 Z`;
const ell = (cx: number, cy: number, rx: number, ry: number) =>
  `M ${n2(cx - rx)} ${n2(cy)} a ${n2(rx)} ${n2(ry)} 0 1 0 ${n2(2 * rx)} 0 a ${n2(rx)} ${n2(ry)} 0 1 0 ${n2(-2 * rx)} 0 Z`;
/** An arc on a circle from angle a1 to a2 (degrees, screen: 270 is up). */
const arc = (cx: number, cy: number, r: number, a1: number, a2: number) => {
  const p = (a: number): [number, number] => [cx + r * Math.cos((a * Math.PI) / 180), cy + r * Math.sin((a * Math.PI) / 180)];
  const [x1, y1] = p(a1);
  const [x2, y2] = p(a2);
  return `M ${n2(x1)} ${n2(y1)} A ${n2(r)} ${n2(r)} 0 0 1 ${n2(x2)} ${n2(y2)}`;
};

const IDLE_N = 8;
const MOVE_N = 8;
const PAWN_Y = -14;
const CUT = 78;

/** The bob (negative is up) on a frame. */
const bob = (anim: "idle" | "move", f: number) =>
  anim === "idle" ? -1.6 * Math.sin((TAU * f) / IDLE_N) : -1.8 * Math.sin((TAU * f) / MOVE_N) - 0.6;
const phaseOf = (anim: "idle" | "move", f: number) => (TAU * f) / (anim === "idle" ? IDLE_N : MOVE_N);

type Puff = [number, number, number, boolean?]; // cx, cy, r, lit top

/** The cloud's billows per view: the body (behind the pawn) and the front puffs (before it). */
function puffs(view: RiderFacing): { body: Puff[]; filler: [number, number, number, number]; front: Puff[]; seams: Puff[] } {
  if (view === "side") {
    return {
      body: [
        [22, 75, 10.5],
        [40, 77, 11],
        [60, 77, 11],
        [79, 74, 10.5],
        [13, 66, 8.5, true],
        [26, 59, 10.5, true],
        [47, 54, 10, true],
        [68, 57, 11, true],
        [85, 64, 9, true],
      ],
      filler: [50, 68, 35, 15],
      front: [
        [31, 64, 10, true],
        [50, 62, 10.5, true],
        [69, 64, 10, true],
      ],
      seams: [
        [22, 75, 10.5],
        [40, 77, 11],
        [60, 77, 11],
        [79, 74, 10.5],
      ],
    };
  }
  return {
    body: [
      [32, 76, 11],
      [50, 78, 11.5],
      [68, 76, 11],
      [19, 66, 9.5, true],
      [81, 66, 9.5, true],
      [30, 57, 10.5, true],
      [50, 53, 10, true],
      [70, 57, 10.5, true],
    ],
    filler: [50, 68, 31, 15],
    front: [
      [32, 64, 10, true],
      [50, 62, 10.5, true],
      [68, 64, 10, true],
    ],
    seams: [
      [32, 76, 11],
      [50, 78, 11.5],
      [68, 76, 11],
    ],
  };
}

/** The churn: each billow swells and shrinks a little, in turn. */
const churn = (pf: Puff[], ph: number, k: number): Puff[] =>
  pf.map(([x, y, r, lit], i) => [x + 0.5 * Math.cos(ph + i * 1.7 + k), y + 0.4 * Math.sin(ph + i * 1.3 + k), r + 0.8 * Math.sin(ph + i * 1.9 + k), lit]);

/** The smoke's blotches (purity) are darker smoke, not lighter: a paint whose blotch is near black in its tint. */
const smokePaint = (p: Paint): Paint => ({ ...p, blotch: darken(p.hex, 0.85) });
const BODY = 0.78;
const TOP = 0.62;
const WISP = 0.52;

function Billows({ p, pf, filler, cover, seams, name }: { p: Paint; pf: Puff[]; filler?: [number, number, number, number]; cover?: [number, number, number, number]; seams: Puff[]; name: string }) {
  const body = darken(p.hex, BODY);
  const top = darken(p.hex, TOP);
  const seam = darken(p.hex, 0.9);
  const d = pf.map(([x, y, r]) => circ(x, y, r));
  if (filler) d.push(ell(...filler));
  const all = cover ? [...d, ell(...cover)] : d;
  const ps = smokePaint(p);
  return (
    <g>
      {d.map((x) => (
        <path key={x} d={x} fill="#1d1d1f" {...LINE} {...lw(6)} />
      ))}
      <Region
        p={ps}
        name={name}
        d={all}
        fill={body}
        outline={false}
        over={
          <g>
            {pf
              .filter((q) => q[3])
              .map(([x, y, r], i) => (
                <path key={`h${i}`} d={ell(x - r * 0.18, y - r * 0.42, r * 0.58, r * 0.34)} fill={top} />
              ))}
            {seams.map(([x, y, r], i) => (
              <path key={`s${i}`} d={arc(x, y, r, 205, 335)} fill="none" stroke={seam} stroke-linecap="round" {...lw(2)} />
            ))}
          </g>
        }
      />
    </g>
  );
}

/** A four-point glint. */
const star = (x: number, y: number, s: number) =>
  `M ${n2(x)} ${n2(y - s)} L ${n2(x + s * 0.28)} ${n2(y - s * 0.28)} L ${n2(x + s)} ${n2(y)} L ${n2(x + s * 0.28)} ${n2(y + s * 0.28)} L ${n2(x)} ${n2(y + s)} L ${n2(x - s * 0.28)} ${n2(y + s * 0.28)} L ${n2(x - s)} ${n2(y)} L ${n2(x - s * 0.28)} ${n2(y - s * 0.28)} Z`;

const GLINTS: Record<RiderFacing, [number, number][]> = {
  side: [
    [17, 69],
    [61, 81],
    [85, 67],
    [38, 82],
  ],
  front: [
    [22, 69],
    [58, 83],
    [80, 68],
    [40, 81],
  ],
  back: [
    [22, 69],
    [58, 83],
    [80, 68],
    [40, 81],
  ],
};

function Glints({ p2, view, f }: { p2: Paint; view: RiderFacing; f: number }) {
  const c = lighten(p2.hex, 0.35);
  return (
    <g>
      {GLINTS[view].map(([x, y], i) => {
        const t = (f - 2 * i + 8) % 8;
        const s = t === 0 ? 4 : t === 1 || t === 7 ? 2.6 : 0;
        if (!s) return null;
        return <path key={i} d={star(x, y, s)} fill={c} />;
      })}
    </g>
  );
}

/** The side wisps: tapered curls trailing off the back edge (our left). */
function sideWisps(anim: "idle" | "move", f: number): string[] {
  const ph = phaseOf(anim, f);
  const mv = anim === "move";
  // The big one leaves the back edge low, sweeps down and back and curls up; the small one curls off the top back.
  const a = 0.25 * Math.sin(ph);
  const c = 0.25 * Math.sin(ph + 2.2);
  return [
    tendril(mv ? 2 : 4, 67, mv ? 11 : 10, 0.62 + a, 4.6 + a, 1, 5, 1.8),
    tendril(mv ? 8 : 10, mv ? 56 : 55, mv ? 9 : 8, 0.46 + c, 3.8 - c, -1, 4, 1.6),
  ];
}

/**
 * A curling tendril of smoke: a log spiral round (cx, cy) from radius R0 at angle a0 (radians, screen: down is +pi/2),
 * turning `span` radians (dir 1 clockwise on screen, -1 the other way), tapering from width w0 to w1.
 */
function tendril(cx: number, cy: number, R0: number, a0: number, span: number, dir: number, w0: number, w1: number): string {
  const N = 28;
  const k = Math.LN2 / Math.PI;
  const pt = (s: number): [number, number] => {
    const t = s * span;
    const r = R0 * Math.exp(-k * t);
    const a = a0 + dir * t;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  };
  const L: [number, number][] = [];
  const R: [number, number][] = [];
  for (let i = 0; i <= N; i++) {
    const s = i / N;
    const [x, y] = pt(s);
    const [x1, y1] = pt(Math.min(1, s + 0.01));
    const [x0, y0] = pt(Math.max(0, s - 0.01));
    const dx = x1 - x0;
    const dy = y1 - y0;
    const m = Math.hypot(dx, dy) || 1;
    const w = (w0 + (w1 - w0) * s) / 2;
    L.push([x - (dy / m) * w, y + (dx / m) * w]);
    R.push([x + (dy / m) * w, y - (dx / m) * w]);
  }
  const tip = pt(1);
  const pts = [...L, ...R.reverse()];
  const lastL = L[L.length - 1];
  return (
    `M ${n2(pts[0]![0])} ${n2(pts[0]![1])} ` +
    L.slice(1).map(([x, y]) => `L ${n2(x)} ${n2(y)}`).join(" ") +
    ` A ${n2(w1 / 2)} ${n2(w1 / 2)} 0 0 ${dir > 0 ? 0 : 1} ${n2(R[0]![0])} ${n2(R[0]![1])} ` +
    R.slice(1).map(([x, y]) => `L ${n2(x)} ${n2(y)}`).join(" ") +
    " Z" +
    (tip && lastL ? "" : "")
  );
}

/** Front/back wisps: from behind they curl toward us, low at the sides. */
function endWisps(anim: "idle" | "move", f: number): string[] {
  const ph = phaseOf(anim, f);
  // From behind, the wisps come off the cloud's lower sides toward us, sweep down and out and curl up.
  const a = 0.25 * Math.sin(ph);
  const c = 0.25 * Math.sin(ph + 2.5);
  const R0 = anim === "move" ? 9.6 : 9;
  return [tendril(40 + c, 84, R0, -0.7 + a, 4.7 + a, 1, 5.2, 1.8)];
}

function Shadow({ b, view }: { b: number; view: RiderFacing }) {
  const rx = (view === "side" ? 34 : 26) + b * 1.2;
  return <ellipse cx={view === "side" ? 51 : 50} cy={94} rx={rx} ry={4 + b * 0.15} fill="#1d1d1f" opacity={0.32 + b * 0.02} />;
}

function makeBack(view: RiderFacing) {
  return function Back({ p, anim, f }: RiderProps) {
    const b = bob(anim, f);
    const ph = phaseOf(anim, f);
    const pf = puffs(view);
    const lean = anim === "move" && view === "side" ? 3 : 0;
    const wisps = view === "side" ? sideWisps(anim, f) : [];
    return (
      <g>
        <Shadow b={b} view={view} />
        <g transform={`translate(0 ${n2(b)}) rotate(${lean} 51 72)`}>
          {wisps.length > 0 && (
            <g>
              <Region p={smokePaint(p)} name="wisps" d={wisps} fill={darken(p.hex, WISP)} line={2.4} />
            </g>
          )}
          <Billows p={p} pf={churn(pf.body, ph, 0)} filler={pf.filler} seams={churn(pf.seams, ph, 0)} name="smog" />
        </g>
      </g>
    );
  };
}

function makeFront(view: RiderFacing) {
  return function Front({ p, p2, anim, f }: RiderProps) {
    const b = bob(anim, f);
    const ph = phaseOf(anim, f);
    const pf = puffs(view);
    const lean = anim === "move" && view === "side" ? 3 : 0;
    const wisps = view === "back" ? endWisps(anim, f) : [];
    return (
      <g transform={`translate(0 ${n2(b)}) rotate(${lean} 51 72)`}>
        <Billows p={p} pf={churn(pf.front, ph, 1)} cover={[50, 72, 30, 10]} seams={[]} name="frontpuffs" />
        {wisps.length > 0 && (
          <g>
            <Region p={smokePaint(p)} name="curls" d={wisps} fill={darken(p.hex, WISP)} line={2.4} />
          </g>
        )}
        <Glints p2={p2} view={view} f={f} />
      </g>
    );
  };
}

function makePose(view: RiderFacing) {
  return (anim: "idle" | "move", f: number) => ({
    dx: view === "side" && anim === "move" ? f * (100 / MOVE_N) : 0,
    dy: 0,
    pawnX: 0,
    pawnY: PAWN_Y + bob(anim, f),
    pawnTilt: view === "side" && anim === "move" ? 3 : 0,
    cut: CUT,
  });
}

const IDLE_MS = Array(IDLE_N).fill(300);
const MOVE_MS = Array(MOVE_N).fill(60);

const endView = (view: RiderFacing): RiderViewDraft => ({
  frame: [12, 2, 76, 96],
  idle: { ms: IDLE_MS },
  move: { ms: MOVE_MS },
  pose: makePose(view),
  Back: makeBack(view),
  Front: makeFront(view),
});

const SMOKE = "#241a33";
function SmudgeMark({ p, p2, f }: TrailProps) {
  const gid = `${p.id}-smudge-${f}`;
  const glint = lighten(p2.hex, 0.35);
  const a = [0.85, 0.6, 0.4, 0.18][f] ?? 0;
  const g = [0.7, 0.45, 0.2, 0][f] ?? 0;
  const grow = [1, 1.06, 1.1, 1.12][f] ?? 1;
  const blobs: [number, number, number, number][] =
    f < 2
      ? [[0, 0, 13 * grow, 6.5 * grow]]
      : f === 2
        ? [[-7, -1, 6, 3.5], [4, 1.5, 6.5, 3.2], [9, -2.5, 3.5, 2], [-1, -3, 4, 2.2]]
        : [[-9, -1.5, 3.5, 2], [6, 2, 4, 1.8], [11, -3, 2.2, 1.3]];
  return (
    <g>
      <defs>
        <radialGradient id={gid} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stop-color={SMOKE} stop-opacity={a} />
          <stop offset="0.55" stop-color={SMOKE} stop-opacity={a * 0.8} />
          <stop offset="1" stop-color={SMOKE} stop-opacity="0" />
        </radialGradient>
      </defs>
      {blobs.map(([x, y, rx, ry], i) => (
        <ellipse key={i} cx={x} cy={y} rx={rx} ry={ry} fill={`url(#${gid})`} />
      ))}
      {g > 0 && <ellipse cx={0} cy={0} rx={3.5} ry={1.8} fill={glint} opacity={g} />}
    </g>
  );
}

export const hollowBulb: RiderDraft = {
  id: "hollow-bulb",
  name: "Hollow's Smog",
  tier: "mythic",
  colors: 2,
  description: "A scrap of Hollow's own dark, rolled up and tamed. It goes where you go and leaves a little gloom behind.",
  frame: [-6, 4, 106, 94],
  idle: { ms: IDLE_MS },
  move: { ms: MOVE_MS },
  pose: makePose("side"),
  Back: makeBack("side"),
  Front: makeFront("side"),
  views: { front: endView("front"), back: endView("back") },
  trail: { ms: [180, 180, 180, 160], w: 32, h: 18, Mark: SmudgeMark },
};
