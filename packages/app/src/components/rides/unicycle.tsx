// Bramble's second ride (Eric, Dec 30: "let's give him 2, an even rarer unicycle"): the circus unicycle he rides himself
// (characters/bramble-circus.ts). The rides' kit (./kit.ts); its id is the item's (crates.ts).
import type { ComponentChildren } from "preact";
import type { RiderDraft, RiderPose, RiderProps, RiderViewDraft, TrailProps } from "./kit.ts";
import { Region, LINE, lw, lighten } from "../item-paint.tsx";

/* The rim, the fork and the saddle are the item's color; the brass, the cream tire and the teal ribbons are always the circus's. */

const TAU = Math.PI * 2;
const IDLE_N = 12;
const MOVE_N = 8;
const CREAM = "#fff8e6";
const CREAM_D = "#d9c49a";
const BRASS = "#ffc94a";
const BRASS_D = "#c98a18";
const SHINE = "#fff0b0";
const TEAL = "#1f9c8c";
const TEAL_L = "#66d6bf";
const STEEL = "#c5cbdb";
const RUBBER = "#33363f";

const GROUND = 98;
/** The wheel: its tire's radius, its hub's height, its cranks' length. */
const R = 25;
const HUB = GROUND - R;
const CRANK = 11.5;
/** The pawn's foot on the saddle (it sinks a little behind the saddle's near edge). */
const SEAT = 38;

interface S {
  /** How far the wheel has rolled under it (units), and its turn (degrees). */
  x: number;
  roll: number;
  /** The fork, the saddle and the pawn, leaning about the hub (degrees). */
  lean: number;
  /** The ribbons' wave (a turn), and how far they're blown back (0 hanging, 1 flying). */
  wave: number;
  blown: number;
}

function state(anim: "idle" | "move", f: number): S {
  if (anim === "move") {
    const a = (TAU * f) / MOVE_N;
    return { x: 0, roll: (360 * f) / MOVE_N, lean: 5 + 0.8 * Math.sin(a), wave: a, blown: 1 };
  }
  // Keeping its balance: the wheel rolls back and forth under the pawn, which leans the other way; one sway is bigger than the other.
  const a = (TAU * f) / IDLE_N;
  const sway = Math.sin(a) + 0.45 * Math.sin(2 * a + 0.6) - 0.254;
  return { x: 4.2 * sway, roll: ((4.2 * sway) / R) * (360 / TAU), lean: -4.6 * sway, wave: a, blown: 0 };
}

const at = (deg: number, r: number, cx = 50, cy = HUB): [number, number] => [cx + r * Math.cos((deg * Math.PI) / 180), cy + r * Math.sin((deg * Math.PI) / 180)];
const pt = ([x, y]: readonly [number, number]) => `${x.toFixed(2)} ${y.toFixed(2)}`;
const circle = (r: number, cx = 50, cy = HUB) => `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`;
/** A ring, its hole wound the other way. */
const hoop = (r: number, inner: number) => `${circle(r)} M 50 ${HUB - inner} A ${inner} ${inner} 0 1 0 50.01 ${HUB - inner} Z`;

const starPath = (cx: number, cy: number, r: number, turn = -90) =>
  `M ${Array.from({ length: 10 }, (_, i) => pt(at(turn + i * 36, i % 2 ? r * 0.48 : r, cx, cy))).join(" L ")} Z`;

function Shadow({ x, rx }: { x: number; rx: number }) {
  return <ellipse cx={x} cy={GROUND + 0.6} rx={rx} ry={2.6} fill="#1d1d1f" opacity={0.25} />;
}

/** A line with a dark edge: a crank, an arm. */
function Rod({ d, w, color }: { d: string; w: number; color: string }) {
  return (
    <g fill="none">
      <path d={d} {...LINE} {...lw(w + 2.8)} />
      <path d={d} stroke={color} stroke-linecap="round" stroke-linejoin="round" {...lw(w)} />
    </g>
  );
}

