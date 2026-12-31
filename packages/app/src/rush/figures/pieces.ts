/**
 * The thirteen pieces, each built from solids (solid.ts) for a pose (pose.ts). The ground is z 0, it faces +y, and a square of the board is
 * `ART` pixels, so a pawn is about two thirds of a square across and the king stands a little over one tall.
 */
import type { PieceId } from "../../../../chess/src/rush/types.ts";
import type { Pose } from "./pose.ts";
import { Build, chain, move, nod, roll, size, spin, turnedBy, type Paint, type Place, type V3 } from "./solid.ts";

export type Drawn = PieceId | "tiny";
/** A square of the board, in the drawing's pixels. */
export const ART = 40;

const BODY: Paint = { ramp: "abcde" };
const METAL: Paint = { ramp: "fghi" };
const CLOTH: Paint = { ramp: "lmno" };
const STEEL: Paint = { ramp: "12345" };
/** Steel of its side: bright or gunmetal. */
const OWN: Paint = { ramp: "vwxyz" };
const GOLD: Paint = { ramp: "67890" };
const WOOD: Paint = { ramp: "ABCDF" };
const RED: Paint = { ramp: "RSTU" };
const CHALK: Paint = { ramp: "VWXY" };
const INK: Paint = { ramp: "k112" };

const SHUT = ["P..P..P..P", ".PP....PP."];
/** Heavy lids: nearly out of wind. */
const HALF = ["kkk....kkk", "PPP....PPP", ".PP....PP."];
const HURT = ["PP......PP", "..PP..PP..", "PP......PP"];
/** A face on a round head at `at` (its middle), `r` across: eyes by the pose. */
function face(b: Build, at: V3, r: number, p: Pose, open: readonly string[], low = 0): void {
  const rows = p.eyes === "shut" ? SHUT : p.eyes === "hurt" ? HURT : p.eyes === "half" ? HALF : open;
  b.stamp([at[0], at[1] + r * 0.97, at[2] + low], [0, 1, 0], rows);
}
const KEEN = ["kk......kk", ".kkk..kkk.", ".PPE..PPE.", ".PPP..PPP.", ".PPP..PPP.", "..P....P.."];
const SMUG = ["kkkk..kkkk", ".PPE..PPE.", ".PPP..PPP."];

/** The whole body over its feet: up, squashed, nodding and leaning as the pose says. */
const bodyOf = (p: Pose, foot = 5): Place => chain(move(0, 0, p.up + foot), roll(p.name === "going" ? 0 : p.roll), nod(p.nod), size(2 - p.tall, 2 - p.tall, p.tall), move(0, 0, -foot));
/** How far into its war pose it is, 0 to 1. */
const proud = (p: Pose): number => Math.max(0, p.cry);
/** Between two spots, `u` of the way. */
const part = (a: V3, b: V3, u: number): V3 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
/** Fallen over: the whole piece, feet and all. */
const falling = (p: Pose): Place => (p.name === "going" ? chain(move(p.roll * -0.17, 0, p.roll * 0.1), roll(p.roll)) : move(0, 0, 0));

function boots(b: Build, p: Pose, wide: number, r: V3, paint: Paint = CLOTH): void {
  b.ball("bootL", [-wide, 1 + p.left[0], r[2] + p.left[1]], r, paint);
  b.ball("bootR", [wide, 1 + p.right[0], r[2] + p.right[1]], r, paint);
}
/** Two arms from the shoulders with mitts at their ends. */
function arms(b: Build, p: Pose, x: number, z: number, long: number, r: number, sleeve: Paint, mitt: Paint): void {
  for (const [side, at, g] of [[-1, p.handL, "armL"], [1, p.handR, "armR"]] as const) {
    const to: V3 = [side * (x + 2.6), 2 + at[0] * 1.2, z - long + at[1]];
    b.limb(g, [side * x, 0, z], to, r, r * 0.9, sleeve);
    b.ball(`${g}m`, to, r * 1.45, mitt);
  }
}

const PAWN = turnedBy([[4, 9.6], [6.5, 9.9], [8, 8.6], [11, 6.8], [15, 5.6], [18, 5.4]]);

/** The hand, reaching down from one side: a finger and its thumb on a friend's key (which is at 0, 0, 0), turning over with it. */
function cranking(b: Build, p: Pose): void {
  b.in(chain(roll(p.roll), nod(-6)), () => {
    for (const x of [-1, 1]) {
      b.limb(`finger${x}`, [x * 5.6, 0, 16], [x * 7, 0, 7], 3.3, 3.1, BODY);
      b.limb(`finger${x}`, [x * 7, 0, 7], [x * 4.6, 0, 0], 3.1, 2.7, BODY);
    }
    b.ball("palm", [0, 0, 20], [9.6, 6, 8], BODY);
    for (const x of [-4, 0, 4]) b.limb(`seam${x}`, [x, -5.6, 17.6], [x, -5, 23.4], 0.55, 0.55, { ramp: "aab" });
    b.lathe("cuff", [0, 0, 0], turnedBy([[25, 6.6], [28, 8.6], [32, 9.2], [34, 8.8]]), CLOTH);
    b.lathe("rim", [0, 0, 0], [[25.6, 7.6], [27.4, 8.6]], METAL);
    b.lathe("wrist", [0, 0, 0], [[33.6, 6], [34.6, 6]], INK);
    b.ball("link", [9, 0, 30.4], 1.9, GOLD);
    // (Its own key would only hide the one it turns.)
  });
}

