/**
 * The honey bear's board art: the bubble he blows that turns into a honey chess piece, floats over the board, and pops or lands (Dec 27, 2026;
 * played by components/Bramble.tsx; docs/decisions/2026-12-27-bramble-art.md). A square is `HONEY_CELL` of its pixels; the piece stands in the
 * middle of a frame with room round it for its wobble and its drips (`foot`: the square's foot). The board moves it.
 *
 *   honeyBorn  born<Piece> (once): the round bubble the wand let go of wobbles, stretches and takes the piece's shape; its first look is the
 *              bubble the bear's own `blow` lets go of (BLOW_AT, BLOW_SCALE), its last the flight's first.
 *   honeyFly   fly<Piece> (loop): it wobbles slowly, leans and dips, honey gathering under it; a drop falls off once a loop (`drip`).
 *   honeyPop   pop<Piece> (ends empty): it swells, tears at one side (`pop`), the film shrinks back from the tear and drops of honey fall.
 *   honeyLand  land<Piece> (ends empty): it settles onto the square with a squash (`land`: put his real piece on the square, under it),
 *              then the honey runs down off the piece (`run`) to a puddle that soaks away. Drawn over the square's piece.
 */
import { paintBox } from "../bramble-paint.ts";
import { SQUARE, hitAnims } from "./common.ts";
import { HONEY_BOX, HONEY_KEYS, HONEY_PIECES, honeyName, honeyPart, type HoneyLook, type HoneyPiece } from "../bramble-honey.ts";
import { lazyAnim, lazyParts, type Anim, type Character, type Frame, type Layer, type Speck } from "../sprite.ts";

/** A board square's width in the drawing's pixels. */
export const HONEY_CELL = 34;
const M = 12;
const W = HONEY_BOX + 2 * M;
const H = HONEY_BOX + M + 20;
const { parts, add } = lazyParts();

const honey = (l: HoneyLook, dx = 0, dy = 0): Layer => ({ part: (add(honeyName(l), () => honeyPart(l)), honeyName(l)), x: M - 10 + dx, y: M - 10 + dy });
const r2 = (v: number) => Math.round(v * 100) / 100;
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
const inFrame = (s: readonly Speck[]) => s.filter(([x, y]) => x > 0 && y > 0 && x < W - 1 && y < H - 1);
/** A drop of honey (square pixels, its top left). */
const drop = (x: number, y: number, small = false): Speck[] => {
  const [X, Y] = [M + Math.round(x), M + Math.round(y)];
  return small ? [[X, Y, "4"], [X, Y + 1, "2"]] : [[X, Y, "5"], [X + 1, Y, "4"], [X - 1, Y + 1, "4"], [X, Y + 1, "6"], [X + 1, Y + 1, "3"], [X, Y + 2, "3"], [X + 1, Y + 2, "2"]];
};

/** Its honey's drips as they grow under it, for each eighth of its flight. */
const HANGS: readonly (readonly (readonly [number, number])[])[] = [
  [[-6, 1], [0, 3], [5, 1]], [[-6, 1], [0, 4], [5, 1]], [[-6, 1], [0, 5], [5, 2]], [[-6, 2], [0, 6], [5, 2]],
  [[-6, 2], [0, 1], [5, 2]], [[-6, 2], [0, 1], [5, 3]], [[-6, 2], [0, 2], [5, 1]], [[-6, 1], [0, 2], [5, 1]],
];
const FLY_FRAMES = 16;
function fly(piece: HoneyPiece): Anim {
  return {
    loop: true,
    frames: Array.from({ length: FLY_FRAMES }, (_, i): Frame => {
      const t = (i / FLY_FRAMES) * Math.PI * 2;
      const wide = r2(0.075 * Math.sin(t * 2));
      const look: HoneyLook = { piece, wide, tall: r2(-wide), lean: r2(2 * Math.sin(t)), drips: HANGS[i >> 1]! };
      const fall = i - 8;
      const specks = fall >= 0 && fall < 5 ? inFrame(drop(16, 34 + fall * fall * 0.9, fall > 2)) : [];
      return { ms: 110, layers: [honey(look)], ...(specks.length ? { specks } : {}), ...(fall === 0 ? { cue: "drip" } : {}) };
    }),
  };
}