/** A crank and its pedal, `deg` round from pointing forward; the pedal stays level. */
function Pedal({ deg, far = false }: { deg: number; far?: boolean }) {
  const [x, y] = at(deg, CRANK);
  return (
    <g>
      <Rod d={`M 50 ${HUB} L ${pt([x, y])}`} w={2.8} color={far ? "#7d8399" : STEEL} />
      <rect x={x - 6} y={y - 2.4} width={12} height={4.8} rx={1.6} fill={far ? "#14716a" : TEAL} {...LINE} {...lw(2)} />
      {!far && <path d={`M ${x - 3.6} ${y - 0.7} h 7.2`} stroke={TEAL_L} stroke-linecap="round" {...lw(1.4)} />}
    </g>
  );
}

const NEAR = -30;

/** The wheel: a cream tire, the rim with its brass bulbs, spokes, and a brass star at its hub, all turned by `roll`. */
function Wheel({ p, roll, fast }: { p: RiderProps["p"]; roll: number; fast: boolean }) {
  return (
    <g>
      <path d={hoop(R, R - 6)} fill={CREAM} fill-rule="evenodd" {...LINE} {...lw(2.8)} />
      <path d={`M ${pt(at(62, R - 2.1))} A ${R - 2.1} ${R - 2.1} 0 0 1 ${pt(at(172, R - 2.1))}`} fill="none" stroke={CREAM_D} stroke-linecap="round" {...lw(2.2)} />
      <g stroke-linecap="round" fill="none">
        {[0, 60, 120].map((d) => (
          <path key={d} d={`M ${pt(at(roll + d, R - 9))} L ${pt(at(roll + d + 180, R - 9))}`} {...LINE} {...lw(3)} />
        ))}
        {[0, 60, 120].map((d) => (
          <path key={d} d={`M ${pt(at(roll + d, R - 9))} L ${pt(at(roll + d + 180, R - 9))}`} stroke={STEEL} {...lw(1.3)} />
        ))}
        {/* Rolling fast: the spokes leave a streak behind them. */}
        {fast &&
          [0, 120, 240].map((d) => <path key={d} d={`M ${pt(at(roll + d - 34, 12.6))} A 12.6 12.6 0 0 1 ${pt(at(roll + d - 6, 12.6))}`} stroke="#fff" stroke-opacity={0.75} {...lw(1.8)} />)}
      </g>
      <Region p={p} name="rim" d={[hoop(R - 5.2, R - 10.6)]} line={2.4} />
      {Array.from({ length: 6 }, (_, i) => at(roll + 30 + i * 60, R - 7.9)).map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={1.75} fill={i ? BRASS : "#fff"} {...LINE} {...lw(1.1)} />
      ))}
    </g>
  );
}

/** Three ribbons tied at (x, y), hanging and swaying, or streaming out behind. */
function Ribbons({ x, y, s, spread = 0 }: { x: number; y: number; s: S; spread?: number }) {
  const ribbon = (i: number) => {
    const w = 2.2 * Math.sin(s.wave - i * 1.3);
    const [dx, dy] = s.blown ? [-19 - i * 1.5, 1 + i * 5.5] : [spread ? (i - 1) * spread : -7 + i * 3.4, 17 + (i % 2) * 5];
    const [mx, my] = [x + dx * 0.5 + (s.blown ? 0 : w), y + dy * 0.5 + (s.blown ? w * 1.7 : 0)];
    const [ex, ey] = [x + dx - (s.blown ? 0 : w * 0.8), y + dy - (s.blown ? w * 1.4 : 0)];
    return `M ${pt([x, y])} Q ${pt([mx, my])} ${pt([ex, ey])}`;
  };
  return (
    <g>
      {[TEAL, BRASS, TEAL_L].map((c, i) => (
        <Rod key={c} d={ribbon(i)} w={2.7} color={c} />
      ))}
    </g>
  );
}