const MAKE: Record<Drawn, (b: Build, p: Pose) => void> = {
  pawn: (b, p) => {
    boots(b, p, 4.8, [3.7, 5.2, 3.2]);
    b.in(bodyOf(p), () => {
      b.lathe("body", [0, 0, 0], PAWN, BODY);
      b.lathe("hoop", [0, 0, 0], [[7.4, 9.2], [9, 8.5]], METAL);
      // (Sent, he punches the air.)
      arms(b, { ...p, handR: [p.handR[0], p.handR[1] + proud(p) * 16] }, 6.6, 15.5, 5, 2, BODY, CLOTH);
      b.lathe("scarf", [0, 0, 0], turnedBy([[16.4, 6.6], [18, 7.9], [19.8, 6.4]]), CLOTH);
      b.ball("head", [0, 0, 26.6], 8.6, BODY);
      face(b, [0, 0, 26.6], 8.6, p, KEEN, 0.6);
      b.keyAt([0, -7, 14]);
    });
  },
  tiny: (b, p) => {
    boots(b, p, 3.1, [2.5, 3.4, 2.1]);
    b.in(chain(bodyOf(p, 3)), () => {
      b.lathe("body", [0, 0, 0], turnedBy([[2.6, 5.8], [4.4, 6], [7, 4.4], [10, 3.6]]), BODY);
      b.lathe("scarf", [0, 0, 0], [[9.4, 4.6], [11, 4.4]], CLOTH);
      b.ball("head", [0, 0, 16], 6, BODY);
      face(b, [0, 0, 16], 6, p, ["PE..PE", "PP..PP", "PP..PP"]);
      b.keyAt([0, -4.5, 8]);
    });
  },
  passer: (b, p) => {
    const run = p.name === "walk" ? 1.8 : 1;
    boots(b, { ...p, left: [p.left[0] * run, p.left[1] * run], right: [p.right[0] * run, p.right[1] * run] }, 3.6, [2.9, 5, 2.7], RED);
    b.in(chain(bodyOf(p), nod(p.name === "walk" ? 13 : proud(p) * 34)), () => {
      b.lathe("body", [0, 0, 0], turnedBy([[4, 6.6], [6, 7], [9, 5.6], [14, 4.5], [18, 4.6]]), BODY);
      // The sash of a pawn nobody can stop.
      b.lathe("sash", [0, 0, 0], [[9, 6.2], [12.5, 5.4]], CLOTH);
      arms(b, { ...p, handL: [p.handL[0] * 1.7 - proud(p) * 8, 3 + p.handL[1]], handR: [p.handR[0] * 1.7 - proud(p) * 8, 3 + p.handR[1]] }, 5, 15.5, 4, 1.6, BODY, CHALK);
      b.ball("head", [0, 0, 24.6], [7, 7.4, 7.6], BODY);
      b.lathe("band", [0, 0, 24.6], [[2, 7.5], [4.8, 6.4]], RED, nod(-6));
      for (const s of [-1, 1]) {
        const w = p.sway * 2.5 * s;
        b.limb(`tail${s}`, [s, -7, 27.5], [s * 3 + w, -13, 29 + w], 1.5, 1.7, RED);
        b.limb(`tail${s}`, [s * 3 + w, -13, 29 + w], [s * 4 - w, -19, 27 - w], 1.7, 0.9, RED);
      }
      face(b, [0, 0, 24], 7.2, p, [".PE..PE.", ".PP..PP.", ".PP..PP.", ".PP..PP."], -0.6);
      b.keyAt([0, -5.4, 12]);
    });
  },
  knight: (b, p) => {
    const j = p.name === "act" ? Math.sin(p.at * Math.PI) : 0;
    const gallop = p.name === "walk" ? Math.abs(Math.sin(p.at * Math.PI * 2)) * 3 : 0;
    // Sent, he rears up: his head is seen from the side, so he goes up the way it looks.
    const rear = proud(p);
    for (const [x, y, f] of [[-5, 5, p.left], [5, 5, p.right], [-5, -5, p.right], [5, -5, p.left]] as const) {
      if (rear && x > 0) {
        const [knee, hoof] = [part([5, y, 8], [13, y, 17 + y * 0.4], rear), part([5, y, 3], [15, y, 9 + y * 0.5], rear)];
        b.limb(`leg${x}${y}`, [4, y * 0.8, 10 + 5 * rear], knee, 2.5, 2.3, BODY);
        b.limb(`leg${x}${y}`, knee, hoof, 2.3, 2.2, BODY);
        b.ball(`hoof${x}${y}`, hoof, 3, METAL);
        continue;
      }
      b.limb(`leg${x}${y}`, [x, y * 0.8, 9 + gallop + j * 6], [x * (1 + j * 0.3), y * (1 + j * 0.7) + f[0] * 0.8, 3 + f[1] + gallop * 0.6 + j * 8], 2.5, 2.2, BODY);
      b.lathe(`hoof${x}${y}`, [x * (1 + j * 0.3), y * (1 + j * 0.7) + f[0] * 0.8, f[1] + gallop * 0.6 + j * 8], [[0, 3.1], [3, 2.5]], METAL);
    }
    b.in(chain(move(0, 0, gallop + j * 6), bodyOf(p, 8), nod(j * -10), roll(rear * -24)), () => {
      b.lathe("body", [0, 0, 0], turnedBy([[7, 8.4], [9, 9.6], [12, 9.2], [15.5, 7]]), BODY);
      b.lathe("cloth", [0, 0, 0], turnedBy([[12.4, 9.3], [14.5, 8.6], [16.4, 6.6]]), CLOTH);
      // His head, cut from one board, looking across as a knight on a chessboard does.
      b.in(spin(-24), () => {
        const neck = [[-7, 14], [6, 14], [5.5, 19], [4, 22], [8, 21.5], [12, 23], [13.5, 26], [12, 29.5], [6.5, 33.5], [3.5, 36.5], [2.5, 40.5], [0, 37.5], [-4, 35.5], [-7.5, 31], [-9, 25], [-8.6, 19]] as const;
        b.cut("head", [0, 0, 0], neck, 4, BODY, 3.4);
        for (const [x, z, r] of [[-1, 37, 2.6], [-4.5, 35.5, 3], [-7.5, 32, 3.2], [-9.2, 27.5, 3.2], [-9.4, 22.5, 3], [-8.6, 18, 2.6]] as const) b.ball("mane", [x - 0.6 - p.sway * 0.4, 0, z], [r, 2.6, r], CLOTH);
        for (const s of [1, -1]) {
          b.stamp([4.6, s * 4.2, 30.4], [0, s, 0], p.eyes === "open" ? ["PE", "PP", "PP"] : p.eyes === "half" ? ["kkk", "PP."] : p.eyes === "shut" ? ["PPP"] : ["P.P", ".P.", "P.P"]);
          b.stamp([11, s * 4.2, 26.6], [0, s, 0], ["k"]);
          // The bridle.
          b.limb("bridle", [8.3, s * 4.1, 22.4], [8.8, s * 4.1, 31], 0.8, 0.8, METAL);
          b.limb("bridle", [8.6, s * 4.1, 27], [-3, s * 4.1, 28.5], 0.7, 0.7, METAL);
        }
      });
      b.keyAt([0, -9, 13]);
    });
  },
  bishop: (b, p) => {
    b.in(chain(bodyOf(p, 2), move(0, 0, 0)), () => {
      // His robe hides his feet, so he seems to glide; its hem swings.
      b.lathe("robe", [p.sway * 0.8, 0, 0], turnedBy([[1, 10.2], [4, 9.6], [10, 7.4], [17, 5.8], [21, 5.4]]), BODY);
      b.lathe("hem", [p.sway * 0.8, 0, 0], [[0.8, 10.4], [3.8, 9.9]], CLOTH);
      b.cut("stole", [0, 6.8, 0], [[-3.4, 4.5], [-0.9, 4.5], [-0.6, 19], [-3, 19]], 1, METAL, 1, nod(-14));
      b.cut("stole", [0, 6.8, 0], [[3.4, 4.5], [0.9, 4.5], [0.6, 19], [3, 19]], 1, METAL, 1, nod(-14));
      arms(b, { ...p, handL: [p.handL[0], p.handL[1] + proud(p) * 14] }, 5.6, 18.5, 5.4, 2.3, BODY, CHALK);
      b.lathe("cape", [0, 0, 0], turnedBy([[15, 7.8], [17.5, 7.4], [20, 5]]), CLOTH);
      b.ball("head", [0, 0, 28], 7, BODY);
      face(b, [0, 0, 28], 7, p, [".PE..PE.", ".PP..PP.", ".PP..PP."], -0.6);
      // The miter with its slit.
      b.lathe("miter", [0, 0, 31], turnedBy([[0.4, 7], [4, 7.7], [8, 6.9], [12, 4.2], [15, 0.6]]), { ramp: "abcde", bias: 0.05, spots: (x, y, z) => (Math.abs(x - (z - 6.5) * 0.65) < 1.1 && z > 3.2 && Math.abs(y) > 0 ? "lm" : null) });
      b.lathe("band", [0, 0, 30.8], [[0, 7.4], [2.6, 7.9]], METAL);
      b.ball("top", [0, 0, 47], 1.9, METAL);
      b.keyAt([0, -6.6, 15]);
    });
    // His staff, in his left hand.
    b.in(bodyOf(p, 2), () => {
      const [x, y, top] = [10.6, 5 + p.handR[0], 34 + proud(p) * 9];
      b.limb("staff", [x, y, 4 + Math.max(0, p.handR[1])], [x, y, top], 1, 1, METAL);
      let was: V3 = [x, y, top];
      for (let i = 1; i <= 7; i++) {
        const a = (i / 7) * Math.PI * 1.45;
        const to: V3 = [x + 3.4 - 3.4 * Math.cos(a), y, top + 3.6 * Math.sin(a)];
        b.limb("staff", was, to, 1, 1, METAL);
        was = to;
      }
    });
  },
  rook: (b, p) => {
    const stamp = p.name === "walk" ? 0.75 : 1;
    boots(b, { ...p, left: [p.left[0] * stamp, p.left[1]], right: [p.right[0] * stamp, p.right[1]] }, 7.4, [5.6, 6.8, 4.4], { ramp: "12345", bias: -0.08 });
    const stone: Paint = { ramp: "abcde", spots: (x, y, z) => { const row = Math.floor(z / 5.2); const round = (Math.atan2(y, x) / Math.PI) * 6 + (row % 2) * 0.5; const crack = z / 5.2 - row < 0.16 || round - Math.floor(round) < 0.075; return crack ? "aab" : null; } };
    b.in(chain(bodyOf(p, 8)), () => {
      b.lathe("tower", [0, 0, 0], turnedBy([[6, 14], [9, 13.6], [16, 12], [28, 11.4], [30, 11.6]]), stone);
      b.lathe("belt", [0, 0, 0], [[11, 13.9], [14.4, 13.2]], METAL);
      b.box("buckle", [0, 13, 12.6], [2.6, 1.4, 2.6], GOLD);
      for (const [s, h] of [[-1, p.handL], [1, p.handR]] as const) {
        const to = part([s * 17, 3 + h[0] * 1.3, 13 + h[1]], [s * 19, 5, 34], proud(p));
        b.limb(`arm${s}`, [s * 12, 0, 23], to, 3.4, 3.6, BODY);
        b.ball(`fist${s}`, to, 5, STEEL);
      }
      b.lathe("crown", [0, 0, 0], turnedBy([[28.6, 11.8], [31, 14], [35, 14.2]], 3), BODY);
      for (let i = 0; i < 8; i++) {
        const a = ((i + 0.5) / 8) * Math.PI * 2;
        b.box("crown", [Math.cos(a) * 11.6, Math.sin(a) * 11.6, 37], [2.8, 3.4, 3], BODY, spin((a * 180) / Math.PI));
      }
      b.lathe("roof", [0, 0, 0], [[34.8, 9.4], [35.4, 9.4]], { ramp: "ab", bias: -0.3 });
      b.stamp([0, 11.7, 23.4], [0, 1, 0], p.eyes === "open" ? ["kk......kk", "kkkk..kkkk", "kkPE..EPkk", ".kPP..PPk.", ".kkk..kkk."] : p.eyes === "half" ? ["kkkk..kkkk", "kkkk..kkkk", ".kPP..PPk."] : p.eyes === "shut" ? ["kkkk..kkkk", ".PP....PP."] : ["PP......PP", "..PP..PP..", "PP......PP"]);
      b.stamp([0, 12, 17.6], [0, 1, 0], ["kkkkkkkk", "k3k33k3k"]);
      b.keyAt([0, -12.6, 20]);
    });
  },
  queen: (b, p) => {
    const swing = p.name === "act" ? Math.sin(p.at * Math.PI * 1.2) : 0;
    b.in(chain(bodyOf(p, 2), spin(swing * 30)), () => {
      b.lathe("gown", [p.sway * 0.9, 0, 0], turnedBy([[0.6, 12.6], [3, 12.2], [9, 9.2], [15, 6.2], [19, 5]]), { ramp: "lmno", spots: (x, y, z) => (y > 0 && Math.abs(x) < 1.5 + (19 - z) * 0.32 ? "abcde" : null) });
      b.lathe("hem", [p.sway * 0.9, 0, 0], [[0.4, 12.9], [2.6, 12.4]], METAL);
      b.lathe("bodice", [0, 0, 0], turnedBy([[17, 5.3], [20, 5.6], [24, 6.4], [26, 4.4]]), BODY);
      b.lathe("belt", [0, 0, 0], [[17, 5.9], [19, 5.9]], METAL);
      // The high collar behind her head.
      b.cut("collar", [0, -3.6, 22], [[-4, 0], [4, 0], [10.6, 8], [8, 14], [4, 9], [-4, 9], [-8, 14], [-10.6, 8]], 1.1, CLOTH, 2, nod(-12));
      // (Sent, she lifts her scepter over the board.)
      const hit = part([11 + swing * 3, 4 + p.handR[0] + swing * 9, 19 + p.handR[1] + swing * 2], [15, 5, 33], proud(p));
      b.limb("armL", [-5.6, 0, 23.4], [-9.4, 2.5 + p.handL[0], 16.5 + p.handL[1]], 2, 1.7, BODY);
      b.ball("handL", [-9.4, 2.5 + p.handL[0], 16.5 + p.handL[1]], 2.4, CHALK);
      b.limb("armR", [5.6, 0, 23.4], hit, 2, 1.7, BODY);
      // Her scepter.
      b.limb("scepter", [hit[0], hit[1] - 1, hit[2] - 8], [hit[0], hit[1] + swing * 6, hit[2] + 11], 1.1, 1.1, METAL);
      b.ball("orb", [hit[0], hit[1] + swing * 6.5, hit[2] + 13.5], 3.3, RED);
      b.ball("handR", hit, 2.4, CHALK);
      b.ball("head", [0, 0, 32], [6.8, 6.6, 7], BODY);
      face(b, [0, 0, 32], 6.6, p, SMUG.map((r) => r), -0.6);
      b.stamp([0, 6.7, 28.4], [0, 1, 0], ["SS"]);
      // Her crown: a ring of points, a ball on each.
      b.lathe("crown", [0, 0, 36], [[0, 6], [3.4, 7.2]], METAL);
      for (let i = 0; i < 8; i++) {
        const a = ((i + 0.5) / 8) * Math.PI * 2;
        const [x, y] = [Math.cos(a) * 7.2, Math.sin(a) * 7.2];
        b.limb("crown", [x * 0.95, y * 0.95, 38.6], [x * 1.18, y * 1.18, 43.6], 1.7, 0.7, METAL);
        b.ball("crown", [x * 1.2, y * 1.2, 44.4], 1.5, CHALK);
      }
      b.ball("cap", [0, 0, 39], [5.8, 5.8, 4.4], RED);
      b.keyAt([0, -7, 15]);
    });
  },
  king: (b, p) => {
    // His stomp: up on his toes, then down hard.
    const k = p.name === "act" ? Math.round(p.at * 6) : -1;
    const lift = k < 0 ? 0 : [3, 7, 9, -1.5, -1, 0][k]!;
    boots(b, k < 0 ? p : { ...p, left: [0, 0], right: [2, Math.max(0, lift) * 1.2] }, 6, [4.6, 6, 3.6], { ramp: "ABCDF", bias: -0.1 });
    b.in(chain(move(0, 0, k < 0 ? 0 : Math.max(-1.5, lift * 0.5)), bodyOf(p, 6)), () => {
      const fur = (x: number, y: number, z: number) => ((Math.round(x * 1.3) * 7 + Math.round(z) * 5 + (y > 0 ? 3 : 0)) % 17 === 0 ? "kk" : null);
      b.lathe("robe", [0, 0, 0], turnedBy([[4, 13.2], [7, 13], [14, 10.6], [21, 8.6], [25, 7]]), { ramp: "lmno", spots: (x, y, z) => (y > 0 && Math.abs(x) < 3 + (25 - z) * 0.1 ? "abcde" : null) });
      b.lathe("hem", [0, 0, 0], turnedBy([[3.4, 13.4], [5.4, 14.2], [7.4, 13.2]]), { ramp: "VWXY", spots: fur });
      b.lathe("belt", [0, 0, 0], [[14, 11.2], [17, 10.4]], METAL);
      for (const [s, h] of [[-1, p.handL], [1, p.handR]] as const) {
        const to = part([s * 13, 3 + h[0], (k < 0 ? 14 : 14 + Math.max(0, lift)) + h[1]], [s * 17, 4, 33], proud(p));
        b.limb(`arm${s}`, [s * 7.4, 0, 22.6], to, 3.4, 3.4, CLOTH);
        b.ball(`cuff${s}`, [to[0], to[1], to[2]], 3.7, CHALK);
        b.ball(`hand${s}`, [to[0] + s * 0.8, to[1] + 1.4, to[2] - 2.6], 2.9, BODY);
      }
      b.lathe("mantle", [0, 0, 0], turnedBy([[20.4, 9.6], [23, 10], [26.4, 6.6]]), { ramp: "VWXY", spots: fur });
      b.ball("head", [0, 0, 32], [7.6, 7.2, 7.2], BODY);
      // His beard.
      b.ball("beard", [0, 4.4, 27.4], [6.4, 4.4, 5.6], CHALK);
      b.ball("beard", [0, 5.6, 23.6], [3.6, 3.2, 4.6], CHALK);
      b.ball("nose", [0, 7.6, 31], 1.7, BODY);
      face(b, [0, 0, 32], 7.4, p, ["kkk..kkk", ".PE..PE.", ".PP..PP.", ".PP..PP."], 1.8);
      b.lathe("crown", [0, 0, 36.4], turnedBy([[0, 7.4], [3, 8.2], [4.6, 8.6]]), METAL);
      for (let i = 0; i < 8; i++) {
        const a = ((i + 0.5) / 8) * Math.PI * 2;
        b.limb("crown", [Math.cos(a) * 7.9, Math.sin(a) * 7.9, 40.4], [Math.cos(a) * 8.6, Math.sin(a) * 8.6, 44], 2, 0.8, METAL);
      }
      b.ball("cap", [0, 0, 40.4], [6.8, 6.8, 5], RED);
      b.box("cross", [0, 0, 48.6], [1.2, 1.2, 4.2], METAL);
      b.box("cross", [0, 0, 49.4], [3.4, 1.2, 1.2], METAL);
      b.keyAt([0, -10, 17]);
    });
  },
  jester: (b, p) => {
    const turn = p.name === "act" ? p.at * 360 : 0;
    boots(b, p, 4.4, [3.2, 5.2, 2.9], { ramp: "lmno" });
    for (const [x, f] of [[-4.4, p.left], [4.4, p.right]] as const) b.ball(`toe${x}`, [x, 6.6 + f[0], 5 + f[1]], 1.6, GOLD);
    const motley = (x: number, y: number): string | null => (x * (y >= 0 ? 1 : -1) > 0 ? "fghi" : null);
    b.in(chain(bodyOf(p), spin(turn), move(0, 0, proud(p) * 5), roll(p.name === "walk" ? p.sway * 7 : proud(p) * -14)), () => {
      b.lathe("body", [0, 0, 0], turnedBy([[4, 7.8], [7, 8.4], [12, 6.6], [18, 5.2]]), { ramp: "lmno", spots: motley });
      arms(b, { ...p, handL: [p.handL[0], 4 + p.sway * 3 + proud(p) * 8], handR: [p.handR[0], 4 - p.sway * 3 + proud(p) * 9] }, 6, 16, 4, 1.9, { ramp: "fghi" }, CHALK);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        b.ball("ruff", [Math.cos(a) * 6.2, Math.sin(a) * 6.2, 18.4], [2.7, 2.7, 1.5], i % 2 ? { ramp: "LMNO" } : CHALK);
      }
      b.ball("head", [0, 0, 25.4], 7, BODY);
      face(b, [0, 0, 25.4], 7, p, ["..P....P..", ".PPP..PPP.", ".PPP..PPP.", "..P....P.."], 0.6);
      b.stamp([0, 6.6, 21.8], [0, 1, 0], ["S....S", ".SSSS."]);
      b.ball("nose", [0, 7.4, 24.2], 1.4, RED);
      // The cap: three horns, a bell on each.
      b.ball("cap", [0, -0.6, 28.4], [7.6, 7.4, 4.8], { ramp: "lmno", spots: motley });
      const horn = (g: string, bend: V3[], ramp: string) => {
        for (let i = 0; i + 1 < bend.length; i++) b.limb(g, bend[i]!, bend[i + 1]!, 3.4 - i * 0.8, 2.6 - i * 0.8, { ramp });
        b.ball(`${g}bell`, bend[bend.length - 1]!, 2.2, GOLD);
      };
      const w = p.sway * 1.8;
      horn("hornL", [[-4, 0, 30.5], [-9.5, 0, 35 + w], [-13.6, 0, 33 + w], [-15, 0, 28.6 + w * 1.6]], "lmno");
      horn("hornR", [[4, 0, 30.5], [9.5, 0, 35 - w], [13.6, 0, 33 - w], [15, 0, 28.6 - w * 1.6]], "fghi");
      horn("hornB", [[0, -1, 32], [w, -3, 38.5], [w * 1.8, -6, 41.5], [w * 2.2, -9.6, 40]], "LMNO");
      b.keyAt([0, -6.8, 13]);
    });
  },
  clock: (b, p) => {
    const tick = p.name === "stopped" ? 0 : Math.floor(p.at * 2) % 2 ? 1 : -1;
    boots(b, p, 7.4, [4, 5.4, 3.1], METAL);
    for (const [x, f] of [[-7.4, p.left], [7.4, p.right]] as const) b.limb(`leg${x}`, [x, 0, 12], [x, f[0] * 0.9, 4 + f[1]], 2.1, 2.1, WOOD);
    b.in(chain(bodyOf(p), move(0, 0, p.name === "stopped" ? 0.5 : 4.5 + proud(p) * 4), roll(proud(p) * 9)), () => {
      // A chess clock: two dials in a wooden case, a button over each, one down.
      b.box("case", [0, 0, 16], [15.4, 6, 9.6], { ramp: "ABCDF" });
      b.box("plinth", [0, 0, 6.6], [16.6, 7.2, 1.6], { ramp: "lmno" });
      b.box("lid", [0, 0, 26], [16, 6.6, 1.1], { ramp: "lmno" });
      for (const s of [-1, 1]) {
        const dial = chain(nod(90), size(1, 1, 1));
        b.lathe(`rim${s}`, [s * 7.6, 5.2, 16.2], [[0, 7], [2.2, 6.8]], METAL, dial);
        b.lathe(`dial${s}`, [s * 7.6, 5.2, 16.2], [[0, 5.6], [2.6, 5.6]], { ramp: "WXYY", bias: 0.25 }, dial);
        const down = s === tick;
        b.lathe(`button${s}`, [s * 8, 0, down ? 25.6 : 27], [[0, 3.2], [2.6, 3]], RED);
        // The hands are its eyes: brows when it's cross, shut when it has stopped.
        const look = p.eyes === "half" ? ["PPPPP", ".PPP."] : p.eyes === "shut" ? ["PPPPP"] : p.eyes === "hurt" ? ["P...P", ".P.P.", "..P..", ".P.P.", "P...P"] : s < 0 ? ["k....", ".kk..", "..kkk", "..PP.", "..PP."] : ["....k", "..kk.", "kkk..", ".PP..", ".PP.."];
        b.stamp([s * 7.6, 8, 16.2], [0, 1, 0], look.map((r) => r.replaceAll("P", "k")));
      }
      // (Sent, it rings.)
      b.ball("bell", [0, 0, 28 + proud(p) * 5], [3 + proud(p) * 2, 3 + proud(p) * 2, 2.6 + proud(p) * 2], GOLD);
      b.keyAt([0, -6.6, 16]);
    });
  },
  hand: (b, p) => {
    // A player's gloved hand walking on two fingers, the thumb and the others held in.
    if (p.name === "crank") return cranking(b, p);
    const q = p.name === "stopped" ? 0.5 : 1;
    for (const [x, f] of [[-3.6, p.left], [3.6, p.right]] as const) {
      const [knee, tip]: V3[] = [[x * 1.1, 4 + f[0] * 0.6, 11 * q + f[1]], [x, 2.5 + f[0] * 1.6, 2.6 + f[1]]];
      b.limb(`finger${x}`, [x, 1, 17], knee!, 3.3, 3.1, BODY);
      b.limb(`finger${x}`, knee!, tip!, 3.1, 2.7, BODY);
    }
    b.in(bodyOf(p, 12), () => {
      b.ball("palm", [0, 0, 20], [9.6, 6, 8], BODY);
      for (const [x, z] of [[-9.4, 15.6], [9, 15]] as const) {
        // (Sent, it throws its other fingers up.)
        const u = proud(p);
        b.limb(`curl${x}`, [x * 0.9, 1, 20], part([x, 5.4, z + 1], [x * 1.6, 5, z + 9], u), 3, 2.8, BODY);
        b.limb(`curl${x}`, part([x, 5.4, z + 1], [x * 1.6, 5, z + 9], u), part([x * 0.8, 5, z - 3], [x * 1.85, 6, z + 18], u), 2.8, 2.5, BODY);
      }
      for (const x of [-4, 0, 4]) b.limb(`seam${x}`, [x, -5.6, 17.6], [x, -5, 23.4], 0.55, 0.55, { ramp: "aab" });
      b.lathe("cuff", [0, 0, 0], turnedBy([[25, 6.6], [28, 8.6], [32, 9.2], [34, 8.8]]), CLOTH);
      b.lathe("rim", [0, 0, 0], [[25.6, 7.6], [27.4, 8.6]], METAL);
      b.lathe("wrist", [0, 0, 0], [[33.6, 6], [34.6, 6]], INK);
      b.ball("link", [9, 0, 30.4], 1.9, GOLD);
      b.keyAt([0, -8.4, 29.5]);
    });
  },
  fork: (b, p) => {
    const zap = p.name !== "stopped" && p.name !== "going" ? Math.round(p.at * 12) % 3 : -1;
    boots(b, p, 4.4, [3.8, 5.2, 3.1], CLOTH);
    b.in(bodyOf(p), () => {
      b.lathe("plug", [0, 0, 0], turnedBy([[4, 7], [6, 7.6], [9, 7.2], [11, 5]]), CLOTH);
      b.lathe("coil", [0, 0, 0], [[8.4, 7.4], [10.4, 6]], METAL);
      b.lathe("neck", [0, 0, 0], turnedBy([[10, 3], [15, 2.7], [19, 4]]), OWN);
      arms(b, { ...p, handL: [p.handL[0], p.handL[1] + proud(p) * 9], handR: [p.handR[0], p.handR[1] + proud(p) * 5] }, 4, 13.6, 3, 1.6, OWN, CLOTH);
      // The fork's own head, wide across, four tines up.
      b.cut("fork", [0, 0, 18], [[-2.6, 0], [2.6, 0], [7.6, 2.8], [10.6, 7.6], [11, 23.6], [8.6, 24.4], [7.4, 12], [5.4, 11], [4.6, 23.8], [1.6, 23.8], [1.4, 11], [-1.4, 11], [-1.6, 23.8], [-4.6, 23.8], [-5.4, 11], [-7.4, 12], [-8.6, 24.4], [-11, 23.6], [-10.6, 7.6], [-7.6, 2.8]], 2.6, OWN, 2.6);
      b.stamp([0, 2.8, 23.4], [0, 1, 0], p.eyes === "open" ? ["kk......kk", ".kkk..kkk.", ".kqr..rqk.", ".kqq..qqk.", ".kkk..kkk."] : (p.eyes === "half" ? HALF : p.eyes === "shut" ? SHUT : HURT).map((r) => r.replaceAll("P", "k")));
      if (zap >= 0) {
        const bolt = [[[-9.6, 41], [-6, 44.6], [-4, 41.4], [0, 45.6], [3, 42]], [[-3, 41.6], [0, 46], [3, 42.6], [6, 46.4], [9.6, 41.6]], [[-9.6, 40], [-5, 46.4], [-1, 42], [4, 46], [9.6, 40.4]]][zap]!;
        const big = 1 + proud(p) * 0.35;
        b.in(chain(move(0, 0, 40), size(big, 1, big), move(0, 0, -40)), () => {
          for (let i = 0; i + 1 < bolt.length; i++) b.limb("spark", [bolt[i]![0]!, 0, bolt[i]![1]!], [bolt[i + 1]![0]!, 0, bolt[i + 1]![1]!], 0.85, 0.85, { ramp: "qrr" });
        });
      }
      b.keyAt([0, -5.6, 14.5]);
    });
  },
  broker: (b, p) => {
    boots(b, p, 5, [3.8, 5.2, 3.1], INK);
    b.in(bodyOf(p), () => {
      const coat: Paint = { ramp: "lmno", spots: (x, y, z) => (y > 0 && Math.abs(x) < 1 + (z - 6) * 0.22 ? "abcde" : null) };
      b.lathe("coat", [0, 0, 0], turnedBy([[4, 10.4], [7, 11], [13, 10.6], [18, 7.6], [20, 6]]), coat);
      for (const z of [9, 13]) b.ball("button", [0, 10.8, z], 1.1, GOLD);
      // (Sent, he lifts his hat.)
      arms(b, { ...p, handL: [p.handL[0], p.handL[1] + proud(p) * 13] }, 8.4, 17, 5, 2.5, CLOTH, BODY);
      const hat = proud(p) * 6;
      b.lathe("collar", [0, 0, 0], [[18.6, 7.4], [20.4, 6.6]], CHALK);
      b.ball("head", [0, 0, 26], 7.6, BODY);
      face(b, [0, 0, 26], 7.4, p, [".PE..PE.", ".PP..PP.", ".PP..PP."], 1);
      // His mustache, and the glass in one eye.
      b.stamp([0, 7.6, 22.8], [0, 1, 0], ["B..BB..B", "BBBBBBBB", ".BB..BB."]);
      b.stamp([2.9, 7.6, 26.5], [0, 1, 0], [".888.", "8...8", "8...8", "8...8", ".888."]);
      b.lathe("hat", [0, 0, hat], [[30.4, 10], [31.8, 10]], INK, roll(5));
      b.lathe("hat", [1, 0, hat], turnedBy([[31.6, 6.4], [35, 6.1], [40, 6.8]]), INK, roll(4));
      b.lathe("hatband", [1, 0, hat], [[32, 6.7], [34.4, 6.5]], CLOTH, roll(4));
      b.keyAt([0, -9.4, 15]);
    });
    // The three gold balls every pawnbroker hangs out, on a stick over his shoulder.
    b.in(bodyOf(p), () => {
      const hand: V3 = [11, 2 + p.handR[0] * 1.2, 12 + p.handR[1]];
      b.limb("pole", hand, [13.4, -3, 39], 0.95, 0.95, WOOD);
      b.limb("pole", [13.4, -3, 39], [19, -3, 38], 0.95, 0.95, WOOD);
      const w = p.sway * 1.1;
      b.ball("ball1", [14.6 + w, -2.4, 33.4], 2.9, GOLD);
      b.ball("ball2", [20.6 + w, -2.4, 33], 2.9, GOLD);
      b.ball("ball3", [17.6 + w * 1.4, -2, 28.4], 2.9, GOLD);
    });
  },
};

