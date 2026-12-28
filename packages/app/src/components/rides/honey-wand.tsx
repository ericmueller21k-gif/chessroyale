// Bramble's ride (Dec 27-28; Eric: "his honey dipped, bubble thing"; he picked sitting on its handle, as on a broom): his bubble wand,
// dipped and dripping. The rides' kit (./kit.ts); its id is the item's (crates.ts).
import type { RiderDraft, RiderPose, RiderProps, RiderViewDraft, TrailProps } from "./kit.ts";
import { Region, LINE, lw, lighten } from "../item-paint.tsx";

/* The wand is the item's color; the honey is always honey. It floats: a slow bob standing, a quicker one flying. */

const TAU = Math.PI * 2;
const N = 8;
const HONEY = "#f4a71c";
const DEEP = "#c56f0c";
const LIGHT = "#ffdc6b";

const bob = (anim: "idle" | "move", f: number) => (anim === "idle" ? -1.8 : -1.4) + (anim === "idle" ? 1.8 : 1.4) * Math.cos((TAU * f) / N);
const phase = (f: number) => (TAU * f) / N;

function Shadow({ anim, f, rx, cx }: { anim: "idle" | "move"; f: number; rx: number; cx: number }) {
  const lift = -bob(anim, f);
  const s = 1 - lift * 0.04;
  return <ellipse cx={cx} cy={99 + lift} rx={rx * s} ry={2.6 * s} fill="#1d1d1f" opacity={0.25} />;
}

/** A run of honey hanging from (x, y), `len` long, a heavy drop at its end; `back`: blown that far back as it flies. */
function Drip({ x, y, len, w = 2.2, back = 0 }: { x: number; y: number; len: number; w?: number; back?: number }) {
  const [ex, ey] = [x - back, y + len];
  return (
    <g>
      <path d={`M ${x - w} ${y} Q ${x - w * 0.5} ${y + len * 0.4} ${ex - w * 1.15} ${ey - w * 0.6} A ${w * 1.25} ${w * 1.25} 0 1 0 ${ex + w * 1.15} ${ey - w * 0.6} Q ${x + w * 0.5} ${y + len * 0.4} ${x + w} ${y} Z`} fill={HONEY} {...LINE} {...lw(1.6)} />
      <path d={`M ${ex - w * 0.5} ${ey - w * 0.8} l 0 ${w * 0.7}`} fill="none" stroke={LIGHT} stroke-linecap="round" {...lw(1.4)} />
    </g>
  );
}

/** The ground (its shadow's middle): no honey hangs or falls past it. */
const GROUND = 99;

/** One drop stretching, letting go and falling to the ground, then the next (`at` 0 to 1 round the loop). */
function Drop({ x, y, at, back = 0 }: { x: number; y: number; at: number; back?: number }) {
  if (at < 0.6) return <Drip x={x} y={y} len={Math.min(4 + at * 11, GROUND - 3 - y)} back={back * at} />;
  const u = (at - 0.6) / 0.4;
  const fall = Math.min(16, GROUND - y - 13.2);
  return (
    <g>
      <Drip x={x} y={y} len={4} />
      {fall > 0 && <path d={`M ${x - back} ${y + 8 + u * fall} q 2.6 3.6 0 5.2 q -2.6 -1.6 0 -5.2 Z`} fill={HONEY} {...LINE} {...lw(1.4)} opacity={1 - u * 0.5} />}
    </g>
  );
}

const at = (f: number, off: number) => ((f + off) % N) / N;

/* ---- astride the handle, the ring with its film in front ---- */

const RING = { x: 95, y: 58, r: 20, tube: 6 };
const circle = (x: number, y: number, r: number) => `M ${x} ${y - r} A ${r} ${r} 0 1 1 ${x - 0.01} ${y - r} Z`;
const HANDLE = "M -8 61.5 Q -12 65 -8 68.5 L 76 65.5 L 76 58.5 Z";

