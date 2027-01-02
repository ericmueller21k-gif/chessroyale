/**
 * Part 3's way in (docs/areas/tutorial-town.md): the small empty town, where a shadow figure walks you to Hollow and his own challenge plays, down
 * to black. The part (tutorial/boss/) runs these steps before its own, which begin on that black. The figure's drawing and the town are
 * scene.ts and place.ts; the screen is TownView.tsx. Nothing here talks to a server.
 */
import { loadWords } from "../../i18n/index.ts";
import type { LoadedIntro } from "../../town/shops/intro.ts";
import type { LoadedRoom, ShopRoom } from "../../town/shops/ShopRoom.tsx";
import { play, warmSounds } from "../../sound.ts";
import type { Step, TutorialContext } from "../types.ts";
import type { Spot } from "./place.ts";
import { TownScene } from "./scene.ts";

/** What the town's screen shows: the street, his door closing in, his room with his challenge, then black (the fight's helper goes on from it). */
export type TownPhase = "street" | "door" | "room" | "black";
/** The bubble up: Hollow's line (a key), or the shadow's moving dots (null). */
export interface TownBubble {
  who: "shadow" | "hollow";
  line: string | null;
}
export interface TownDemo {
  ctx: TutorialContext;
  /** Null: the device can't draw the town (no WebGL), and part 3 begins at the fight. */
  scene: TownScene | null;
  phase: TownPhase;
  bubble: TownBubble | null;
  room: HollowRoom | null;
  /** The room is up (its first frames drawn), and his challenge has played to its end. */
  onRoom: () => void;
  onRoomDone: () => void;
}
interface HollowRoom {
  room: LoadedRoom;
  intro: LoadedIntro;
  View: typeof ShopRoom;
}

/** This part's own times (ms). */
const T = {
  /** The shadow sets off, and you go after him this much later. */
  after: 300,
  /** He stops, and a breath before the narrator speaks. */
  breath: 350,
  /** And at most this much more for the camera's glide to end. */
  rest: 2000,
  /** The dots, and each of Hollow's two lines. */
  dots: 1500,
  says: 2300,
  fade: 900,
  /** The view goes into his door as it goes black. */
  door: 700,
  /** At most this long for his room to load behind the black, and for his challenge to play: then on to the fight anyway. */
  loadMax: 8000,
  roomMax: 40_000,
} as const;
const KEY = (name: string) => `tutorial.boss.town-${name}`;
/** How far short of the lit square you stop as you follow him (squares). */
const SHORT = 2;

let ready: TownScene | null = null;
/** The device can draw the town. Without WebGL there's no town: the piece then has no steps and the part begins at the fight. */
const canDraw = ((): boolean => {
  if (typeof document === "undefined") return true;
  const gl = document.createElement("canvas").getContext("webgl2");
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return !!gl;
})();
let hollowRoom: Promise<HollowRoom | null> | null = null;
/** Hollow's cave and his challenge, as the town loads them: fetched while you walk. Null: it didn't load, and the part goes on without it. */
const loadHollow = (): Promise<HollowRoom | null> =>
  (hollowRoom ??= Promise.all([import("../../town/shops/ShopRoom.tsx"), import("../../town/shops/intro.ts"), loadWords(["town"])])
    .then(async ([r, i]) => {
      const [room, intro] = await Promise.all([r.loadRoom("hollow"), i.loadIntro("hollow")]);
      return intro ? { room, intro, View: r.ShopRoom } : null;
    })
    .catch(() => null)
    .then((got) => (got || (hollowRoom = null), got)));

/** The town with everything it draws ready. Fails if its pictures don't load (the kit offers to try again). */
export async function loadTown(): Promise<void> {
  if (canDraw && (!ready || ready.gone)) ready = await TownScene.start(document.createElement("canvas"));
}

/** The town as it opens (the piece's `open`). */
export function openTown(ctx: TutorialContext): TownDemo {
  const scene = ready;
  ready = null;
  const d: TownDemo = { ctx, scene, phase: scene ? "street" : "black", bubble: null, room: null, onRoom: () => {}, onRoomDone: () => {} };
  if (scene) {
    warmSounds(["hollowWhisper"]);
    void loadHollow();
    const { you, hide } = scene.place.stops;
    scene.you.put(you);
    scene.shadow.put(hide);
    scene.look({ x: you.x + 1, y: you.y }, true);
    scene.youOn = false;
    // (Left or skipped in his room: his challenge and its sounds stop. The town's canvas goes with the screen, TownView.tsx.)
    ctx.onLeave(() => {
      if (d.phase !== "street") (d.phase = "black"), (d.room = null);
    });
  }
  return d;
}