/** A brass clown's horn: its black rubber bulb behind, its bell to the front. */
function Horn({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(-12)`}>
      <ellipse cx={-6.4} cy={0} rx={5} ry={4.3} fill={RUBBER} {...LINE} {...lw(2)} />
      <path d="M -8.4 -1.6 q 1.4 -1.4 3 -1.2" fill="none" stroke="#8a90a2" stroke-linecap="round" {...lw(1.4)} />
      <path d="M -1.8 -1.7 L 3 -2 Q 6.6 -2.6 9 -6.2 L 9 6.2 Q 6.6 2.6 3 2 L -1.8 1.7 Z" fill={BRASS} {...LINE} {...lw(2)} />
      <ellipse cx={9} cy={0} rx={2.1} ry={6.2} fill={BRASS_D} {...LINE} {...lw(1.8)} />
      <path d="M 0.2 -0.5 L 5 -1.1" fill="none" stroke={SHINE} stroke-linecap="round" {...lw(1.4)} />
    </g>
  );
}

/** Round heads along the saddle's foot, as on his. */
const Studs = ({ pts }: { pts: readonly (readonly [number, number])[] }) => (
  <g>
    {pts.map(([x, y]) => (
      <circle key={x} cx={x} cy={y} r={1.6} fill={BRASS} {...LINE} {...lw(1.1)} />
    ))}
  </g>
);

// ---- From the side.

const FAR_EDGE = "M 15 31 Q 17 27 22 29 Q 31 34 50 34 Q 69 34 77 28 Q 83 24 87 28 L 86 40 L 16 40 Z";
const SADDLE = "M 12 30.5 Q 13 25.5 18 27.5 Q 28 36.5 50 36.5 Q 71 36.5 79.5 26 Q 85 21 90 25.5 Q 92 41 76 46 Q 62 49 50 48.5 Q 30 48.5 20 44.5 Q 11 40 12 30.5 Z";
const FORK = `M 44.5 46 L 55.5 46 L 53.2 ${HUB + 1} Q 50 ${HUB + 4} 46.8 ${HUB + 1} Z`;

/** Everything over the hub leans with the pawn. */
const Leaning = ({ s, children }: { s: S; children: ComponentChildren }) => <g transform={`translate(${s.x.toFixed(2)} 0) rotate(${s.lean.toFixed(2)} 50 ${HUB})`}>{children}</g>;

function seated(s: S): RiderPose {
  const a = (s.lean * Math.PI) / 180;
  const h = HUB - SEAT;
  return { dx: 0, dy: 0, pawnX: s.x + h * Math.sin(a), pawnY: HUB - h * Math.cos(a) - 88, pawnTilt: s.lean, cut: 88 };
}
const pose = (anim: "idle" | "move", f: number): RiderPose => ({ ...seated(state(anim, f)), dx: anim === "move" ? (100 * f) / MOVE_N : 0 });

function Back({ p, anim, f }: RiderProps) {
  const s = state(anim, f);
  return (
    <g>
      <Shadow x={50 + s.x} rx={21} />
      <g transform={`translate(${s.x.toFixed(2)} 0)`}>
        <Pedal deg={NEAR + 180 + s.roll} far />
      </g>
      <Leaning s={s}>
        <Ribbons x={15} y={35} s={s} />
        <Region p={p} name="far" d={[FAR_EDGE]} over={<path d={FAR_EDGE} fill="#000" opacity={0.28} />} line={2.6} />
      </Leaning>
    </g>
  );
}

function Front({ p, anim, f }: RiderProps) {
  const s = state(anim, f);
  return (
    <g>
      <g transform={`translate(${s.x.toFixed(2)} 0)`}>
        <Wheel p={p} roll={s.roll} fast={anim === "move"} />
      </g>
      <Leaning s={s}>
        <Region p={p} name="fork" d={[FORK]} line={2.6} />
        <path d={`M 47.6 50 L 48.7 ${HUB - 8}`} stroke={lighten(p.hex, 0.6)} stroke-opacity={0.8} stroke-linecap="round" {...lw(1.7)} />
        <Rod d="M 76 45 L 81 51" w={2.4} color={STEEL} />
        <Horn x={83} y={53} />
        <Region p={p} name="saddle" d={[SADDLE]} />
        <path d="M 17 32.5 Q 27 40.5 46 41" fill="none" stroke={lighten(p.hex, 0.6)} stroke-opacity={0.8} stroke-linecap="round" {...lw(2)} />
        <Studs pts={[[22, 42.2], [31.3, 44.3], [40.6, 45.2], [50, 45.4], [59.4, 45], [68.7, 43.9], [78, 41]]} />
      </Leaning>
      <g transform={`translate(${s.x.toFixed(2)} 0)`}>
        <Pedal deg={NEAR + s.roll} />
        <circle cx={50} cy={HUB} r={5.6} fill={CREAM} {...LINE} {...lw(2)} />
        <path d={starPath(50, HUB, 4.9, s.roll - 90)} fill={BRASS} {...LINE} {...lw(1)} />
      </g>
    </g>
  );
}

// (The saddle as wide as the pawn at the size the game draws a ride, RIDES.defaultScale, so no foot shows past it.)
// ---- From in front and behind: the wheel edge-on between the fork's two legs, a pedal out on each side.

const END_FAR = "M 13.4 32 Q 15.8 27 21.9 29.5 Q 32.9 33.5 50 33.5 Q 67.1 33.5 78.1 29.5 Q 84.2 27 86.6 32 L 84.2 40 L 15.8 40 Z";
const END_SADDLE = "M 10.4 31.5 Q 11.6 26.5 17.7 28.5 Q 29.3 36.5 50 36.5 Q 70.7 36.5 82.3 28.5 Q 88.4 26.5 89.7 31.5 Q 90.3 45 69.5 47.5 Q 50 49.5 30.5 47.5 Q 9.7 45 10.4 31.5 Z";
const END_FORK = `M 37 ${HUB + 3} L 37 53 Q 37 44.5 50 44.5 Q 63 44.5 63 53 L 63 ${HUB + 3} L 57.6 ${HUB + 3} L 57.6 54 Q 57.6 50 50 50 Q 42.4 50 42.4 54 L 42.4 ${HUB + 3} Z`;

/** It wobbles side to side here, about where the wheel stands; its lean from the side doesn't show. */
function endState(anim: "idle" | "move", f: number): S {
  const s = state(anim, f);
  return { ...s, x: 0, lean: anim === "move" ? 1.6 * Math.sin((TAU * f) / MOVE_N) : s.lean * 0.7, blown: 0 };
}
function endPose(anim: "idle" | "move", f: number): RiderPose {
  const { lean } = endState(anim, f);
  const a = (lean * Math.PI) / 180;
  const h = GROUND - SEAT;
  return { dx: 0, dy: 0, pawnX: h * Math.sin(a), pawnY: GROUND - h * Math.cos(a) - 88, pawnTilt: lean, cut: 88 };
}
const Tilted = ({ s, children }: { s: S; children: ComponentChildren }) => <g transform={`rotate(${s.lean.toFixed(2)} 50 ${GROUND})`}>{children}</g>;

/** The tire edge-on, its tread running with the wheel; a pedal each side, one up as the other's down. */
function EndWheel({ s, dir }: { s: S; dir: 1 | -1 }) {
  const step = 9;
  const run = ((((dir * s.roll * R * Math.PI) / 180) % step) + step) % step;
  const turn = ((NEAR + s.roll) * Math.PI) / 180;
  return (
    <g>
      <rect x={43.6} y={GROUND - 2 * R} width={12.8} height={2 * R} rx={6.4} fill={CREAM} {...LINE} {...lw(2.6)} />
      <path d={Array.from({ length: 6 }, (_, i) => GROUND - 2 * R + 1.5 + i * step + run).filter((y) => y > GROUND - 2 * R + 4 && y < GROUND - 5).map((y) => `M 46.4 ${y.toFixed(2)} L 50 ${(y + 2.6).toFixed(2)} L 53.6 ${y.toFixed(2)}`).join(" ")} fill="none" stroke={CREAM_D} stroke-linecap="round" stroke-linejoin="round" {...lw(1.8)} />
      {([-1, 1] as const).map((side) => {
        const y = HUB + side * CRANK * Math.sin(turn);
        return (
          <g key={side}>
            <Rod d={`M ${50 + side * 11} ${HUB} L ${50 + side * 15.5} ${HUB} L ${50 + side * 15.5} ${y.toFixed(2)}`} w={2.6} color={STEEL} />
            <rect x={side > 0 ? 65 : 23} y={y - 2.4} width={12} height={4.8} rx={1.6} fill={TEAL} {...LINE} {...lw(2)} />
          </g>
        );
      })}
    </g>
  );
}

function EndBack({ p, anim, f }: RiderProps) {
  const s = endState(anim, f);
  return (
    <g>
      <Shadow x={50} rx={15} />
      <Tilted s={s}>
        <Region p={p} name="far" d={[END_FAR]} over={<path d={END_FAR} fill="#000" opacity={0.28} />} line={2.6} />
      </Tilted>
    </g>
  );
}

function EndFront({ p, anim, f, view }: RiderProps) {
  const s = endState(anim, f);
  const front = view === "front";
  return (
    <Tilted s={s}>
      <EndWheel s={s} dir={front ? 1 : -1} />
      <Region p={p} name="fork" d={[END_FORK]} line={2.6} />
      {[39.7, 60.3].map((x) => (
        <circle key={x} cx={x} cy={HUB} r={3.6} fill={BRASS} {...LINE} {...lw(1.8)} />
      ))}
      {!front && <Ribbons x={50} y={46} s={s} spread={12} />}
      <Region p={p} name="saddle" d={[END_SADDLE]} />
      <path d="M 16.5 32.8 Q 26.8 39.8 45.1 40.6" fill="none" stroke={lighten(p.hex, 0.6)} stroke-opacity={0.8} stroke-linecap="round" {...lw(2)} />
      <Studs pts={[[20.5, 42.2], [30, 44.4], [39.5, 45.3], [60.5, 45.3], [70, 44.4], [79.5, 42.2]]} />
      {front ? (
        <g>
          <circle cx={50} cy={47.5} r={7} fill={BRASS} {...LINE} {...lw(2.2)} />
          <circle cx={50} cy={47.5} r={3.9} fill={BRASS_D} {...LINE} {...lw(1.6)} />
          <path d="M 45.4 45 A 5.4 5.4 0 0 1 49 42.1" fill="none" stroke={SHINE} stroke-linecap="round" {...lw(1.5)} />
        </g>
      ) : (
        <path d={starPath(50, 45, 5.4)} fill={BRASS} {...LINE} {...lw(1.8)} />
      )}
    </Tilted>
  );
}

// ---- Its trail: confetti, thrown up and settling.

const BITS: readonly (readonly [number, number, number, string])[] = [
  [-10, -2, 25, TEAL], [-4, 4, -40, BRASS], [2, -4, 70, "#e04850"], [8, 2, 15, TEAL_L], [12, -5, -20, CREAM], [-13, 5, 60, "#e04850"],
];
function Confetti({ f, n }: TrailProps) {
  const a = [1, 0.95, 0.7, 0.3][f] ?? 0;
  const out = [0.7, 1, 1.1, 1.15][f] ?? 1.15;
  const up = [5, 3, 0, 0][f] ?? 0;
  const flip = n % 2 ? -1 : 1;
  return (
    <g opacity={a}>
      {BITS.map(([x, y, turn, c], i) => (
        <rect key={i} x={-2.1} y={-1.3} width={4.2} height={2.6} rx={0.5} fill={c} {...LINE} {...lw(0.8)} transform={`translate(${(flip * x * out).toFixed(2)} ${(y - up * (1 + (i % 3) * 0.4)).toFixed(2)}) rotate(${turn + f * 35 + n * 50})`} />
      ))}
    </g>
  );
}

const idle = { ms: Array<number>(IDLE_N).fill(140) };
const move = { ms: Array<number>(MOVE_N).fill(70) };
const end: RiderViewDraft = { frame: [6, -33, 88, 135], idle, move, pose: endPose, Back: EndBack, Front: EndFront };

export const unicycle: RiderDraft = {
  id: "unicycle",
  name: "Circus Unicycle",
  tier: "mythic",
  description: "One wheel, no brakes and a horn. Bramble makes it look easy.",
  frame: [-4, -33, 108, 135],
  idle,
  move,
  pose,
  Back,
  Front,
  views: { front: end, back: end },
  trail: { ms: [150, 150, 170, 170], w: 34, h: 26, Mark: Confetti },
};