/** The film across the ring: honey with the comb's lines in it, a slow shine over it. */
function Film({ f, x, y, rx, ry }: { f: number; x: number; y: number; rx: number; ry: number }) {
  const s = (rx * 0.42) / 0.866;
  const cell = (cx: number, cy: number) => `M ${[0, 1, 2, 3, 4, 5].map((i) => `${(cx + s * Math.cos((Math.PI / 3) * i)).toFixed(2)} ${(cy + s * Math.sin((Math.PI / 3) * i) * (ry / rx)).toFixed(2)}`).join(" L ")} Z`;
  const shift = Math.sin(phase(f)) * rx * 0.12;
  return (
    <g>
      <ellipse cx={x} cy={y} rx={rx} ry={ry} fill={HONEY} opacity={0.72} />
      <path d={cell(x, y)} fill={LIGHT} fill-opacity={0.3} stroke={DEEP} stroke-opacity={0.6} {...lw(1.3)} />
      <path d={[0, 1, 2, 3, 4, 5].map((i) => { const [c, q] = [Math.cos((Math.PI / 3) * i), Math.sin((Math.PI / 3) * i) * (ry / rx)]; return `M ${(x + s * c).toFixed(2)} ${(y + s * q).toFixed(2)} L ${(x + rx * c).toFixed(2)} ${(y + rx * q).toFixed(2)}`; }).join(" ")} fill="none" stroke={DEEP} stroke-opacity={0.6} {...lw(1.3)} />
      <path d={`M ${x - rx * 0.62 + shift} ${y - ry * 0.1} Q ${x - rx * 0.5 + shift} ${y - ry * 0.62} ${x + shift} ${y - ry * 0.68}`} fill="none" stroke="#fff" stroke-opacity={0.8} stroke-linecap="round" {...lw(2.4)} />
    </g>
  );
}

function pose(anim: "idle" | "move", f: number): RiderPose {
  return { dx: anim === "move" ? (100 * f) / N : 0, dy: bob(anim, f), pawnX: -10, pawnY: -21, pawnTilt: anim === "move" ? 5 : 0, cut: 86 };
}

function Back({ anim, f }: RiderProps) {
  return <Shadow anim={anim} f={f} rx={40} cx={52} />;
}

/** The dipped ring, its film and its drips, its middle at (x, y). */
function Ring({ p, f, x, y, back = 0 }: { p: RiderProps["p"]; f: number; x: number; y: number; back?: number }) {
  const { r, tube } = RING;
  // Dipped: honey round the lower half of the ring, its edge running.
  const coat = `M ${x - r - 1.4} ${y + 1} Q ${x - r + 2} ${y - 3.5} ${x - r + tube + 0.6} ${y + 2} A ${r - tube} ${r - tube} 0 0 0 ${x + r - tube - 0.6} ${y + 2} Q ${x + r - 2} ${y - 3.5} ${x + r + 1.4} ${y + 1} A ${r + 1.4} ${r + 1.4} 0 0 1 ${x - r - 1.4} ${y + 1} Z`;
  return (
    <g>
      <Film f={f} x={x} y={y} rx={r - tube + 0.5} ry={r - tube + 0.5} />
      <Drip x={x - 11} y={y + r - 5} len={9} back={back} />
      <Drop x={x + 1} y={y + r - 1} at={at(f, 0)} back={back} />
      <Drip x={x + 12} y={y + r - 6} len={6 + Math.sin(phase(f))} back={back} />
      {/* The ring: both its edges, the hole left open. */}
      <path d={`${circle(x, y, r)} ${circle(x, y, r - tube)}`} fill-rule="evenodd" fill={p.fill} {...LINE} {...lw(3)} />
      <path d={`M ${x - r + 3.4} ${y - 5} A ${r - 3} ${r - 3} 0 0 1 ${x - 3} ${y - r + 3}`} fill="none" stroke={lighten(p.hex, 0.6)} stroke-opacity={0.9} stroke-linecap="round" {...lw(2)} />
      <path d={coat} fill={HONEY} {...LINE} {...lw(2.2)} />
      <path d={`M ${x - r + 3} ${y + 6} A ${r - 2.6} ${r - 2.6} 0 0 0 ${x - 3} ${y + r - 2.8}`} fill="none" stroke={LIGHT} stroke-linecap="round" {...lw(2.2)} />
    </g>
  );
}