/** How it takes its shape: how far, wider, taller, leaning. */
const BIRTH: readonly (readonly [shaped: number, wide: number, tall: number, lean: number])[] = [
  [0, 0.1, -0.1, 0], [0, -0.12, 0.14, 1], [0, 0.12, -0.1, -1], [0.12, -0.1, 0.12, 1], [0.25, 0.1, -0.06, 2], [0.4, -0.04, 0.12, 1],
  [0.55, 0.08, -0.05, -1], [0.7, -0.08, 0.12, -1], [0.85, 0.1, -0.08, 0], [1, -0.08, 0.1, 1],
];
/** The queen's crown is held in as she takes her last shape: any wider, it crosses the board's edge as she leaves his breath on a large computer window. */
const heldIn = (l: HoneyLook): HoneyLook => (l.piece === "queen" && (l.shaped ?? 1) > 0.8 ? { ...l, wide: Math.min(l.wide ?? 0, -0.1), lean: 0 } : l);
const born = (piece: HoneyPiece): Anim => ({
  loop: false,
  frames: [
    ...BIRTH.map(([shaped, wide, tall, lean], i): Frame => ({
      ms: 90,
      layers: [honey(shaped ? heldIn({ piece, shaped, wide, tall, lean, drips: shaped > 0.6 ? [[0, 2]] : [] }) : { wide, tall, lean })],
      ...(i === 0 ? { cue: "born" } : {}),
    })),
    // (Then as it bobs.)
    { ms: 90, layers: [honey(heldIn({ piece, wide: 0, tall: 0, lean: 0, drips: HANGS[0]! }))] },
  ],
});

/** Drops thrown out as it bursts, `i` frames after, falling. */
function thrown(i: number): Speck[] {
  const out: Speck[] = [];
  for (let j = 0; j < 11; j++) {
    const a = (j / 11) * Math.PI * 2 + 0.3 * (j % 3);
    const v = 2.3 + ((j * 5) % 4) * 0.45;
    const t = i + 1;
    const [x, y] = [16 + Math.cos(a) * (6 + v * t), 15 + Math.sin(a) * (7 + v * t) + 0.42 * t * t];
    if (i < 4 + (j % 4)) out.push(...drop(x, y, i > 2 || j % 3 === 0));
  }
  return inFrame(out);
}
const pop = (piece: HoneyPiece): Anim => ({
  loop: false,
  frames: [
    { ms: 80, layers: [honey({ piece, wide: 0.12, tall: 0.02, drips: [[0, 3]] })] },
    { ms: 70, layers: [honey({ piece, wide: 0.18, tall: 0.1, drips: [[0, 3]] })] },
    { ms: 50, layers: [honey({ piece, wide: 0.16, tall: 0.08, burst: [21, 9, 6] })], cue: "pop", specks: thrown(0) },
    { ms: 50, layers: [honey({ piece, wide: 0.06, tall: 0.02, burst: [21, 9, 13] })], specks: thrown(1) },
    { ms: 60, layers: [honey({ piece, wide: 0, tall: -0.08, burst: [21, 9, 19] })], specks: thrown(2) },
    ...[3, 4, 5, 6].map((i): Frame => ({ ms: 60, layers: [], specks: thrown(i) })),
    { ms: 40, layers: [] },
  ],
});

