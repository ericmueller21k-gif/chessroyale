/**
 * Rolling Dough's people (Nov 11; who does what: shops/zebra-scene.ts, their art: zebra-crew.ts, zebra-don.ts), as the scene of each
 * of its two rooms: in the front room the guards watching you by the door (a tapped guard tells you he's in the back), and in his
 * challenge the goons carrying the table, the chairs and the board out and setting them up on the pad; in the back room Don Dough and
 * his crew at the table, the chatter, his Challenge's talk beat, and the walk-out through the back door. Drawn from their frames, made
 * as the room loads, each by its row among the room's pieces. Moved out of ShopRoom.tsx's loop as it was, Dec 9.
 */
import type { Character } from "../../characters/sprite.ts";
import { chunk } from "../../stale.ts";
import { testSwitchesAllowed } from "../../test-switches.ts";
import { SHOP_FEEL, TOWN_FEEL } from "../feel.ts";
import { PARK_TABLE } from "../houses/park.ts";
import { CHALLENGE_FEEL } from "./challenge.ts";
import { paintTable, third } from "./intro.ts";
import type { RoomKit } from "./room-kit.ts";
import { findPath, inTalkRange, onPass, type Sq } from "./room.ts";
import { toCanvasTop, type PersonFrames, type RoomFx } from "./ShopRoom.tsx";
import { ZEBRA_BACK_LINES, pickLine } from "./zebra-lines.ts";
import { BackScene, FrontScene, SetupScene, WalkOut, ZEBRA_BACK_SET, ZEBRA_GUARDS, type BeatStep, type CarriedNow, type SceneClips, type SceneFig, type SceneSay, type SetupItem } from "./zebra-scene.ts";

/** A room's people, from their art: each one's character and the animations the room plays. */
type People = Readonly<Record<string, { readonly ch: Character; readonly anims: readonly string[] }>>;
/**
 * Someone seated at a table that stands up and is drawn after them, nearer: their part higher than the table's top (`top`, the room's
 * px over their foot) is drawn again just after the table (row `z`), so the table hides only their lap, never their head and shoulders,
 * as a table really would (the back room, Don at its head: Eric, Nov 27, "his head gets covered up"). Only while they're on their seat (`at`).
 */
interface OverTable {
  readonly who: string;
  readonly at: readonly [number, number];
  readonly z: number;
  readonly top: number;
}
interface Cast {
  people: People;
  over: OverTable | null;
  frames: Readonly<Record<string, PersonFrames>>;
}
/** Each animation a room plays, every frame, drawn once into a canvas (with its top row, for a speech bubble). */
const framesOf = (people: People): Record<string, PersonFrames> =>
  Object.fromEntries(
    Object.entries(people).map(([k, { ch, anims }]) => [
      k,
      Object.fromEntries(
        anims.map((a) => {
          const an = ch.anims[a]!;
          const drawn = an.frames.map((_, i) => toCanvasTop(ch, i, a));
          return [a, { frames: drawn.map((d) => d.c), top: drawn.map((d) => d.top), ms: an.frames.map((f) => Math.max(16, f.ms)), loop: an.loop }];
        }),
      ),
    ]),
  );
