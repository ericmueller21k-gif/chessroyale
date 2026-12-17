/**
 * Ginger's elves at work in his igloo (Nov 5; shops/ginger-elves.ts, their places: shops/ginger-art.ts, their sprites:
 * shops/ginger-elves-art.ts), as his room's scene: the three walkers on their loops round the battle spot, the dispensing pair along
 * the back wall, up the east stairs, along the catwalk and down the west stairs (the height curve yours is: levels.ts). Each waits
 * while you (or the boss walking in) stand on or just ahead of its way; each takes its square (and, walking, the one just ahead): a
 * tap walks you round them, the other staircase if one's on the nearer; one in your way and you wait. Moved out of ShopRoom.tsx's
 * loop as it was, Dec 9.
 */
import type { Character } from "../../characters/sprite.ts";
import { testSwitchesAllowed } from "../../test-switches.ts";
import { SHOP_FEEL } from "../feel.ts";
import { SHOP_GINGER_DISPENSE_PATH, SHOP_GINGER_WALKERS } from "./ginger-art.ts";
import { NPC_GINGER_ELF_BLUE, NPC_GINGER_ELF_BOX, NPC_GINGER_ELF_GREEN, NPC_GINGER_ELF_PAD, NPC_GINGER_ELF_RED } from "./ginger-elves-art.ts";
import { ElfLoop, elfB, pairLegs, stopJob, walkerLegs, type ElfPose } from "./ginger-elves.ts";
import { frameOf } from "./grex-crew.ts";
import { isUp, levelZ, liftAt, squareOf } from "./levels.ts";
import type { RoomKit } from "./room-kit.ts";
import { findPath, type Room, type Sq } from "./room.ts";
import { toCanvas, type RoomFx } from "./ShopRoom.tsx";

type ElfName = "red" | "green" | "blue" | "box" | "pad";
/** An elf's frames, each drawn once into a canvas, by animation, with each frame's time. */
type ElfFrames = Record<string, { frames: HTMLCanvasElement[]; ms: number[]; loop: boolean }>;
/** The elves, as his art has them: the walkers' loops and the dispensing pair's, and their sprites. */
const EA = {
  walkers: SHOP_GINGER_WALKERS,
  path: SHOP_GINGER_DISPENSE_PATH,
  chars: { red: NPC_GINGER_ELF_RED, green: NPC_GINGER_ELF_GREEN, blue: NPC_GINGER_ELF_BLUE, box: NPC_GINGER_ELF_BOX, pad: NPC_GINGER_ELF_PAD } as Readonly<Record<ElfName, Character>>,
};
/** Their frames, every frame of every animation of theirs: drawn once a page (about 40 ms on a computer for their 99). */
let drawn: Readonly<Record<ElfName, ElfFrames>> | null = null;
const elfFrames = () =>
  (drawn ??= Object.fromEntries(
    Object.entries(EA.chars).map(([k, ch]) => [
      k,
      Object.fromEntries(Object.entries(ch.anims).map(([a, an]) => [a, { frames: an.frames.map((_, i) => toCanvas(ch, i, a)), ms: an.frames.map((f) => f.ms), loop: an.loop }])),
    ]),
  ) as Record<ElfName, ElfFrames>);

/** His room's scene: the elves' frames drawn as the room loads (behind the fade), then the scene made from the room as it starts. */
export function gingerElvesFx(): (R: RoomKit) => RoomFx {
  const ef = elfFrames();
  return (R) => elvesIn(R, ef);
}

