/**
 * The attacks on a king of the three bosses that had none (Eric, Nov 28: "When the God King does a save, they have an animation for
 * attacking ... some bosses are missing that, and it just does the default slash still"): Chandy's, Birdie's and the Stranger's, each
 * built from his own approved frames on the shared beats (KING_ATTACK, boss-timing.ts): in by `landAt`, ten blows on the hits (from
 * `lashAt`, every `lashEveryMs`), off by `leaveAt`, gone by `ms`. Played by the God King's Last Stand and on the loss screen (the kit's
 * `kingAttack`); not at their mate (they aren't on KING_ATTACKERS: Chandy's mate is his Dodge).
 */
import { KING_ATTACK } from "@chessroyale/chess";
import { groundShadow, moved } from "./attack-frame.ts";
import { BIRDIE_FIGURE } from "./birdie-figure.ts";
import { CHANDY, FIRE_POSES, REST, build, burst, type ChandyPose } from "./chandy.ts";
import { STRANGER } from "./stranger.ts";
import { lazyAnim, type Anim, type Character, type Frame } from "./sprite.ts";

const K = KING_ATTACK;
/** Frame `i` of `ch`'s animation `name`, held `ms`, with `cue` (or none). */
const at = (ch: Character, name: string, i: number, ms: number, cue?: string): Frame => ({ ...ch.anims[name]!.frames[i]!, ms, cue });
/** The time left before `until`, after frames already `ms` long (never under one frame). */
const rest = (frames: readonly Frame[], until: number) => Math.max(20, until - frames.reduce((s, f) => s + f.ms, 0));

// ---------------- Chandy: he jumps in, unslings and fires ten rounds at the king, slings it and jumps off ----------------

/** Headroom over his frame for the jump in. */
const CHANDY_TOP = 34;
// (As wide as his muzzle's burst reaches, not his frame's full FIRE_ROOM: the attack's box stays near the king, on the board.)
const CW = CHANDY.foot[0] + 66 + 10;
const CH = CHANDY.h + CHANDY_TOP;
const chandyAt = (ms: number, p: ChandyPose, extra: Partial<Frame> & { fired?: 0 | 1 } = {}): Frame => {
  const b = build(0, p);
  const { fired, ...rest } = extra;
  const f: Frame = { ms, layers: b.layers, ...rest, ...(fired !== undefined ? { specks: burst(b.muzzle, fired) } : {}) };
  // (In the air his own pose lifts him, its shadow left out: his shadow stays on the ground under him.)
  return moved(f, 0, CHANDY_TOP, CW, CH, 0, p.lift ? groundShadow(CHANDY.foot[0], CHANDY.foot[1] + CHANDY_TOP - 1, 9) : []);
};
const AIR = (lift: number): ChandyPose => ({ ...REST, lift, crouch: -1, shadow: false, eye: "narrow" });
const chandyAttack: Anim = lazyAnim(() => {
  const P = FIRE_POSES;
  const frames: Frame[] = [chandyAt(120, AIR(30)), chandyAt(120, AIR(14)), chandyAt(110, { ...REST, crouch: 5, bob: 4, eye: "wide" }, { cue: "unsling", shake: [0, 2] })];
  frames.push(chandyAt(rest(frames, K.landAt), { ...REST, crouch: 2, bob: 1, eye: "narrow" }));
  frames.push(chandyAt(40, P.grab), chandyAt(K.lashAt - K.landAt - 40, P.swing));
  for (let i = 0; i < K.lashes; i++) frames.push(chandyAt(80, P.fire, { cue: "fire", shake: [-1, 0], fired: 0 }), chandyAt(K.lashEveryMs - 80, P.aim, i % 2 ? {} : { fired: 1 }));
  frames.push(chandyAt(60, P.swing, { cue: "stow" }));
  frames.push(chandyAt(rest(frames, K.leaveAt), P.grab));
  frames.push(chandyAt(100, { ...REST, crouch: 5, bob: 3 }), chandyAt(110, AIR(14)), chandyAt(110, AIR(32)));
  frames.push({ ms: rest(frames, K.ms), layers: [] });
  return { loop: false, frames };
});
/** His attack on a king: his own parts and palette, his frame with headroom for the jump. Facing our right, the king to his right. */
export const CHANDY_ATTACK: Character = { ...CHANDY, id: "chandy-attack", w: CW, h: CH, foot: [CHANDY.foot[0], CHANDY.foot[1] + CHANDY_TOP], looks: undefined, anims: { kingAttack: chandyAttack } };
/**
 * How far his muzzle reaches ahead of his feet when he fires (his frame px): the kit stands him so the round lands on the king. A number,
 * so the app's load paints nothing (a test checks it against his firing pose: `chandyMuzzle`).
 */