function Front({ p, anim, f }: RiderProps) {
  const back = anim === "move" ? 5 : 0;
  return (
    <g transform={`rotate(${anim === "move" ? 3 : 0} 46 64)`}>
      <Region p={p} name="handle" d={[HANDLE]} />
      <path d="M -4 63.6 L 70 60.9" fill="none" stroke={lighten(p.hex, 0.6)} stroke-opacity={0.8} stroke-linecap="round" {...lw(1.8)} />
      <path d="M 2 61.6 L 2 67.8 M 7 61.4 L 7 67.6 M 12 61.2 L 12 67.4" fill="none" {...LINE} {...lw(1.6)} />
      <Ring p={p} f={f} x={RING.x} y={RING.y} back={back} />
      <Drop x={68} y={64.6} at={at(f, 4)} back={back} />
    </g>
  );
}

/** From in front the ring comes first, turned to face you, so it always reads as his wand; from behind it's the handle's end, the ring's honeyed foot under them. */
function endPose(anim: "idle" | "move", f: number): RiderPose {
  return { dx: 0, dy: bob(anim, f), pawnX: 0, pawnY: -21, pawnTilt: anim === "move" ? 1.5 * Math.sin(phase(f)) : 0, cut: 91 };
}

const EndRing = ({ p, f }: RiderProps) => <Ring p={p} f={f} x={50} y={68} />;

function EndHandle({ p }: RiderProps) {
  return (
    <g>
      <Region p={p} name="end" d={[circle(50, 66, 6)]} />
      <path d="M 47.4 64.6 A 3.4 3.4 0 0 1 50 62.8" fill="none" stroke={lighten(p.hex, 0.6)} stroke-linecap="round" {...lw(1.8)} />
    </g>
  );
}

const EndShadow = ({ anim, f }: RiderProps) => <Shadow anim={anim} f={f} rx={20} cx={50} />;

const EndBack = (props: RiderProps) => (
  <g>
    <EndShadow {...props} />
    <EndRing {...props} />
  </g>
);

const views = (frame: [number, number, number, number], pose: RiderViewDraft["pose"], Back: RiderViewDraft["Back"], Front: RiderViewDraft["Front"]): RiderViewDraft => ({ frame, idle: { ms: Array(N).fill(190) }, move: { ms: Array(N).fill(90) }, pose, Back, Front });

/* ---- trail: a splash of honey, and a small bubble that pops ---- */

function Splash({ p2: _p2, f, n }: TrailProps) {
  const a = [1, 0.8, 0.5, 0.2][f] ?? 0;
  const s = n % 2 ? 1 : -1;
  return (
    <g opacity={a}>
      <path d={`M ${-7 * s} 1 q ${3 * s} -3.4 ${7 * s} -1.4 q ${5 * s} -0.6 ${4 * s} 2.2 q ${-2 * s} 2.8 ${-6 * s} 1.8 q ${-6 * s} 0.8 ${-5 * s} -2.6 Z`} fill={HONEY} {...LINE} {...lw(1.2)} />
      <circle cx={7 * s} cy={-3 - f} r={[2.4, 3, 3.4, 3.8][f] ?? 3.8} fill={LIGHT} fill-opacity={0.45} stroke={DEEP} {...lw(1)} />
    </g>
  );
}

const shared = { tier: "mythic", description: "Fresh out of the honey jar, and it still drips.", idle: { ms: Array(N).fill(190) }, move: { ms: Array(N).fill(90) }, trail: { ms: [180, 180, 180, 160], w: 28, h: 18, Mark: Splash } } satisfies Partial<RiderDraft>;

/** On the handle, as on a broom. */
export const honeyWand: RiderDraft = {
  ...shared,
  id: "honey-wand",
  name: "Honey Wand",
  frame: [-14, -8, 132, 110],
  pose: pose,
  Back: Back,
  Front: Front,
  views: { front: views([14, -8, 72, 110], endPose, EndShadow, EndRing), back: views([14, -8, 72, 110], endPose, EndBack, EndHandle) },
};
