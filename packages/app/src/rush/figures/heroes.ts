/**
 * Bosses and champions on Rush's board: their own drawings, whole, at board size, with a rim in their side's color. Their pictures come
 * painted, a small file each (heroes/<id>.txt, from hero-art.ts): `loadHeroes` fetches them, `heroSteps` colors them ahead, and `drawHero`
 * draws one that's in, and nothing for one that isn't.
 */
import type { Side } from "../../../../chess/src/rush/types.ts";
import { copy, forget, keep, lookOf, WOKEN_MS, type Cell } from "./figure.ts";
import { TINTS } from "./palette.ts";
import { HERO_GOING_MS } from "./pose.ts";
import { inkKey, readShapes, RIM_KEY, type Shape } from "./shape-art.ts";

/** Frozen, he's ice and stands still; struck, he's white for a moment; out of wind, he's gray. (Upgrades are for pieces.) */
export type HeroLook = keyof typeof TINTS;
export type HeroState = "drop" | "walk" | "push" | "hurt" | "stopped" | "going" | "act" | "tired" | "woken" | "cry" | "rest" | "crank" | "cast" | "ult";
/** From the sky to the ground: he lands at `HERO_LANDS`, for the stomp ring and the shake. */
export const HERO_LANDS = 380;
export const HERO_DROP_MS = 620;
/** How tall he stands, in squares. */
const TALL = 1.75;
const RIM: readonly [string, string] = ["7db4ffff", "ff5a5aff"];

export type HeroAnim = "stopped" | "walk" | "hurt" | "act" | "going" | "cast" | "ult";
export interface HeroPlay {
  ms: readonly number[];
  pics: readonly number[];
  /** A cast's or an ult's: the ms in it where it lands. */
  strike?: number;
}
/** The first line of a hero's file. */
export interface HeroFile {
  /** Head to feet, in his drawing's pixels. */
  tall: number;
  /** rrggbbaa, each one's key in his pictures by its place (`inkKey`). */
  colors: readonly string[];
  /** The way he looks as he's drawn. One who looks at you is never turned: Big Boy's shirt has his name on it. */
  faces: "left" | "right" | "front";
  /** Each frame's time and its picture's number. A boss has a cast and an ult, a champion of the shop an act. */
  anims: Partial<Record<HeroAnim, HeroPlay>>;
}
interface Hero extends HeroFile {
  pics: Shape[];
  inks: Map<string, Uint32Array>;
}
const heroes = new Map<string, Hero>();
const FILES = import.meta.glob<string>("./heroes/*.txt", { query: "?url", import: "default", eager: true });

export function readHero(text: string): Hero {
  const line = text.indexOf("\n");
  return { ...(JSON.parse(text.slice(0, line)) as HeroFile), pics: [...readShapes(text.slice(line + 1)).values()].map((pic) => pic()), inks: new Map() };
}

/** Brings these heroes in. One whose file won't come is left out: the screen draws its stand-in for him. */
export async function loadHeroes(ids: readonly string[]): Promise<void> {
  await Promise.all(
    ids.map(async (id) => {
      const file = FILES[`./heroes/${id}.txt`];
      if (heroes.has(id) || !file) return;
      const text = await fetch(file).then((r) => (r.ok ? r.text() : null)).catch(() => null);
      if (text) heroes.set(id, readHero(text));
    }),
  );
}
/** Lets go of every hero but these, pictures and all: a battle's are 3 to 9 MB. */
export function dropHeroes(but: readonly string[]): void {
  for (const id of heroes.keys()) if (!but.includes(id)) (heroes.delete(id), forget(`hero|${id}|`));
}
export const heroIn = (id: string): boolean => heroes.has(id);

/** (One without a cast or an ult acts instead, and one without an act casts.) */
const playOf = ({ anims }: Hero, name: HeroAnim): HeroPlay => anims[name] ?? anims.act ?? anims.cast!;
const ANIM: Record<HeroState, HeroAnim> = { drop: "stopped", walk: "walk", push: "walk", hurt: "hurt", stopped: "stopped", going: "going", act: "act", tired: "walk", woken: "stopped", cry: "act", rest: "stopped", crank: "act", cast: "cast", ult: "ult" };
/** The picture at `t`. */
function picAt({ ms, pics }: HeroPlay, t: number, loop: boolean): number {
  const long = ms.reduce((s, m) => s + m, 0);
  let left = loop ? t % long : Math.min(t, long - 1);
  let i = 0;
  while (i < ms.length - 1 && left >= ms[i]!) left -= ms[i++]!;
  return pics[i]!;
}
function inkOf(hero: Hero, side: Side, look?: HeroLook): Uint32Array {
  const id = `${side}|${look ?? ""}`;
  let ink = hero.inks.get(id);
  if (!ink) {
    hero.inks.set(id, (ink = new Uint32Array(512)));
    const bytes = new Uint8ClampedArray(ink.buffer);
    const [to, far] = look ? TINTS[look] : [[0, 0, 0], 0];
    const put = (key: string, color: string, by: number) => {
      const at = key.charCodeAt(0) * 4;
      for (let c = 0; c < 4; c++) {
        const v = parseInt(color.slice(c * 2, c * 2 + 2), 16);
        bytes[at + c] = c < 3 ? v + (to[c]! - v) * by : v;
      }
    };
    // (Out of wind his rim keeps its color: it says whose he is.)
    put(RIM_KEY, RIM[side], look === "spent" ? 0 : far);
    hero.colors.forEach((color, n) => put(inkKey(n), color, far));
  }
  return ink;
}
const cell = (id: string, side: Side, pic: number, look?: HeroLook): Cell => {
  const hero = heroes.get(id)!;
  return keep(`hero|${id}|${pic}|${side}|${look ?? ""}`, hero.pics[pic]!, () => inkOf(hero, side, look));
};
/** A look is one picture, whatever he was doing. */
const lookPic = (hero: Hero, look: HeroLook): number => playOf(hero, look === "flash" ? "hurt" : "stopped").pics[0]!;