export const CHANDY_MUZZLE = 66;
export const chandyMuzzle = (): number => build(0, FIRE_POSES.fire).muzzle[0] - CHANDY.foot[0];

// ---------------- Birdie: his train rolls in, rams the king with its nose ten times, and pulls away ----------------

const B = BIRDIE_FIGURE;
const birdieAttack: Anim = lazyAnim(() => {
  // The roll in (his entrance's train, coming in from our left) and its brake, by the landing; he pops up and toots by the first hit.
  const frames: Frame[] = [0, 2, 4, 6, 8].map((i) => at(B, "entrance", i, 70, i === 0 ? "roll" : undefined));
  frames.push(at(B, "entrance", 9, 60, "brake"));
  frames.push(at(B, "entrance", 12, rest(frames, K.landAt), "pop"));
  frames.push(at(B, "check", 0, K.lashAt - K.landAt));
  // Ten bumps on the hits: his check's lunge, the nose flashing on the king, and back.
  for (let i = 0; i < K.lashes; i++) frames.push(at(B, "check", 2, 80, i % 3 === 0 ? "flash" : undefined), at(B, "check", i % 2 ? 1 : 3, K.lashEveryMs - 80, i === 4 ? "tootRun" : undefined));
  frames.push(at(B, "check", 6, rest(frames, K.leaveAt)));
  // He ducks in and the train pulls away (his ride's departure).
  const depart = B.anims.depart!.frames;
  for (let i = 0; i < depart.length; i++) frames.push(at(B, "depart", i, 34, i === 3 ? "pull" : undefined));
  frames.push({ ms: rest(frames, K.ms), layers: [] });
  return { loop: false, frames };
});
/** His attack on a king: his own figure and frame. Facing our left as drawn (his train's nose), the king on that side. */
export const BIRDIE_ATTACK: Character = { ...B, id: "birdie-attack", anims: { kingAttack: birdieAttack } };

// ---------------- The Stranger: he drops in, draws, cross-slashes and sweeps by turns, sheathes and leaps off ----------------

const S = STRANGER;
const S_TOP = 36;
const SW = S.w;
const SH = S.h + S_TOP;
const sIn = (f: Frame, lift = 0): Frame => moved(f, 0, S_TOP, SW, SH, lift, lift ? groundShadow(S.foot[0], S.foot[1] + S_TOP - 1, 10) : []);
const strangerAttack: Anim = lazyAnim(() => {
  const frames: Frame[] = [sIn(at(S, "idle", 0, 110), 34), sIn(at(S, "idle", 0, 110), 16), sIn(at(S, "hop", 4, 120, "kneel"))];
  frames.push(sIn(at(S, "hop", 0, rest(frames, K.landAt))));
  // His swords drawn (his strike's draw) by the first hit.
  frames.push(sIn(at(S, "strike", 1, 40, "draw")), sIn(at(S, "strike", 4, K.lashAt - K.landAt - 40)));
  // Ten cuts on the hits: his cross-slash, then his sweep, in turn, each wound up from the next one's raise.
  for (let i = 0; i < K.lashes; i++) {
    const cut = i % 2 ? "sweep" : "strike";
    const next = i % 2 ? "strike" : "sweep";
    frames.push(sIn(at(S, cut, 5, 80, "slash")), sIn(at(S, i === K.lashes - 1 ? cut : next, i === K.lashes - 1 ? 7 : 4, K.lashEveryMs - 80)));
  }
  // His swords down, sheathed, and he leaps off.
  frames.push(sIn(at(S, "strike", 8, 60)), sIn(at(S, "strike", 10, 60, "sheathe")));
  frames.push(sIn(at(S, "strike", 11, rest(frames, K.leaveAt))));
  frames.push(sIn(at(S, "hop", 1, 100)), sIn(at(S, "idle", 0, 110), 18), sIn(at(S, "idle", 0, 110), 38));
  frames.push({ ms: rest(frames, K.ms), layers: [] });
  return { loop: false, frames };
});
/** His attack on a king: his own parts and palette, his frame with headroom for the drop in. Facing front, the king to his right. */
export const STRANGER_ATTACK: Character = { ...S, id: "stranger-attack", h: SH, foot: [S.foot[0], S.foot[1] + S_TOP], looks: undefined, anims: { kingAttack: strangerAttack } };