/** Each room's cast, loaded and drawn once a page. */
const casts = new Map<"front" | "back", Promise<Cast>>();
const castOf = (part: "front" | "back"): Promise<Cast> => {
  let p = casts.get(part);
  if (p) return p;
  p =
    part === "front"
      ? chunk(import("./zebra-crew.ts")).then((c) => {
          // (The guards watching you; and for his challenge's set-up, the goons who carry it out and watch: zebra-scene.ts SetupScene.)
          const people: People = {
            "guard-a": { ch: c.NPC_ZEBRA_GUARD_A, anims: ["watch", "guard", "walk", "carry"] },
            "guard-b": { ch: c.NPC_ZEBRA_GUARD_B, anims: ["watch", "guard", "walk"] },
            "crew-c": { ch: c.NPC_ZEBRA_CREW_C, anims: ["carry", "walk", "puff"] },
            "crew-d": { ch: c.NPC_ZEBRA_CREW_D, anims: ["carry", "walk", "puff"] },
            "crew-e": { ch: c.NPC_ZEBRA_CREW_E, anims: ["carry", "walk", "puff"] },
          };
          return { people, over: null, frames: framesOf(people) };
        })
      : Promise.all([chunk(import("./zebra-art.ts")), chunk(import("./zebra-crew.ts")), chunk(import("./zebra-don.ts"))]).then(([m, c, d]) => {
          // (The crew's chatter and challenge beat (`aimAt`: aiming at you), and the walk-out: zebra-scene.ts WalkOut.)
          const CREW = ["sitListen", "sitTalk", "sitArgue", "sitPuff", "standUp", "draw", "aim", "aimAt", "lower", "puff", "walk", "carry"];
          const people: People = {
            don: { ch: d.BOSS_ZEBRA, anims: ["sitListen", "sitTalk", "sitScoff", "sitRelax", "idle"] },
            "crew-c": { ch: c.NPC_ZEBRA_CREW_C, anims: CREW },
            "crew-d": { ch: c.NPC_ZEBRA_CREW_D, anims: CREW },
            "crew-e": { ch: c.NPC_ZEBRA_CREW_E, anims: CREW },
            // (The flat-cap door guard, in for your chair; the set kept before his table, the park table his front room's pad sets up.)
            "guard-a": { ch: c.NPC_ZEBRA_GUARD_A, anims: ["walk", "carry"] },
            set: { ch: PARK_TABLE, anims: ["idle"] },
          };
          return { people, over: { who: "don", at: m.SHOP_ZEBRA_BACK_SEATS.kingpin.at, z: m.SHOP_ZEBRA_BACK_TABLE_ROW, top: m.SHOP_ZEBRA_BACK_TABLE_TOP }, frames: framesOf(people) };
        });
  p.catch(() => casts.delete(part));
  casts.set(part, p);
  return p;
};

/** A room's scene (its front room's, or its back room's): its people loaded and drawn with the room, then the scene made from the room as it starts. */
export const zebraPeopleFx = (part: "front" | "back"): Promise<(R: RoomKit) => RoomFx> => castOf(part).then((cast) => (R) => peopleIn(R, part, cast));