export function drawHero(g: CanvasRenderingContext2D, h: { id: string; side: Side; state: HeroState; t: number; px: number; x: number; y: number; alpha?: number; look?: HeroLook; tall?: number; /** The way he looks on the screen (0 or none: as he's drawn). */ dx?: -1 | 0 | 1 }): boolean {
  const hero = heroes.get(h.id);
  if (!hero) return false;
  const still = h.state === "stopped" || h.state === "drop";
  const s = (TALL * h.px) / hero.tall;
  const look = lookOf(h.state, h.t, h.look);
  const c = cell(h.id, h.side, look ? lookPic(hero, look) : picAt(playOf(hero, ANIM[h.state]), still ? 0 : h.t, h.state === "walk" || h.state === "push" || h.state === "tired"), look);
  // He hops along on the spot his piece is at: up and down, a quarter of a second a hop.
  // (Nearly out of wind, the hops are low and slow.)
  const [high, long] = h.state === "walk" ? [0.13, 260] : h.state === "tired" ? [0.05, 420] : [0, 1];
  const hop = h.look !== "frozen" ? Math.abs(Math.sin((h.t / long) * Math.PI)) * high * h.px : 0;
  const fall = h.state === "drop" ? Math.max(0, 1 - h.t / HERO_LANDS) ** 1 : 0;
  const land = h.state === "drop" && h.t >= HERO_LANDS ? Math.sin(Math.min(1, (h.t - HERO_LANDS) / (HERO_DROP_MS - HERO_LANDS)) * Math.PI) * 0.14 : 0;
  // Out of wind he sinks; a hand's winding shudders him up again.
  const sunk = h.state === "stopped" ? 0.1 : h.state === "tired" ? 0.06 : h.state === "woken" ? 0.1 - 0.16 * Math.min(1, h.t / WOKEN_MS) : 0;
  const shake = h.state === "hurt" || h.state === "woken" ? (Math.floor(h.t / 50) % 2 ? 1 : -1) * 0.04 * h.px : 0;
  const [was, smooth] = [g.globalAlpha, g.imageSmoothingEnabled];
  g.globalAlpha = was * (h.alpha ?? 1) * (h.state === "going" ? Math.max(0, Math.min(1, (HERO_GOING_MS - h.t) / 350)) : 1);
  g.imageSmoothingEnabled = false;
  g.save();
  g.translate(Math.round(h.x + shake), Math.round(h.y - hop - (1 - (1 - fall) ** 2) * 5 * h.px));
  const give = land + sunk + 1 - (h.tall ?? 1);
  const turned = (h.dx === 1 && hero.faces === "left") || (h.dx === -1 && hero.faces === "right");
  if (give || turned) g.scale((1 + give) * (turned ? -1 : 1), 1 - give);
  copy(g, c, 0, 0, s);
  g.restore();
  g.globalAlpha = was;
  g.imageSmoothingEnabled = smooth;
  return true;
}

/** Colors a loaded hero's pictures ahead for a side or both, one a step. */
export function heroSteps(id: string, sides: readonly Side[] = [0, 1]): (() => void)[] {
  const hero = heroes.get(id);
  if (!hero) return [];
  return sides.flatMap((side) => [
    ...hero.pics.map((_, pic) => () => void cell(id, side, pic)),
    ...(Object.keys(TINTS) as HeroLook[]).map((look) => () => void cell(id, side, lookPic(hero, look), look)),
  ]);
}

/** One of a loaded hero's pictures, `t` ms into an animation, for a stage that moves him itself: `scale` is how many squares one of its pixels is. */
export function heroPic(id: string, side: Side, anim: HeroAnim, t: number, loop: boolean, look?: HeroLook): { cell: Cell; scale: number } | null {
  const hero = heroes.get(id);
  return hero ? { cell: cell(id, side, look ? lookPic(hero, look) : picAt(playOf(hero, anim), t, loop), look), scale: TALL / hero.tall } : null;
}
/** How long one of a loaded hero's animations is, where in it he strikes, ms, and the way he looks as he's drawn. */
export const heroMs = (id: string, anim: HeroAnim): number => (heroes.has(id) ? playOf(heroes.get(id)!, anim).ms.reduce((s, m) => s + m, 0) : 0);
export const heroStrike = (id: string, anim: HeroAnim): number => (heroes.has(id) ? (playOf(heroes.get(id)!, anim).strike ?? 0) : 0);
export const heroFaces = (id: string): HeroFile["faces"] => heroes.get(id)?.faces ?? "front";
