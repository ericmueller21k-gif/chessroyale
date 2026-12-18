/**
 * The attacks on a king of the three bosses that had none (Eric, Nov 28: "When the God King does a save, they have an animation for
 * attacking ... some bosses are missing that, and it just does the default slash still"): Chandy's, Birdie's and the Stranger's (and the
 * Hidden Boss's, Dec 17, for the loss screen), each built from his own approved frames on the shared beats (KING_ATTACK, boss-timing.ts): in by `landAt`, ten blows on the hits (from
 * `lashAt`, every `lashEveryMs`), off by `leaveAt`, gone by `ms`. Played by the God King's Last Stand and on the loss screen (the kit's
 * `kingAttack`); not at their mate (they aren't on KING_ATTACKERS: Chandy's mate is his Dodge).
 */
import { KING_ATTACK } from "@chessroyale/chess";
import { groundShadow, moved } from "./attack-frame.ts";
import { BIRDIE_FIGURE } from "./birdie-figure.ts";
import { CHANDY, FIRE_POSES, REST, build, burst, type ChandyPose, type RifleStage } from "./chandy.ts";
import { POSES, STRANGER, strangerFrame, type StrangerPose } from "./stranger.ts";
import { RECLUSE, recluseLayers, type Hold, type ReclusePose } from "./recluse.ts";
import { frameKeys, lazyAnim, type Anim, type Character, type Frame, type Speck } from "./sprite.ts";

const K = KING_ATTACK;
/** Frame `i` of `ch`'s animation `name`, held `ms`, with `cue` (or none). */
const at = (ch: Character, name: string, i: number, ms: number, cue?: string): Frame => ({ ...ch.anims[name]!.frames[i]!, ms, cue });
/** The time left before `until`, after frames already `ms` long (never under one frame). */
const rest = (frames: readonly Frame[], until: number) => Math.max(20, until - frames.reduce((s, f) => s + f.ms, 0));

// ---------------- Chandy: he jumps in, unslings and fires ten rounds at the king, slings it and jumps off ----------------

/** Headroom over his frame for the jump in. */
const CHANDY_TOP = 34;
const CH = CHANDY.h + CHANDY_TOP;
const AIR = (lift: number): ChandyPose => ({ ...REST, lift, crouch: -1, shadow: false, eye: "narrow" });
/** His attack at a stage of his rifle (0-5: his locked pieces taken), its muzzle `muzzle` frame px ahead of his feet as he fires. */
function chandyAttackOf(stage: RifleStage, muzzle: number): Character {
  // (As wide as his muzzle's burst reaches, not his frame's full FIRE_ROOM: the attack's box stays near the king, on the board.)
  const CW = CHANDY.foot[0] + muzzle + 10;
  const at = (ms: number, p: ChandyPose, extra: Partial<Frame> & { fired?: 0 | 1 } = {}): Frame => {
    const b = build(stage, p);
    const { fired, ...more } = extra;
    const f: Frame = { ms, layers: b.layers, ...more, ...(fired !== undefined ? { specks: burst(b.muzzle, fired) } : {}) };
    // (In the air his own pose lifts him, its shadow left out: his shadow stays on the ground under him.)
    return moved(f, 0, CHANDY_TOP, CW, CH, 0, p.lift ? groundShadow(CHANDY.foot[0], CHANDY.foot[1] + CHANDY_TOP - 1, 9) : []);
  };
  const kingAttack: Anim = lazyAnim(() => {
    const P = FIRE_POSES;
    // (Nothing drawn at first but his shadow on the ground, as every attack starts: then he drops into it.)
    const frames: Frame[] = [{ ms: 100, layers: [], specks: groundShadow(CHANDY.foot[0], CHANDY.foot[1] + CHANDY_TOP - 1, 6) }];
    frames.push(at(90, AIR(30)), at(90, AIR(14)), at(110, { ...REST, crouch: 5, bob: 4, eye: "wide" }, { cue: "unsling", shake: [0, 2] }));
    frames.push(at(rest(frames, K.landAt), { ...REST, crouch: 2, bob: 1, eye: "narrow" }));
    frames.push(at(40, P.grab), at(K.lashAt - K.landAt - 40, P.swing));
    // (A shot, then its energy's crackle, by turns: ten full shots together are louder than a move.)
    for (let i = 0; i < K.lashes; i++) frames.push(at(80, P.fire, { cue: i % 2 ? "spark" : "fire", shake: [-1, 0], fired: 0 }), at(K.lashEveryMs - 80, P.aim, i % 2 ? {} : { fired: 1 }));
    frames.push(at(60, P.swing, { cue: "stow" }));
    frames.push(at(rest(frames, K.leaveAt), P.grab));
    frames.push(at(100, { ...REST, crouch: 5, bob: 3 }), at(110, AIR(14)), at(110, AIR(32)));
    frames.push({ ms: rest(frames, K.ms), layers: [] });
    return { loop: false, frames };
  });
  return { ...CHANDY, id: stage ? `chandy-attack-s${stage}` : "chandy-attack", w: CW, h: CH, foot: [CHANDY.foot[0], CHANDY.foot[1] + CHANDY_TOP], looks: undefined, anims: { kingAttack } };
}
/**
 * How far his muzzle reaches ahead of his feet when he fires, at each stage of his rifle (his frame px; it grows at 1 and at 5): the kit
 * stands him so the round lands on the king. Numbers, so the app's load paints nothing (a test checks them against his firing pose:
 * `chandyMuzzle`).
 */