function peopleIn(R: RoomKit, part: "front" | "back", { people, over, frames: pf }: Cast): RoomFx {
  const { g, v, pt, P, room, you, ci, marks, pose, dest, kidBox, arrive } = R;
  const SQ = TOWN_FEEL.housePxPerSquare;
  const C = CHALLENGE_FEEL;
  const def = R.loaded.def;
  const clips: SceneClips = pf ? Object.fromEntries(Object.entries(pf).map(([k, a]) => [k, Object.fromEntries(Object.entries(a).map(([n, x]) => [n, { ms: x.ms, loop: x.loop }]))])) : {};
  const sceneT0 = performance.now();
  const front = part === "front" ? new FrontScene(clips, Math.random, sceneT0) : null;
  const backScene = part === "back" ? new BackScene(clips, sceneT0) : null;
  // (His challenge, on the front room's pad: the goons carry the table, the chairs and the board out of the back door after you and him,
  // set them up and step back to watch with the fifth: zebra-scene.ts SetupScene. Their carried things and the set-up as drawn now.)
  const setup =
    part === "front" && ci && marks && arrive
      ? new SetupScene(clips, (a, b) => findPath(room, a, b), marks, arrive, ZEBRA_GUARDS[1].at, sceneT0 + C.insideMs)
      : null;
  /**
   * The back room's walk-out once his beat is over (zebra-scene.ts WalkOut), or null: the goons carry the set out of the back door, Don
   * and you following (you're walked: no taps, no keys, no cards); once you're through, the front room (`onWalkedOut`).
   */
  let walkOut: WalkOut | null = null;
  /** (Tests) Who fades through the door on the walk-out (WalkOut `fades`), worked out once. */
  let outFades: Record<string, number> | null = null;
  let youOut = false;
  let youWay: Sq[] | null = null;
  let walkedOut = false;
  /** The set's things still kept in the back room (the walk-out's `kept`; all of them until it starts). */
  const keptNow: SetupItem[] = backScene ? ["youChair", "bossChair", "table", "board"] : [];
  /**
   * The set as drawn (the park table cut in thirds: a stool, the leg; the slab's colors): the challenge's own in the front room, the back
   * room's kept before his table (its people's `set`). Null: neither.
   */
  const setImg = pf?.set?.idle?.frames[0];
  const setArt = ci ? ci.table : setImg ? { ch: PARK_TABLE, img: setImg, leg: third(setImg, 1), stool: third(setImg, 0), palette: PARK_TABLE.palette } : null;
  const carriedNow: CarriedNow[] = [];
  const sceneFigs: SceneFig[] = [];
  let say: SceneSay | null = null;
  let beat: BeatStep | null = null;
  /** The counter zebra's next line (his Talk says them in turn). */
  let saidLast: string | null = null;
  const stepScene = (now: number) => {
    if (front) {
      const h = you.here();
      // (Beside the guards, or by the back door: their lines come sooner.)
      const near = ZEBRA_GUARDS.some((q) => Math.abs(h.c - q.at[0]) <= 2 && Math.abs(h.r - q.at[1]) <= 2) || onPass(room, h.c, h.r);
      front.step(now, near);
      say = front.saying();
    } else if (backScene && !ci) {
      beat = backScene.step(now);
      say = backScene.saying(now);
      // (His beat over: the walk-out. You set off after Don, the room's way to the door and through it; once you're in the doorway the
      // room fades to the front room.)
      if (beat === "done" && !walkOut) {
        walkOut = new WalkOut(clips, now);
        dest.on = false;
        R.waitFor = null;
        // (You wait at the foot of his table, his card's spot, clear of their way out, wherever the beat left you.)
        const wait = { c: 8, r: 7 };
        if (!inTalkRange(room, you.goalC(), you.goalR())) you.go(findPath(room, you.here(), wait) ?? []);
        else if (you.moving()) you.halt();
      }
      if (walkOut) {
        walkOut.kept(now, keptNow);
        // (Then out after Don: set off at `youAt`, and not so soon you'd reach the door before he's through it.)
        if (!youOut && now >= walkOut.youAt && !you.moving()) {
          if (!youWay) {
            const door = room.pass!.inside[room.pass!.inside.length - 1]!;
            const to = room.pass!.squares.find((q) => q.c === door.c) ?? room.pass!.squares[0]!;
            youWay = [...(findPath(room, you.here(), door) ?? []), to, { c: to.c, r: to.r + 1 }];
          }
          if (now >= walkOut.donGone() - (youWay.length - 2) * C.walkStepMs) {
            youOut = true;
            you.go(youWay);
          }
        }
        if (youOut && !walkedOut && you.pose(now, pose).y >= room.pass!.squares[0]!.r - 0.3) {
          walkedOut = true;
          R.walkedOut();
        }
      }
    }
  };
  /** (Tests) A seated figure's top part drawn over its table in the last frame (RoomArt `overTable`): its frame, its rows, its row. */
  let overDrawn: { img: CanvasImageSource & { width: number; height: number }; rows: number; z: number } | null = null;
  /** (Tests) The moment the people were last placed for (the last frame drawn's, on the page's clock), and where you stood then. */
  let figsAt = 0;
  const youDrawn: [number, number] = [0, 0];
  /** Rolling Dough's people where they stand this frame, into `crewFigs` (each by its row among the pieces). */
  const collectPeople = (now: number) => {
    figsAt = now;
    overDrawn = null;
    if (!pf) return;
    if (setup) setup.figs(now, sceneFigs, carriedNow);
    else if (front) {
      you.pose(now, pose);
      front.figs(now, pose.x, pose.y, sceneFigs);
    } else if (walkOut) walkOut.figs(now, sceneFigs, carriedNow);
    else if (backScene) {
      you.pose(now, pose);
      backScene.figs(now, sceneFigs, pose.x, pose.y);
    }
    youDrawn[0] = pose.x;
    youDrawn[1] = pose.y;
    for (const p of sceneFigs) {
      if (R.figsFull()) return;
      const an = pf[p.name]?.[p.anim];
      if (!an) continue;
      const img = an.frames[p.frame]!;
      const ch = people[p.name]!.ch;
      Object.assign(R.fig()!, { img, elf: false, sx: 0, sy: 0, w: img.width, h: img.height, fx: ch.foot[0], fy: ch.foot[1], k: 1, c: p.c, r: p.r, z: p.r, flip: p.flip, up: p.up ?? 0, a: p.a ?? 1 });
      // (Seated at the table, which stands nearer and is drawn after him: his part over its top again, just after it. RoomArt `overTable`.)
      const o = over;
      const cut = o ? ch.foot[1] - o.top + (p.up ?? 0) : 0;
      if (o && p.name === o.who && Math.abs(p.c - o.at[0]) < 0.01 && Math.abs(p.r - o.at[1]) < 0.01 && cut > 0 && !R.figsFull()) {
        Object.assign(R.fig()!, { img, elf: false, sx: 0, sy: 0, w: img.width, h: Math.min(img.height, cut), fx: ch.foot[0], fy: ch.foot[1], k: 1, c: p.c, r: p.r, z: o.z, flip: p.flip, up: p.up ?? 0, a: p.a ?? 1 });
        overDrawn = { img, rows: Math.min(img.height, cut), z: o.z };
      }
    }
    if (!setArt) return;
    // (The back room's set, kept before his table until it's picked up: the stools and the table on the floor, the board on the table.)
    for (const it of keptNow) {
      if (R.figsFull()) return;
      const at = ZEBRA_BACK_SET[it];
      const img = it === "table" ? setArt.leg : it === "board" ? boardSlab() : setArt.stool;
      const fy = it === "board" ? img.height : setArt.ch.foot[1];
      Object.assign(R.fig()!, { img, elf: false, sx: 0, sy: 0, w: img.width, h: img.height, fx: img.width / 2, fy, k: 1, c: at[0], r: at[1], z: at[1] + (it === "board" ? 0.01 : 0), flip: false, up: it === "board" ? SHOP_FEEL.zebra.boardUp : 0, a: 1 });
    }
    // (What the goons carry: at their hooves, in front of them, a hair nearer than them.)
    for (const q of carriedNow) {
      if (R.figsFull()) return;
      const img = q.item === "table" ? setArt.leg : q.item === "board" ? boardSlab() : setArt.stool;
      Object.assign(R.fig()!, { img, elf: false, sx: 0, sy: 0, w: img.width, h: img.height, fx: img.width / 2, fy: img.height, k: 1, c: q.c + (q.flip ? -0.45 : 0.45), r: q.r, z: q.r + 0.01, flip: false, up: SHOP_FEEL.zebra.carryUp, a: q.a ?? 1 });
    }
  };
  let slab: HTMLCanvasElement | null = null;
  /** The board as a goon carries it: a slab of the table's palette's two squares, 8 across (made once). */
  const boardSlab = (): HTMLCanvasElement => {
    if (slab) return slab;
    const c = (slab = document.createElement("canvas"));
    c.width = 32;
    c.height = 6;
    const q = c.getContext("2d")!;
    const P = setArt!.palette;
    q.fillStyle = P["4"] ?? "#6b4a2e";
    q.fillRect(0, 2, 32, 4);
    for (let i = 0; i < 8; i++) {
      q.fillStyle = (i % 2 ? P.D : P.L) ?? (i % 2 ? "#5b3a22" : "#e8d2a8");
      q.fillRect(i * 4, 0, 4, 2);
    }
    return c;
  };
  /** His set-up on the pad: each thing as it's set down (the table's leg, the chairs, the board on the table). At the table's row. */
  const drawSetup = (now: number) => {
    if (!setup || !ci || !marks) return;
    const T = ci.table;
    const placed = setup.placed(now);
    g.imageSmoothingEnabled = false;
    const put = (img: HTMLCanvasElement, at: { c: number; r: number }, fx: number) => {
      if (!P(at.c, at.r)) return;
      const s = pt.k / SQ;
      g.drawImage(img, pt.x - fx * s, pt.y - T.ch.foot[1] * s, img.width * s, img.height * s);
    };
    if (placed.includes("bossChair")) put(T.stool, marks.bossStool, T.stool.width / 2);
    if (placed.includes("youChair")) put(T.stool, marks.youStool, T.stool.width / 2);
    if (placed.includes("table")) put(T.leg, marks.table, T.ch.foot[0] - T.leg.width);
    if (placed.includes("board") && P(marks.table.c, marks.table.r)) paintTable(g, v, marks.table.c - R.camX, R.camY - marks.table.r, T.palette, marks.layout);
  };
  const sayHead = { x: 0, y: 0, px: 0 };
  /** Where the one talking has his head on screen this frame (his bubble's tail), or false: he isn't drawn. */
  const headOf = (who: string): boolean => {
    if (who === "keeper") {
      if (!kidBox.on) return false;
      return !!Object.assign(sayHead, { x: kidBox.hx, y: kidBox.hy, px: kidBox.px });
    }
    const p = sceneFigs.find((x) => x.name === who);
    if (!p || !P(p.c, p.r)) return false;
    const ch = people[p.name]!.ch;
    const tall = (ch.foot[1] - pf![p.name]![p.anim]!.top[p.frame]!) * (pt.k / SQ);
    return !!Object.assign(sayHead, { x: pt.x, y: pt.y - tall, px: tall });
  };

  /** Rolling Dough's front room: the guard whose picture (x, y) is on (as drawn this frame, a finger's 44 px across at least), or null. */
  const guardAt = (x: number, y: number): "guard-a" | "guard-b" | null => {
    if (!front || ci) return null;
    for (const g of ZEBRA_GUARDS) {
      if (!headOf(g.name)) continue;
      const hw = Math.max(22, sayHead.px * 0.3);
      if (Math.abs(x - sayHead.x) <= hw && y >= sayHead.y && y <= sayHead.y + sayHead.px) return g.who;
    }
    return null;
  };
  /**
   * (Tests) Rolling Dough's people: each one drawn (its name, animation, frame, foot and mirroring), who's talking and what, the talk
   * beat's step, the chatter's place, and you. Null in any other room.
   */
  const hookZebra = (at?: number) => {
    if (!testSwitchesAllowed() || !pf) return null;
    // (His challenge's set-up as its clock has it at `at` (the page's clock), drawn or not: a spec checks where each goon was between two
    // frames a slow page drew far apart. Dec 15.)
    if (at !== undefined) {
      if (!setup) return null;
      const figs: SceneFig[] = [];
      setup.figs(at, figs, []);
      return { at, figs: figs.map((p) => ({ name: p.name, anim: p.anim, at: [p.c, p.r] })) };
    }
    const now = performance.now();
    you.pose(now, pose);
    return {
      part: def.part ?? "front",
      // (When the figures below were placed: the last frame drawn's moment; and where you stood in it.)
      drawnAt: figsAt,
      youDrawn: [youDrawn[0], youDrawn[1]],
      figs: sceneFigs.map((p) => ({ name: p.name, anim: p.anim, frame: p.frame, at: [p.c, p.r], flip: p.flip })),
      say,
      beat,
      // (Each step's length, ms: a spec excuses a step only when no frame was drawn for that long, e2e/helpers.ts stepsDrawn.)
      steps: backScene?.stepLengths() ?? null,
      chatter: backScene?.where() ?? null,
      you: [pose.x, pose.y],
      // (The walk-out: whether it's on, the set's things still kept, what's carried where, how solid, and who fades through the door.)
      out: walkOut ? { kept: keptNow.slice(), carried: carriedNow.map((q) => ({ item: q.item, at: [q.c, q.r], a: q.a ?? 1 })), fades: (outFades ??= walkOut.fades()) } : null,
      alpha: Object.fromEntries(sceneFigs.map((p) => [p.name, p.a ?? 1])),
      // (Don's part drawn over his table, seated: its rows from his frame's top, and where in them his drawing starts (its first row with
      // a pixel), so a test reads how much of him shows over the table. RoomArt `overTable`.)
      over: overDrawn ? { z: overDrawn.z, rows: overDrawn.rows, from: firstRow(overDrawn.img) } : null,
    };
  };
  /** (Tests) The first row of a picture with a pixel in it. */
  const firstRow = (img: CanvasImageSource & { width: number; height: number }): number => {
    const c = document.createElement("canvas");
    c.width = img.width;
    c.height = img.height;
    const q = c.getContext("2d")!;
    q.drawImage(img, 0, 0);
    const d = q.getImageData(0, 0, c.width, c.height).data;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3]! > 0) return y;
    return c.height;
  };
  return {
    step: (_dtMs, now) => stepScene(now),
    collect: collectPeople,
    // (His walk-out: you're walked, at the challenge's pace: no taps, no keys, no cards.)
    hold: () => !!walkOut,
    pace: () => (walkOut ? C.walkStepMs : null),
    // (From his Challenge on: his beat, the walk-out.)
    noCards: () => !!backScene?.talking(),
    atTable: drawSetup,
    keeperTalks: () => !ci && say?.who === "keeper",
    // (A guard's or the counter zebra's line, the back table's chatter, the talk beat's lines. In Don Dough's challenge, Beanie's line
    // after his pop, over him where he watches: intros/zebra.ts's `crewLine` beat.)
    labels: () => {
      if (!ci && say && headOf(say.who)) R.drawBubble(say.text, sayHead.x, sayHead.y, sayHead.px);
      if (setup && ci?.def.crewLine && R.introNow?.cast?.crewLine?.on && headOf("crew-e")) R.drawBubble(ci.def.crewLine, sayHead.x, sayHead.y, sayHead.px);
    },
    tapKey: (x, y) => {
      const gd = guardAt(x, y);
      return gd ? `zebra-${gd}` : null;
    },
    // (The front room: a tapped guard tells you he's in the back. You stay where you are.)
    tap: (x, y) => {
      const gd = guardAt(x, y);
      if (!gd) return false;
      front!.guard(performance.now(), gd, (saidLast = pickLine(ZEBRA_BACK_LINES, saidLast)));
      return true;
    },
    // (Talk with no crate, the counter zebra: he says his next line. The card stays open.)
    talk: () => {
      if (front && def.says?.length) front.keeper(performance.now(), (saidLast = pickLine(def.says, saidLast)));
    },
    // (Don Dough's Challenge: his card steps aside and his beat plays (once a visit), then the walk-out, then the challenge.)
    challenge: () => {
      if (!backScene || backScene.talking()) return false;
      backScene.talk(performance.now());
      return true;
    },
    // (The front room: the middle of the part of a guard's tap box (`guardAt`, head to feet) that's on screen this frame. On a
    // computer, with the camera at rest on you in the middle of the room, his feet are below the room's bottom edge: his middle was
    // off screen and this said null while a finger could still tap his head and chest; Nov 12.)
    hookAt: (kind) => {
      if (kind !== "guard-a" && kind !== "guard-b") return undefined;
      if (!front || !headOf(kind)) return null;
      const y0 = Math.max(sayHead.y, 0);
      const y1 = Math.min(sayHead.y + sayHead.px, R.H);
      return sayHead.x > 0 && sayHead.x < R.W && y1 - y0 >= 12 ? { x: sayHead.x, y: (y0 + y1) / 2 } : null;
    },
    hooks: { __shopZebra: hookZebra },
  };
}