export const DRAWN = Object.keys(MAKE) as Drawn[];

export function build(kind: Drawn, pose: Pose, scale = 1): Build {
  const b = new Build();
  b.in(chain(size(scale), falling(pose)), () => MAKE[kind](b, pose));
  // Nearly out of wind, it sweats: a drop flies off each side of its head by turns, which shows from behind and at any size.
  if (pose.name === "tired") {
    const top = b.top();
    const [side, out] = [pose.sway, pose.up > 0 ? 1 : 0];
    for (const [x, z] of [[10 + out * 4, 1 + out * 3], [14.5 + out * 4, -5 + out]] as const) b.ball(`drop${z}`, [side * x, 0, top + z], [2, 2, 2.6], { ramp: "qqr" });
  }
  return b;
}

/** The wind-up key, `turned` degrees round its own shaft: a shaft and two rings, sticking out of a back. */
export function buildKey(turned: number, small: boolean): Build {
  const b = new Build();
  b.in(chain(size(small ? 0.66 : 1), roll(turned)), () => {
    b.limb("shaft", [0, 1, 0], [0, -6, 0], 1.4, 1.4, METAL);
    for (const s of [-1, 1]) {
      let was: V3 | null = null;
      for (let i = 0; i <= 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const to: V3 = [s * (5.6 - 4.2 * Math.cos(a)), -6, 3.9 * Math.sin(a)];
        if (was) b.limb("bow", was, to, 1.35, 1.35, METAL);
        was = to;
      }
    }
  });
  return b;
}