export const CHANDY_MUZZLES = [66, 84, 84, 84, 84, 100] as const;
export const CHANDY_MUZZLE = CHANDY_MUZZLES[0];
export const chandyMuzzle = (stage: RifleStage = 0): number => build(stage, FIRE_POSES.fire).muzzle[0] - CHANDY.foot[0];
/**
 * His attack on a king at each stage of his rifle (Nov 28: his figure's rifle grows, so the strike's must too, not shrink back to the
 * first): his own parts and palette, his frame with headroom for the jump. Facing our right, the king to his right.
 */
export const CHANDY_ATTACKS: readonly Character[] = ([0, 1, 2, 3, 4, 5] as const).map((s) => chandyAttackOf(s, CHANDY_MUZZLES[s]));
export const CHANDY_ATTACK = CHANDY_ATTACKS[0]!;

// ---------------- Birdie: his train rolls in and rams the king ten times; Armored Birdie drops in and blazes his headlight at it ----------------

const B = BIRDIE_FIGURE;
/** Room ahead of his train's nose (our left, toward the king) for its ram and for Armored Birdie's beam. */
const B_AHEAD = 8;
/** Headroom over his frame for Armored Birdie's drop in. */
const B_TOP = 36;
const BW = B.w + B_AHEAD;
const BH = B.h + B_TOP;
const BFOOT: readonly [number, number] = [B.foot[0] + B_AHEAD, B.foot[1] + B_TOP];
/** How far his train lunges at the king as it rams (frame px). */
const RAM = 3;
const isTrain = (part: string) => /^(train|shadow)/.test(part);
/**
 * Frame `f` of his figure in the attack's frame, held `ms`, with `cue` (or none), lifted `lift` px (in the air: his own shadow left out,
 * one on the ground under him). `train`: his train's layers (and `trainSpecks`, the flash on its nose) moved that many px right.
 */
function bAt(f: Frame, ms: number, cue?: string, o: { train?: number; lift?: number; trainSpecks?: Frame["specks"]; shake?: Frame["shake"]; specks?: boolean } = {}): Frame {
  const { train = 0, lift = 0 } = o;
  const g = { ...f, layers: f.layers.filter((l) => !lift || !l.part.endsWith("shadow")).map((l) => (isTrain(l.part) ? { ...l, x: l.x + train } : l)), ...(o.specks === false ? { specks: [] } : {}) };
  const ground = lift ? groundShadow(BFOOT[0], BFOOT[1] - 1, 10, "G") : [];
  const out = moved(g, B_AHEAD, B_TOP, BW, BH, lift, ground);
  const extra = (o.trainSpecks ?? []).map(([x, y, k]) => [x + B_AHEAD + train, y + B_TOP, k] as const);
  return { ...out, ms, cue, specks: [...(out.specks ?? []), ...extra], ...(o.shake ? { shake: o.shake } : {}) };
}
const fr = (name: string, i: number): Frame => B.anims[name]!.frames[i]!;

