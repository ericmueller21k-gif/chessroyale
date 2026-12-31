/**
 * Grex's crew in his warehouse (Nov 4; shops/grex-crew.ts, their places: shops/grex-art.ts, their baked sheets:
 * grex-crew-sheets.ts), as his room's scene: the scissor lift and the forklift on their loops (they wait for anyone in their way),
 * the idle crew at their places; in his intro they stop work and come round the table to watch (his dealer, the Shopkeeper, with
 * them). Drawn from their sheets, 1:1 at the room's scale, each by its row among the pieces. Moved out of ShopRoom.tsx's loop as it
 * was, Dec 9.
 */
import { testSwitchesAllowed } from "../../test-switches.ts";
import { SHOP_FEEL, TOWN_FEEL } from "../feel.ts";
import { CHALLENGE_FEEL } from "./challenge.ts";
import { SHOP_GREX_CREW, SHOP_GREX_FORK_PATH, SHOP_GREX_LIFT_PATH, SHOP_GREX_PALLET_AT, SHOP_GREX_SHELF_SLOT } from "./grex-art.ts";
import { CREW_FORK_AT, CREW_SHEETS, CREW_STEP_OFF, type CrewName } from "./grex-crew-sheets.ts";
import { Machine, along, forkLegs, frameOf, liftLegs, routeLength, type MachinePose, type Sq as CrewSq, type Waypoint } from "./grex-crew.ts";
import { playCue, type CrewKey } from "./intro.ts";
import type { RoomKit } from "./room-kit.ts";
import { findPath, type Room, type Sq } from "./room.ts";
import { picture, type RoomFx } from "./ShopRoom.tsx";

interface CrewPlaces {
  liftPath: readonly Waypoint[];
  forkPath: readonly Waypoint[];
  /** The idle crew's places (a figure's foot, squares) and facing (1 east), and the machines' homes. */
  places: Readonly<Record<"leaner-a" | "leaner-b" | "crew-c" | "crew-d", { readonly at: readonly [number, number]; readonly face: number }>>;
  palletAt: readonly [number, number];
  shelf: { readonly col: number; readonly row: number; readonly lift: number };
}
const CREW: CrewPlaces = { liftPath: SHOP_GREX_LIFT_PATH, forkPath: SHOP_GREX_FORK_PATH, places: SHOP_GREX_CREW, palletAt: SHOP_GREX_PALLET_AT, shelf: SHOP_GREX_SHELF_SLOT };
const CREW_URL: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob<string>("./grex-crew/*.png", { eager: true, query: "?url", import: "default" })).map(([path, url]) => [path.replace(/^.*\/|\.png$/g, ""), url]),
);
/** Their nine baked sheets (their pictures loaded), once a page; null: not loaded yet. */
let sheets: Readonly<Record<CrewName, HTMLImageElement>> | null = null;
let loading: Promise<Readonly<Record<CrewName, HTMLImageElement>>> | null = null;
const loadSheets = () =>
  (loading ??= Promise.all((Object.keys(CREW_SHEETS) as CrewName[]).map((k) => picture(CREW_URL[k]!, `the ${k} sheet`).then((img) => [k, img] as const)))
    .then((l) => (sheets = Object.fromEntries(l) as Record<CrewName, HTMLImageElement>))
    .catch((e) => {
      loading = null;
      throw e;
    }));

/** His room's scene: the crew's sheets loaded with the room, then the scene made from the room as it starts. */
export const grexCrewFx = (): Promise<(R: RoomKit) => RoomFx> => loadSheets().then((imgs) => (R) => crewIn(R, imgs));