function elvesIn(R: RoomKit, ef: Readonly<Record<ElfName, ElfFrames>>): RoomFx {
  const { room, lv, you, dest, figureOn } = R;
  const n = room.n;
  const EF = SHOP_FEEL.elves;
  const WALKERS = ["red", "green", "blue"] as const;
  const walkerLoops = EA ? WALKERS.map((k) => new ElfLoop(walkerLegs(EA.walkers[k], EF.walkerSpeed), EF.walkerStart[k])) : [];
  /** A's four jobs at a stop and their lengths (his art's): tap, hold the box out, fill it, tip it into his sack. */
  const STOP_JOBS = ef ? (["tap", "boxOut", "fill", "full"] as const).map((a) => ({ anim: a, ms: ef.box[a]!.ms.reduce((x, y) => x + y, 0) })) : [];
  const pair = EA ? new ElfLoop(pairLegs(EA.path, EF.pairSpeed, STOP_JOBS.reduce((x, j) => x + j.ms, 0) + EF.stopBeatMs)) : null;
  const stops = EA ? EA.path.filter((p) => p.stop).map((p) => ({ face: p.stop!.face, b: p.b! })) : [];
  const newPose = (): ElfPose => ({ x: 0, y: 0, face: 1, anim: "idle", t: 0, waiting: false });
  /** The elves' poses this frame: the walkers, then A and B. */
  const elfPoses = [newPose(), newPose(), newPose(), newPose(), newPose()];
  /** The squares the elves take this frame (k = r * n + c), and how many. */
  const elfSq = new Int16Array(10);
  let elfN = 0;
  const esq = { c: 0, r: 0 };
  const eahead = { x: 0, y: 0 };
  // (On the stairs and the catwalk nobody blocks anyone: one lane wide, an elf waiting for you while you waited for it stood there
  // for good (main's e2e, Nov 5: you on the east flight's low step, the pair's elf at its foot to go up). Figures pass there.)
  const elfTakes = (c: number, r: number): boolean => {
    if (isUp(lv, c, r)) return false;
    const k = r * n + c;
    for (let i = 0; i < elfN; i++) if (elfSq[i] === k) return true;
    return false;
  };
  /** You (the square you're on, leaving or stepping onto) or the boss walking in are on the square under (x, y). */
  const inElfWay = (x: number, y: number): boolean => {
    squareOf(lv, x, y, esq);
    if (isUp(lv, esq.c, esq.r)) return false;
    return figureOn(esq.c, esq.r) || (you.c === esq.c && you.r === esq.r);
  };
  const takeSq = (x: number, y: number) => {
    squareOf(lv, x, y, esq);
    const k = esq.r * n + esq.c;
    for (let i = 0; i < elfN; i++) if (elfSq[i] === k) return;
    if (elfN < elfSq.length) elfSq[elfN++] = k;
  };
  const legAt = { i: 0, u: 0 };
  const job = { anim: "idle", t: 0 };
  /** The elves a frame on: each walks on unless someone's in its way; then where each stands and the squares they take. */
  const stepElves = (dtMs: number) => {
    if (!EA || !pair) return;
    elfN = 0;
    for (let i = 0; i < walkerLoops.length; i++) {
      walkerLoops[i]!.update(dtMs, inElfWay, EF.look);
      walkerLoops[i]!.pose(elfPoses[i]!);
    }
    pair.update(dtMs, inElfWay, EF.look);
    const a = pair.pose(elfPoses[3]!, (k) => stops[k]!.face);
    const lg = pair.leg(legAt);
    const l = pair.legs[lg.i]!;
    if (l.kind === "stand" && l.stop >= 0) {
      stopJob(STOP_JOBS, lg.u, job);
      a.anim = job.anim;
      a.t = job.t;
    }
    elfB(pair, stops, EF.bBehind, EF.bMoveMs, elfPoses[4]!);
    for (let i = 0; i < 5; i++) {
      const p = elfPoses[i]!;
      takeSq(p.x, p.y);
      if (p.anim === "walk") {
        const loop = i < 3 ? walkerLoops[i]! : pair;
        if (i === 4) loop.pointAt(EF.takesAhead - EF.bBehind, eahead);
        else loop.pointAt(EF.takesAhead, eahead);
        takeSq(eahead.x, eahead.y);
      }
    }
  };
  /** A way from `from` to `to` round the elves where they are now, or null: none now. */
  const elfRoom: Room | null = EA ? { ...room, blocked: new Uint8Array(room.blocked) } : null;
  const wayRoundElves = (from: Sq, to: Sq): Sq[] | null => {
    const b = elfRoom!.blocked as Uint8Array;
    b.set(room.blocked);
    for (let i = 0; i < elfN; i++) if (elfSq[i] !== from.r * n + from.c) b[elfSq[i]!] = 1;
    return findPath(elfRoom!, from, to);
  };
  /** Your walk round the elves: re-routed when one steps into your way; waiting where you are while there's no way, and going once there is. */
  const stepYouElves = () => {
    if (!EA || R.ci) return;
    const nx = you.peek();
    if (nx && elfTakes(nx.c, nx.r)) {
      R.waitFor = you.goal();
      you.halt();
    }
    if (!R.waitFor || you.moving()) return;
    const here = you.here();
    if (here.c === R.waitFor.c && here.r === R.waitFor.r) return void (R.waitFor = null);
    const path = wayRoundElves(here, R.waitFor);
    // (On the stairs or the catwalk the only way round is back the way you came and over by the other staircase: you wait for the
    // way ahead to clear instead (Eric, Nov 5: it turned back halfway down), unless an elf is waiting for you too.)
    if (path && isUp(lv, here.c, here.r) && !(walkerLoops.some((w) => w.waiting) || pair!.waiting) && path.length > (findPath(room, here, R.waitFor)?.length ?? 0)) return;
    if (path) {
      you.go(path);
      R.waitFor = null;
    } else if (walkerLoops.some((w) => w.waiting) || pair!.waiting) {
      // (An elf waiting for you while you wait for it: you give way, standing where you are; tap again to go round.)
      R.waitFor = null;
      dest.on = false;
    }
  };
  const ELF_NAMES: readonly ElfName[] = ["red", "green", "blue", "box", "pad"];
  /** Ginger's elves where they stand this frame (their poses from stepElves), lifted by the height curve, into `crewFigs`; in his intro, the board carriers and the board too. */
  const collectElves = () => {
    for (let i = 0; i < 5; i++) {
      const fg = R.fig();
      if (!fg) return;
      const p = elfPoses[i]!;
      const fr = ef[ELF_NAMES[i]!];
      const an = fr[p.anim] ?? fr.idle!;
      const img = an.frames[frameOf(an.ms, p.t, an.loop)]!;
      const up = liftAt(lv, p.x, p.y);
      Object.assign(fg, { img, elf: true, sx: 0, sy: 0, w: img.width, h: img.height, fx: EA.chars[ELF_NAMES[i]!].foot[0], fy: EA.chars[ELF_NAMES[i]!].foot[1], k: 1, c: p.x, r: p.y, z: levelZ(p.y, up), flip: p.face < 0, up });
    }
  };
  /**
   * (Tests) Ginger's igloo: the elves (each one's foot, lift, animation, whether it's waiting for you), the squares they take, and your
   * figure as drawn in each of the last frames (`trail`: your foot in squares, your lift, your feet on screen and your draw order),
   * cleared by `clear`.
   */
  const hookElves = (clear = false) => {
    if (!testSwitchesAllowed()) return null;
    const names = ["red", "green", "blue", "box", "pad"];
    const out = {
      elves: elfPoses.map((p, i) => ({ name: names[i]!, at: [Math.round(p.x * 100) / 100, Math.round(p.y * 100) / 100], up: Math.round(liftAt(lv, p.x, p.y) * 10) / 10, anim: p.anim, waiting: p.waiting })),
      taken: Array.from(elfSq.slice(0, elfN), (k) => [k % n, Math.floor(k / n)]),
      you: [you.hereC(), you.hereR()],
      waiting: R.waitFor ? [R.waitFor.c, R.waitFor.r] : null,
      pairT: Math.round(pair!.t),
      trail: R.youTrail(clear),
    };
    return out;
  };
  return {
    step: stepElves,
    beforeYou: stepYouElves,
    noStep: elfTakes,
    way: wayRoundElves,
    waits: true,
    collect: collectElves,
    hooks: { __shopElves: hookElves },
  };
}