const birdieAttack: Anim = lazyAnim(() => {
  // Nothing at first (every attack starts empty); then his entrance's train rolls in from our right and brakes by the landing, and he
  // pops up out of its hatch.
  const frames: Frame[] = [{ ms: 60, layers: [], cue: "roll" }];
  for (const i of [1, 3, 5, 7]) frames.push(bAt(fr("entrance", i), 70));
  frames.push(bAt(fr("entrance", 9), 60, "brake"));
  frames.push(bAt(fr("entrance", 12), rest(frames, K.landAt), "pop"));
  frames.push(bAt(fr("idle", 0), K.lashAt - K.landAt));
  // Ten rams on the hits: his train lunges at the king, its nose flashing on it, and he sits back on its roof, wide-eyed, clear of the
  // king; a teeoo every third, his long whistle in the middle.
  const flash = fr("check", 2).specks ?? [];
  for (let i = 0; i < K.lashes; i++)
    frames.push(bAt(fr("entrance", 12), 80, i % 3 === 0 ? "flash" : undefined, { train: -RAM, trainSpecks: flash, specks: false }), bAt(fr("idle", i % 2 ? 0 : 2), K.lashEveryMs - 80, i === 4 ? "tootRun" : undefined));
  frames.push(bAt(fr("idle", 0), rest(frames, K.leaveAt)));
  // He ducks in and the train pulls away (his ride's departure, every other frame of its run out, in the time left): its toot as the hatch
  // shuts, the whole of it heard by the attack's end (no run of puffs: his ride's long run would chuff on after he's gone).
  frames.push(bAt(fr("depart", 1), 60), bAt(fr("depart", 2), 70, "go"), bAt(fr("depart", 3), 70));
  for (const i of [5, 7, 9]) frames.push(bAt(fr("depart", i), 60));
  frames.push({ ms: rest(frames, K.ms), layers: [] });
  return { loop: false, frames };
});

/**
 * Armored Birdie's beam from his front headlight (our left, at `lamp`) at the king: a flare on the glass and three rays spreading from it
 * to `tip` (frame px), its pale core in the middle, broken toward their ends.
 */
function beam([lx, ly]: readonly [number, number], tip: number): Speck[] {
  const out: Speck[] = [[lx, ly - 2, "W"], [lx, ly + 2, "W"], [lx - 1, ly - 1, "W"], [lx - 1, ly + 1, "W"]];
  const len = lx - 2 - tip;
  for (let x = lx - 2; x >= tip; x--) {
    const d = lx - 2 - x;
    // (Gaps grow toward the end: the light thins out past the king.)
    if (d > len * 0.6 && d % 3 === 2) continue;
    const spread = Math.round(d / 4);
    out.push([x, ly, "W"]);
    if (d < len * 0.5) out.push([x, ly - 1, "W"], [x, ly + 1, "W"]);
    out.push([x, ly - 1 - spread, "Y"], [x, ly + 1 + spread, "Y"]);
  }
  return out;
}
const poweredAttack: Anim = lazyAnim(() => {
  // His idle (the only drawing of him yet): at rest, a breath up, and his front headlight glinting.
  const restF = fr("p_idle", 0);
  const up = fr("p_idle", 1);
  const glint = fr("p_idle", 15);
  // (His front headlight: the far one, its glass's key `V`, on his pauldron toward the king.)
  const keys = frameKeys(B, restF);
  let lamp: [number, number] = [0, 0];
  keys.forEach((row, y) => row.forEach((k, x) => (k === "V" && (!lamp[0] || x < lamp[0]) ? (lamp = [x, y]) : undefined)));
  // (His beam reaches a fifth of a square past the king's middle: the kit's `stand`, 36 px a square.)
  const tip = B.foot[0] - Math.round(1.2 * 36) + 1;
  // He drops in onto his shadow, landing with a clank, and stands ready.
  const frames: Frame[] = [{ ms: 100, layers: [], specks: groundShadow(BFOOT[0], BFOOT[1] - 1, 7, "G") }];
  frames.push(bAt(restF, 90, undefined, { lift: 34 }), bAt(restF, 90, undefined, { lift: 16 }), bAt(restF, 110, "armor", { shake: [0, 1] }));
  frames.push(bAt(restF, rest(frames, K.landAt)));
  frames.push(bAt(up, K.lashAt - K.landAt));
  // Ten blasts on the hits: his headlight blazes at the king and the kick of it rocks him back; his calls and whistle as young Birdie's.
  for (let i = 0; i < K.lashes; i++)
    frames.push(bAt(glint, 80, i % 3 === 0 ? "flash" : undefined, { trainSpecks: beam(lamp, tip), shake: [1, 0] }), bAt(i % 2 ? restF : up, K.lashEveryMs - 80, i === 4 ? "tootRun" : undefined));
  frames.push(bAt(restF, rest(frames, K.leaveAt)));
  // He crouches, toots and leaps off.
  // (Crouched till his frames from the landing to here are done: his height near the board's top is measured over them, his leap clipped.)
  frames.push(bAt(restF, 100, "go", { shake: [0, 1] }), bAt(up, 90, undefined, { lift: 16 }), bAt(up, 90, undefined, { lift: 34 }));
  frames.push({ ms: rest(frames, K.ms), layers: [] });
  return { loop: false, frames };
});
/**
 * His attack on a king: his own figure, in a frame with room ahead of his train for its ram and his beam, and over him for Armored
 * Birdie's drop. Facing our left as drawn (his train's nose), the king on that side. `p_kingAttack`: Armored Birdie's (the kit's
 * `poweredAnim`, from his fall on).
 */