/** (Tests) The crew drawn last frame: each one's sheet's row's animation, where (squares), mirrored, raised. */
export const crewSeen = (R: RoomKit) =>
  R.figsDrawn().map((fg) => {
    const name = fg.img === R.loaded.kid.img ? "dealer" : (Object.keys(CREW_SHEETS) as CrewName[]).find((k) => sheets?.[k] === fg.img) ?? "?";
    const anims = name === "dealer" ? { idle: { row: 0 }, walk: { row: 1 } } : (CREW_SHEETS[name as CrewName].anims as Record<string, { row: number }>);
    const anim = Object.entries(anims).find(([, a]) => a.row * fg.h === fg.sy)?.[0] ?? "?";
    return { name, anim, frame: Math.round(fg.sx / fg.w), at: [Math.round(fg.c * 100) / 100, Math.round(fg.r * 100) / 100], flip: fg.flip, up: fg.up };
  });

function crewIn(R: RoomKit, imgs: Readonly<Record<CrewName, HTMLImageElement>>): RoomFx {
  const { room, you, ci, figureOn, kidSquares } = R;
  const n = room.n;
  const SQ = TOWN_FEEL.housePxPerSquare;
  const S = SHOP_FEEL;
  const C = CHALLENGE_FEEL;
  const def = R.loaded.def;
  const loaded = { crew: imgs, kid: R.loaded.kid };
  const sheet = loaded.kid.sheet;
  const cw = CREW;
  // (His idle crew stand on their squares: nobody walks through them. His machines and the floor pallet block where they are now:
  // crewTakes.)
  for (const k of ["leaner-a", "leaner-b", "crew-c", "crew-d"] as const) room.blocked[cw.places[k].at[1] * n + cw.places[k].at[0]] = 1;
  const KC = C.crew;
  const lift = cw ? new Machine("lift", liftLegs(cw.liftPath, S.crew)) : null;
  const fork = cw ? new Machine("forklift", forkLegs(cw.forkPath, S.crew)) : null;
  const liftPose: MachinePose = { c: 0, r: 0, anim: "idle", frame: 0, flip: false, waiting: false };
  const forkPose: MachinePose = { c: 0, r: 0, anim: "idle", frame: 0, flip: false, waiting: false };
  /** The floor pallet's square (the forklift's loop picks it up there and sets it down again). */
  const palletSq = cw ? { c: Math.round(cw.palletAt[0]), r: Math.round(cw.palletAt[1]) } : { c: -1, r: -1 };
  /** A machine or the pallet on the floor takes the square now: nobody walks onto it. */
  const crewTakes = (c: number, r: number): boolean =>
    !!cw && (lift!.occupies(c, r) || fork!.occupies(c, r) || (fork!.pallet === "floor" && c === palletSq.c && r === palletSq.r));
  /** A way from `from` to `to` round the machines and the pallet where they are now (else the room's own way: you stop if one's in it). */
  const crewRoom: Room | null = cw ? { ...room, blocked: new Uint8Array(room.blocked) } : null;
  const findWay = (from: Sq, to: Sq): Sq[] | null => {
    if (!crewRoom) return findPath(room, from, to);
    const b = crewRoom.blocked as Uint8Array;
    b.set(room.blocked);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (crewTakes(c, r)) b[r * n + c] = 1;
    return findPath(crewRoom, from, to) ?? findPath(room, from, to);
  };
  const sheetAnim = (name: CrewName, anim: string) => (CREW_SHEETS[name].anims as Record<string, { row: number; loop: boolean; ms: readonly number[]; cues: readonly (string | null)[] }>)[anim]!;
  /** Adds a frame of a crew sheet (its foot at c, r). */
  const addCrew = (name: CrewName, anim: string, frame: number, c: number, r: number, flip: boolean, z = r, up = 0) => {
    const fg = R.fig();
    if (!fg) return;
    const sh = CREW_SHEETS[name];
    const a = sheetAnim(name, anim);
    Object.assign(fg, { img: loaded.crew[name], elf: false, sx: frame * sh.w, sy: a.row * sh.h, w: sh.w, h: sh.h, fx: sh.foot[0], fy: sh.foot[1], k: 1, c, r, z, flip, up });
  };
  /** Adds a frame of the dealer's sheet (the Shopkeeper's: its idle row 0, walk row 1), at his size. */
  const addDealer = (row: 0 | 1, frame: number, c: number, r: number, flip: boolean) => {
    const fg = R.fig();
    if (!fg) return;
    Object.assign(fg, { img: loaded.kid.img, elf: false, sx: frame * sheet.w, sy: row * sheet.h, w: sheet.w, h: sheet.h, fx: sheet.foot[0], fy: sheet.foot[1], k: (kidSquares * SQ) / sheet.h, c, r, z: r, flip, up: 0 });
  };
  /** The pallet with the forklift (`at` its pose): on its forks, on the shelf (eased the last few px onto the slot), or on the floor. */
  const addPallet = (at: MachinePose) => {
    const F = CREW_SHEETS.forklift;
    const onForks = (anim: string, frame: number) => {
      const p = CREW_FORK_AT[anim]?.[frame] ?? CREW_FORK_AT.idle![0]!;
      return { c: at.c + (p[0] - F.foot[0]) / SQ, up: F.foot[1] - p[1] };
    };
    const since = fork!.clock - fork!.palletSince;
    const ease = Math.min(1, Math.max(0, since / S.crew.palletEaseMs));
    if (fork!.pallet === "forks") {
      const p = onForks(at.anim, at.frame);
      // (Just lifted off the shelf: eased from the slot's middle onto the forks.)
      const c = fork!.palletSince > -Infinity && ease < 1 && at.anim === "lift" ? cw!.shelf.col + (p.c - cw!.shelf.col) * ease : p.c;
      addCrew("pallet", "idle", 0, c, at.r, false, at.r + 0.001, p.up);
    } else if (fork!.pallet === "shelf") {
      const from = onForks("set", 1).c;
      addCrew("pallet", "idle", 0, from + (cw!.shelf.col - from) * ease, cw!.shelf.row, false, cw!.shelf.row + 0.002, cw!.shelf.lift);
    } else addCrew("pallet", "idle", 0, cw!.palletAt[0], cw!.palletAt[1], false);
  };
  /** Each idle crew member's loop starts at its own place in it (so they don't move as one). */
  const OFFSET: Readonly<Record<string, number>> = { "leaner-a": 0, "leaner-b": 700, "crew-c": 300, "crew-d": 1100 };
  const IDLE = ["leaner-a", "leaner-b", "crew-c", "crew-d"] as const;
  /** The crew walking over in his intro: each one's way (from where he set off, round the table's north side, to his spot), when he goes (ms after the stop), how fast. */
  interface Walk {
    key: CrewKey;
    pts: CrewSq[];
    start: number;
    speed: number;
    spot: readonly [number, number];
    face: number;
    lastFrame: number;
  }
  let walks: Walk[] | null = null;
  const at3 = { c: 0, r: 0, face: 1 as 1 | -1, done: false };
  let lastStep = -Infinity;
  /** The crew stop (his intro): the machines park where they are, each walker's way is set from where he is. */
  const planCrew = () => {
    const cr = ci?.crew;
    if (!cr || !cw || !ci?.anims) return;
    lift!.stop();
    fork!.stop();
    lift!.pose(liftPose);
    fork!.pose(forkPose);
    const rise = ci.anims && "rise" in ci.anims ? ci.anims.rise.reduce((a, b) => a + b, 0) : 0;
    const off = (sheet: CrewName) => sheetAnim(sheet, "stepOff").ms.reduce((a, b) => a + b, 0);
    const wake = sheetAnim("crew-d", "wake").ms.reduce((a, b) => a + b, 0);
    const from: Record<CrewKey, CrewSq> = {
      "lift-guy": { c: liftPose.c + ((liftPose.flip ? -1 : 1) * CREW_STEP_OFF.lift[0]) / SQ, r: liftPose.r + CREW_STEP_OFF.lift[1] / SQ },
      "fork-guy": { c: forkPose.c + CREW_STEP_OFF.forklift[0] / SQ, r: forkPose.r + CREW_STEP_OFF.forklift[1] / SQ },
      "leaner-a": { c: cw.places["leaner-a"].at[0], r: cw.places["leaner-a"].at[1] },
      "leaner-b": { c: cw.places["leaner-b"].at[0], r: cw.places["leaner-b"].at[1] },
      "crew-c": { c: cw.places["crew-c"].at[0], r: cw.places["crew-c"].at[1] },
      "crew-d": { c: cw.places["crew-d"].at[0], r: cw.places["crew-d"].at[1] },
      dealer: { c: def.at[0], r: def.at[1] },
    };
    walks = (Object.keys(cr.spots) as CrewKey[]).map((key) => {
      const own = KC.setOffMs + cr.setoff[key];
      // (The machine guys once they're off; the dozer once he's awake.)
      const start = key === "lift-guy" ? Math.max(own, off("lift")) : key === "fork-guy" ? Math.max(own, off("forklift")) : key === "crew-d" ? own + wake : own;
      const spot = cr.spots[key];
      const pts = [from[key], ...KC.via[key].map(([c, r]) => ({ c, r })), { c: spot.at[0], r: spot.at[1] }];
      // (At least `speed`; faster if he must, to be at his spot by the time your lift locks.)
      const left = Math.max(500, KC.setOffMs + KC.walkMs + rise - start);
      return { key, pts, start, speed: Math.max(KC.speed, routeLength(pts) / (left / 1000)), spot: spot.at, face: spot.face, lastFrame: -1 };
    });
  };
  /** The machines a frame on (until the crew stop in his intro). */
  const stepCrew = (dtMs: number, now: number) => {
    if (!cw) return;
    const cn = R.introNow?.crew;
    if (cn && cn.stopped >= 0) {
      if (!walks) planCrew();
      stepWalkSounds(cn.stopped, now);
      return;
    }
    lift!.update(dtMs, figureOn);
    fork!.update(dtMs, figureOn);
  };
  /** The crew's steps as they walk over: each walk frame's `step` cue, at most one a `stepGapMs`. */
  const stepWalkSounds = (since: number, now: number) => {
    if (!walks || !ci) return;
    for (const w of walks) {
      const t = since - w.start;
      if (t < 0) continue;
      along(w.pts, w.speed, t, at3);
      if (at3.done) continue;
      const ms = w.key === "dealer" ? sheet.ms.walk : sheetAnim(crewSheet(w.key), "walk").ms;
      const fr = frameOf(ms, t, true);
      if (fr === w.lastFrame) continue;
      w.lastFrame = fr;
      const cue = w.key === "dealer" ? (fr === 0 || fr === 3 ? "step" : null) : sheetAnim(crewSheet(w.key), "walk").cues[fr];
      if (cue && now - lastStep >= KC.stepGapMs) {
        lastStep = now;
        playCue(ci, cue);
      }
    }
  };
  const crewSheet = (k: CrewKey): CrewName => (k === "lift-guy" ? "lift-guy" : k === "fork-guy" ? "fork-guy" : k === "dealer" ? "crew-c" : k);
  /** Who of the crew stands where this frame (each a frame of its sheet), into `crewFigs`. */
  const collectCrew = (now: number) => {
    if (!cw || !loaded.crew) return;
    const cn = R.introNow?.crew;
    const stopped = cn && cn.stopped >= 0 && walks ? cn.stopped : -1;
    lift!.pose(liftPose);
    fork!.pose(forkPose);
    if (stopped < 0) {
      for (const k of IDLE) {
        const pl = cw.places[k];
        const a = sheetAnim(k, "idle");
        // (The dozer on his pallet: drawn after it.)
        addCrew(k, "idle", frameOf(a.ms, now + OFFSET[k]!, true), pl.at[0], pl.at[1], pl.face < 0, pl.at[1] + (k === "crew-d" ? 0.005 : 0));
      }
      addCrew("lift", liftPose.anim, liftPose.frame, liftPose.c, liftPose.r, liftPose.flip);
      addCrew("forklift", forkPose.anim, forkPose.frame, forkPose.c, forkPose.r, false);
      addPallet(forkPose);
      // (In his challenge, before the stop, the dealer stands in his corner too.)
      if (ci) addDealer(0, frameOf(sheet.ms.idle, now, true), def.at[0], def.at[1], !!def.flip);
      return;
    }
    // His intro, from the stop: the machines park (their guys step off), each of the crew goes when it's his turn.
    for (const [name, pose] of [["lift", liftPose], ["forklift", forkPose]] as const) {
      const so = sheetAnim(name, "stepOff");
      const len = so.ms.reduce((a, b) => a + b, 0);
      const anim = stopped < len ? "stepOff" : "parked";
      const fr = anim === "stepOff" ? frameOf(so.ms, stopped, false) : 0;
      addCrew(name, anim, fr, pose.c, pose.r, name === "lift" && pose.flip);
      if (name === "forklift") addPallet({ ...pose, anim, frame: fr });
    }
    const wakeA = sheetAnim("crew-d", "wake");
    const wakeLen = wakeA.ms.reduce((a, b) => a + b, 0);
    for (const w of walks!) {
      const t = stopped - w.start;
      if (t < 0) {
        // (Not his turn yet: the machine guys are still climbing off (their machines' frames); the dozer waking; the rest as they were.)
        if (w.key === "lift-guy" || w.key === "fork-guy") continue;
        if (w.key === "dealer") addDealer(0, frameOf(sheet.ms.idle, now, true), def.at[0], def.at[1], !!def.flip);
        else if (w.key === "crew-d") addCrew("crew-d", "wake", frameOf(wakeA.ms, stopped, false), w.pts[0]!.c, w.pts[0]!.r, false, w.pts[0]!.r + 0.005);
        else addCrew(w.key, "idle", 0, w.pts[0]!.c, w.pts[0]!.r, cw.places[w.key].face < 0);
        continue;
      }
      along(w.pts, w.speed, t, at3);
      const flip = (at3.done ? w.face : at3.face) < 0;
      if (w.key === "dealer") {
        if (at3.done) addDealer(0, frameOf(sheet.ms.idle, now, true), at3.c, at3.r, flip);
        else addDealer(1, frameOf(sheet.ms.walk, t, true), at3.c, at3.r, flip);
        continue;
      }
      const name = crewSheet(w.key);
      if (at3.done) addCrew(name, "watch", frameOf(sheetAnim(name, "watch").ms, now + (OFFSET[w.key] ?? 400), true), at3.c, at3.r, flip);
      else addCrew(name, "walk", frameOf(sheetAnim(name, "walk").ms, t, true), at3.c, at3.r, flip);
      void wakeLen;
    }
  };
  /**
   * (Tests) Grex's machines and crew in his shop: each machine's foot, animation, whether it's waiting for someone in its way, the
   * squares it takes; the pallet; every figure drawn.
   */
  const hookCrew = () => {
    if (!testSwitchesAllowed() || !cw) return null;
    lift!.pose(liftPose);
    fork!.pose(forkPose);
    const m = (p: MachinePose, mc: Machine) => ({ at: [Math.round(p.c * 100) / 100, Math.round(p.r * 100) / 100], anim: p.anim, waiting: p.waiting, leg: mc.i });
    return { lift: m(liftPose, lift!), forklift: m(forkPose, fork!), pallet: fork!.pallet, figs: crewSeen(R), you: [you.hereC(), you.hereR()] };
  };
  return {
    step: stepCrew,
    // (One in your way (a machine, the pallet on the floor) and you stop where you are; tap again to go round.)
    beforeYou: () => {
      if (ci) return;
      const nx = you.peek();
      if (nx && crewTakes(nx.c, nx.r)) you.halt();
    },
    way: findWay,
    collect: collectCrew,
    // (In his challenge his dealer is one of the crew, who come over to watch.)
    hideKeeper: () => !!ci,
    hooks: { __shopCrew: hookCrew },
  };
}