/** The shadow walks to `him`; you, if you go too, to `you` a moment after and there as he is. The camera ends at `cam`. */
async function walk(d: TownDemo, him: Spot | null, you: Spot | null, cam: Spot): Promise<void> {
  const { ctx } = d;
  const s = d.scene!;
  // (Going ahead to a later step, nobody sees the walk: they're there at once, the camera too.)
  const still = ctx.reduced || ctx.ahead();
  if (!still) {
    let ms = 0;
    if (him) s.shadow.walk(him, (ms = s.shadow.time(him)));
    if (you) {
      const late = him ? T.after : 0;
      ms = Math.max(ms, late + (him ? 0 : s.you.time(you)));
      if (late) await ctx.wait(late);
      s.you.walk(you, ms - late);
      s.along(cam.x - you.x);
      ms -= late;
    } else s.look(cam);
    await ctx.wait(ms);
  }
  if (him) s.shadow.put(him);
  if (you) s.you.put(you);
  s.look(cam, still);
  await ctx.wait(T.breath);
  // (The camera comes to rest before he speaks: his box stands beside what's lit, on a screen that isn't moving.)
  for (let n = 0; n < T.rest / 40 && !s.still; n++) await ctx.wait(40);
}
const say = async (d: TownDemo, who: TownBubble["who"], line: string | null, ms: number) => {
  d.bubble = { who, line };
  if (line) play("hollowWhisper");
  d.ctx.redraw();
  await d.ctx.wait(ms);
};
/** Tapping the lit square: your pawn walks onto it. */
const onto = async (d: TownDemo, cam: Spot) => {
  const s = d.scene!;
  const to = s.lit!;
  s.lit = null;
  await walk(d, null, to, cam);
};

/** Hollow's door, his room and his challenge, then black. In a room that doesn't load, black alone. */
async function goIn(d: TownDemo): Promise<void> {
  const { ctx } = d;
  const to = (p: TownPhase) => {
    d.phase = p;
    ctx.redraw();
  };
  d.bubble = null;
  to("door");
  await ctx.wait(T.door);
  const room = await Promise.race([loadHollow(), ctx.wait(T.loadMax).then(() => null)]);
  if (room) {
    d.room = room;
    const done = new Promise<void>((r) => (d.onRoomDone = r));
    to("room");
    await Promise.race([done, ctx.wait(T.roomMax)]);
  }
  d.room = null;
  to("black");
}

const step = (id: string, s: Omit<Step<TownDemo>, "id">): Step<TownDemo> => ({ id: `town-${id}`, ...s });
const stops = (d: TownDemo) => d.scene!.place.stops;
/** He walks on and you follow. The square beside him lights as he stops, with you a couple of squares short of it. */
const lead = async (d: TownDemo, to: { shadow: Spot; you: Spot }) => {
  await walk(d, to.shadow, { x: to.you.x - SHORT, y: to.you.y }, { x: to.you.x + 0.4, y: to.you.y });
  d.scene!.turn("side", true);
  d.scene!.lit = to.you;
  // (Drawn before he speaks, so his box is beside it from the start.)
  await d.ctx.wait(40);
};

const STEPS: readonly Step<TownDemo>[] = [
  step("welcome", {
    say: [KEY("welcome-1"), KEY("welcome-2"), KEY("welcome-3")],
    before: async (d) => {
      await d.ctx.pawn.flyTo("town-you");
      d.scene!.youOn = true;
    },
  }),
  step("shadow", {
    say: [KEY("shadow-1"), KEY("shadow-2")],
    light: "town-shadow",
    before: async (d) => {
      d.scene!.show(true, d.ctx.reduced);
      await walk(d, stops(d).meet, null, { x: stops(d).you.x + 1, y: stops(d).you.y });
      d.scene!.turn("front");
    },
  }),
  step("walk-1", { say: KEY("walk"), only: "town-square", before: (d) => lead(d, stops(d).moo), after: (d) => onto(d, { x: stops(d).moo.you.x + 1, y: stops(d).moo.you.y }) }),
  step("moo", { say: KEY("moo"), light: "town-moo" }),
  step("walk-2", {
    say: KEY("stay"),
    only: "town-square",
    before: (d) => lead(d, stops(d).hollow),
    after: async (d) => {
      d.scene!.hollowOut(true, d.ctx.reduced);
      await onto(d, { x: (stops(d).hollow.you.x + stops(d).hollow.boss.x) / 2 + 0.4, y: stops(d).hollow.you.y });
    },
  }),
  step("hollow", { say: [KEY("hollow-1"), KEY("hollow-2")], light: "town-hollow", before: (d) => d.scene!.turn("side") }),
  step("talk", {
    say: KEY("talk"),
    before: async (d) => {
      await say(d, "shadow", null, T.dots);
      await say(d, "hollow", KEY("hollow-says-1"), T.says);
      await say(d, "shadow", null, T.dots);
      await say(d, "hollow", KEY("hollow-says-2"), T.says);
    },
  }),
  step("goodbye", {
    say: [KEY("goodbye-1"), KEY("goodbye-2")],
    before: async (d) => {
      d.bubble = null;
      d.scene!.turn("front");
      d.scene!.show(false);
      d.ctx.redraw();
      await d.ctx.wait(T.fade);
      d.scene!.show(false, true);
    },
  }),
  step("in", { before: goIn }),
];
export const townSteps = canDraw ? STEPS : [];
/** What he says in the beam of light before the town comes up (the part's `opening`). */
export const TOWN_OPENING = [KEY("hello")] as const;