export const BIRDIE_ATTACK: Character = { ...B, id: "birdie-attack", w: BW, h: BH, foot: BFOOT, anims: { kingAttack: birdieAttack, p_kingAttack: poweredAttack } };

// ---------------- The Stranger: he drops in, draws, cross-slashes and sweeps by turns, sheathes and leaps off ----------------

const S = STRANGER;
const S_TOP = 36;
const SW = S.w;
const SH = S.h + S_TOP;
const sIn = (f: Frame, lift = 0): Frame => moved(f, 0, S_TOP, SW, SH, lift, lift ? groundShadow(S.foot[0], S.foot[1] + S_TOP - 1, 10) : []);
/**
 * His cuts on the king, drawn for it (the king is a square's middle from his side, his body kept clear of it): his cross-slash with its
 * fire blade swung out level, past the king's middle; his sweep with his left hand 3 px in, off it. Each its own pose's figure under the
 * same arcs.
 */
const CUT_POSES: Record<"strike" | "sweep", StrangerPose> = {
  strike: { ...POSES.cross, armF: [[56, 68], [74, 75]], swordF: { at: [74, 75], deg: 100 } },
  sweep: { ...POSES.sweepEnd, armI: [[83, 62], [85, 62]], swordI: { at: [85, 62], deg: 45 } },
};
/** Frame `f` of his `cut`, its figure (its shadow, aura and figure: its first three layers) in the attack's pose. */
const cutAt = (f: Frame, cut: "strike" | "sweep"): Frame => {
  const phase = Number(/,(\d)\]$/.exec(f.layers[2]!.part)?.[1] ?? 0);
  return { ...f, layers: [...strangerFrame(CUT_POSES[cut], phase, { ms: f.ms, aura: 2 }).layers, ...f.layers.slice(3)] };
};
const strangerAttack: Anim = lazyAnim(() => {
  // (Nothing drawn at first but his shadow on the ground, as every attack starts: then he drops into it.)
  const frames: Frame[] = [{ ms: 100, layers: [], specks: groundShadow(S.foot[0], S.foot[1] + S_TOP - 1, 7) }];
  frames.push(sIn(at(S, "idle", 0, 90), 34), sIn(at(S, "idle", 0, 90), 16), sIn(at(S, "hop", 4, 120, "kneel")));
  frames.push(sIn(at(S, "hop", 0, rest(frames, K.landAt))));
  // His swords drawn (his strike's draw) by the first hit.
  frames.push(sIn(at(S, "strike", 1, 40, "draw")), sIn(at(S, "strike", 4, K.lashAt - K.landAt - 40)));
  // Ten cuts on the hits: his cross-slash, then his sweep, in turn, each wound up from the next one's raise.
  for (let i = 0; i < K.lashes; i++) {
    const cut = i % 2 ? "sweep" : "strike";
    const next = i % 2 ? "strike" : "sweep";
    frames.push(sIn(cutAt(at(S, cut, 5, 80, "slash"), cut)), sIn(at(S, i === K.lashes - 1 ? cut : next, i === K.lashes - 1 ? 7 : 4, K.lashEveryMs - 80)));
  }
  // His swords down, sheathed (from his last cut's end, so his leap starts at `leaveAt`), and he leaps off.
  frames.push(sIn(at(S, "strike", 8, 50)), sIn(at(S, "strike", 10, 50, "sheathe")));
  frames.push(sIn(at(S, "strike", 11, rest(frames, K.leaveAt))));
  frames.push(sIn(at(S, "hop", 1, 100)), sIn(at(S, "idle", 0, 110), 18), sIn(at(S, "idle", 0, 110), 38));
  frames.push({ ms: rest(frames, K.ms), layers: [] });
  return { loop: false, frames };
});
/** His attack on a king: his own parts and palette, his frame with headroom for the drop in. Facing front, the king to his right. */
export const STRANGER_ATTACK: Character = { ...S, id: "stranger-attack", h: SH, foot: [S.foot[0], S.foot[1] + S_TOP], looks: undefined, anims: { kingAttack: strangerAttack } };

// ---------------- The Hidden Boss: he drops in, raises his book and slams it shut on the king ten times, then leaps off ----------------