/** The honey on the square under the piece, `r` px across each way. */
function puddle(r: number): Layer {
  const name = `puddle:${r}`;
  add(name, () => paintBox([0, 0, W, 8], (p) => {
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < W; x++) {
        const e = ((x + 0.5 - W / 2) / (r + 1.2 * Math.sin(x * 0.9))) ** 2 + ((y + 0.5 - 4) / Math.min(3.6, 1 + r * 0.2)) ** 2;
        if (e <= 1) p.dot(x, y, e > 0.68 ? (y < 4 ? "3" : "1") : y < 3 && x < W / 2 ? "5" : e > 0.4 ? "3" : "4");
      }
  }, false));
  return { part: name, x: 0, y: M + 23 };
}
const land = (piece: HoneyPiece): Anim => ({
  loop: false,
  frames: [
    { ms: 80, layers: [honey({ piece, tall: 0.08, wide: -0.06, drips: [[0, 1]] }, 0, -4)] },
    { ms: 80, layers: [honey({ piece, tall: 0.06, wide: -0.04 }, 0, -1)] },
    { ms: 90, layers: [puddle(9), honey({ piece, tall: -0.2, wide: 0.2 })], cue: "land" },
    { ms: 80, layers: [puddle(11), honey({ piece, tall: 0.1, wide: -0.06 })] },
    { ms: 80, layers: [puddle(11), honey({ piece, tall: -0.05, wide: 0.06 })] },
    { ms: 110, layers: [puddle(12), honey({ piece, melted: 4 })], cue: "run" },
    { ms: 90, layers: [puddle(12), honey({ piece, melted: 8 })] },
    { ms: 90, layers: [puddle(13), honey({ piece, melted: 12 })] },
    { ms: 90, layers: [puddle(14), honey({ piece, wide: 0.05, melted: 16 })] },
    { ms: 90, layers: [puddle(14), honey({ piece, wide: 0.08, melted: 20 })] },
    { ms: 100, layers: [puddle(14)] },
    { ms: 110, layers: [puddle(12)] },
    { ms: 110, layers: [puddle(9)] },
    { ms: 110, layers: [puddle(5)] },
    { ms: 40, layers: [] },
  ],
});

const sprite = (id: string, name: string, make: (p: HoneyPiece) => Anim): Character => ({
  id,
  name: id,
  w: W,
  h: H,
  // (3 px under its base: the board's own pieces stand that far over their square's foot.)
  foot: [M + HONEY_BOX / 2, M + 31],
  palette: { k: "#5e2c04", ...HONEY_KEYS },
  parts,
  anims: Object.fromEntries(HONEY_PIECES.map((p) => [`${name}${cap(p)}`, lazyAnim(() => make(p))])),
});

export const HONEY_BORN = sprite("honeyBorn", "born", born);
export const HONEY_FLY = sprite("honeyFly", "fly", fly);
export const HONEY_POP = sprite("honeyPop", "pop", pop);
export const HONEY_LAND = sprite("honeyLand", "land", land);

/** His attack's hit on a king's square (`hit<H|L><L|R>`): a splat of honey, thrown off in strings. */
export const HONEY_HIT: Character = {
  id: "honeyHit",
  name: "honeyHit",
  w: SQUARE,
  h: SQUARE,
  foot: [SQUARE / 2, SQUARE],
  palette: { k: "#5e2c04", ...HONEY_KEYS },
  parts: {},
  anims: hitAnims([["H", 9], ["L", 15]], (y, step): Speck[] => {
    if (step === 0) {
      const out: Speck[] = [];
      for (let j = -5; j <= 5; j++)
        for (let i = -5; i <= 6; i++) {
          const r = 3.1 + 1.6 * Math.sin(Math.atan2(j, i) * 5 + 1);
          const d = Math.hypot(i, j);
          if (d <= r) out.push([9 + i, y + j, d > r - 1.1 ? (i + j > 0 ? "1" : "2") : i < 0 && j < 0 ? "5" : i + j > 2 ? "3" : "4"]);
        }
      return out;
    }
    const far = step === 1 ? 6 : 8;
    return [0, 1, 2, 3, 4, 5].flatMap((i): Speck[] => {
      const a = i * 1.05 + 0.3;
      const [X, Y] = [Math.round(9 + Math.cos(a) * far * 0.8), Math.round(y + Math.sin(a) * far * 0.8 + step)];
      return [[X, Y, "4"], [X + 1, Y, "3"], ...(step === 1 ? [[X, Y + 1, "2"] as const] : [])];
    }).filter(([x, v]) => x > 0 && v > 0 && x < SQUARE - 1 && v < SQUARE - 1);
  }),
};