const R = RECLUSE;
/** Headroom over his frame for the drop in, and room on our left (the king's side: his book hand's) for the slams. */
const R_TOP = 36;
const R_REACH = 16;
const RW = R.w + R_REACH;
const RH = R.h + R_TOP;
const rIn = (f: Frame, lift = 0): Frame => moved(f, R_REACH, R_TOP, RW, RH, lift, lift ? groundShadow(R.foot[0] + R_REACH, R.foot[1] + R_TOP - 1, 9, "Q") : []);
const GRIM: ReclusePose["face"] = { eyes: "hard", brows: "hard", mouth: "grit" };
/**
 * His slam turned on the king (his book hand, on our left): raised open over his head (`up`), then brought down shut at his side, bent
 * into it (`down`), his fist on its edge so only the book reaches the king (the body clear of the king's middle: king-attack.test.ts).
 */
const SLAM_AT: Record<"up" | "down", Partial<Hold>> = {
  up: { book: "open", at: [16, 12], oneHand: true, clutched: false, loose: false, elbowR: [25, 30], wristR: [27, 18] },
  down: { book: "flat", at: [14, 72], oneHand: true, clutched: false, loose: false, elbowR: [28, 60], wristR: [28, 72] },
};
const rPose = (ms: number, p: ReclusePose, extra: Partial<Frame> = {}): Frame => ({ ms, layers: recluseLayers(p), ...extra });
/** Page dust off the slammed book (drawing space), `t` frames on. */
const slamDust = (t: number): Speck[] =>
  [-1, 1].flatMap((side) => [0, 1, 2].map((i): Speck => [Math.round(-14 + 14 + side * (12 + t * 2 + i * 2)), 19 + 84 - i - t, i % 2 ? "C" : "A"]));
/**
 * His attack on a king (Dec 17: the loss screen had none; he blocks the God King, so it plays there only), on his slam's beats (recluse.ts SLAM):
 * he drops in, lands with a dip (`land`), lifts the book (`lift`) and flips it open over his head (`open`), then slams it shut on each hit
 * (`slam`, page dust puffing off it; a rustle, `lift`, as he swings it down every other one: ten slams together are louder than a move),
 * raising it again between; a hard look, and he leaps off. Facing front (his face to us), the king to our left, his book hand's side.
 */
const recluseAttack: Anim = lazyAnim(() => {
  // (His shadow in his own palette's key, "Q".)
  const frames: Frame[] = [{ ms: 100, layers: [], specks: groundShadow(R.foot[0] + R_REACH, R.foot[1] + R_TOP - 1, 6, "Q") }];
  frames.push(rIn(at(R, "idle", 0, 90), 34), rIn(at(R, "idle", 0, 90), 16), rIn({ ...at(R, "slam", 2, 110, "land"), shake: [0, 1] }));
  frames.push(rIn(at(R, "slam", 1, rest(frames, K.landAt), "lift")));
  frames.push(rIn(rPose(K.lashAt - K.landAt, { face: GRIM, hold: SLAM_AT.up }, { cue: "open" })));
  // Ten slams on the hits: the book brought down shut (its dust), then raised open again for the next.
  for (let i = 0; i < K.lashes; i++) {
    frames.push(rIn(rPose(80, { stance: "bend", face: { ...GRIM, eyes: "squeeze" }, hold: SLAM_AT.down, shake: -1 }, { cue: i % 2 ? "lift" : "slam", shake: [0, 1], specks: slamDust(0) })));
    frames.push(rIn(rPose(K.lashEveryMs - 80, i === K.lashes - 1 ? { stance: "bend", face: GRIM, hold: SLAM_AT.down } : { face: GRIM, hold: SLAM_AT.up, breath: 1 }, i === K.lashes - 1 ? { specks: slamDust(1) } : {})));
  }
  frames.push(rIn(at(R, "slam", 9, rest(frames, K.leaveAt))));
  frames.push(rIn(at(R, "slam", 2, 100)), rIn(at(R, "idle", 0, 110), 18), rIn(at(R, "idle", 0, 110), 38));
  frames.push({ ms: rest(frames, K.ms), layers: [] });
  return { loop: false, frames };
});
/** His attack on a king: his own parts and palette, his frame with headroom for the drop in and room on our left for the slams. */
export const RECLUSE_ATTACK: Character = { ...R, id: "recluse-attack", w: RW, h: RH, foot: [R.foot[0] + R_REACH, R.foot[1] + R_TOP], anims: { kingAttack: recluseAttack } };
