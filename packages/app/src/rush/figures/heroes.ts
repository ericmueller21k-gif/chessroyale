/**
 * Bosses and champions on Rush's board: their own drawings, whole, at board size, with a rim in their side's color. `loadHeroes` brings their
 * files in (and `heroSteps` makes their pictures) behind the loading screen; `drawHero` draws one that's in, and nothing for one that isn't.
 */
import type { Side } from "../../../../chess/src/rush/types.ts";
import { isChampion, type ChampionId } from "../../characters/champion-voices.ts";
import { animLength, renderFrame, type Anim, type Character } from "../../characters/sprite.ts";
import { bodyOf } from "../../characters/stand.ts";
import { copy, keep } from "./figure.ts";
import { TINTS } from "./palette.ts";

/** Frozen, he's ice and stands still; struck, he's white for a moment. (Upgrades are for pieces.) */
export type HeroLook = keyof typeof TINTS;
export type HeroState = "drop" | "walk" | "push" | "hurt" | "stopped" | "going" | "act";
/** From the sky to the ground: he lands at `HERO_LANDS`, for the stomp ring and the shake. */
export const HERO_LANDS = 380;
export const HERO_DROP_MS = 620;
export const HERO_GOING_MS = 900;
/** How tall he stands, in squares. */
const TALL = 1.75;
const RIM: readonly [string, string] = ["#7db4ff", "#ff5a5a"];
/** A long animation is drawn at this many of its frames at most. */
const MOST = 10;

const heroes = new Map<string, readonly [Character, Character]>();
const CHAMPIONS: Record<Exclude<ChampionId, "god-king">, () => Promise<unknown>> = {
  "storm-wizard": () => import("../../characters/champion-storm-wizard.ts"),
  ninja: () => import("../../characters/champion-ninja.ts"),
  reina: () => import("../../characters/champion-reina.ts"),
  "god-queen": () => import("../../characters/champion-god-queen.ts"),
  goose: () => import("../../characters/champion-goose.ts"),
  bunny: () => import("../../characters/champion-bunny.ts"),
  baboon: () => import("../../characters/champion-baboon.ts"),
  turtle: () => import("../../characters/champion-turtle.ts"),
  sumo: () => import("../../characters/champion-sumo.ts"),
  "t-rex": () => import("../../characters/champion-t-rex.ts"),
  octopus: () => import("../../characters/champion-octopus.ts"),
  stargazer: () => import("../../characters/champion-stargazer.ts"),
  "abominable-snowman": () => import("../../characters/champion-abominable-snowman.ts"),
};

/** The drawing of a hero: a champion's id, or a boss's (his drawing's id, "gingerbread", or his name, "Ginger"). */
async function drawingOf(id: string): Promise<Character | null> {
  if (isChampion(id)) {
    if (id !== "god-king") await CHAMPIONS[id]();
    return (await import("../../characters/champions.ts")).championHere(id)?.ch ?? null;
  }
  const { BOSS_KITS, artOf } = await import("../../characters/kits.ts");
  const kit = BOSS_KITS[id] ?? Object.values(BOSS_KITS).find((k) => artOf(k).id === id);
  return kit ? artOf(kit) : null;
}

/** Brings these heroes in. One whose file won't come is left out: the screen draws its stand-in for him. */
export async function loadHeroes(ids: readonly string[]): Promise<void> {
  await Promise.all(
    ids.map(async (id) => {
      if (heroes.has(id)) return;
      const ch = await drawingOf(id).catch(() => null);
      if (ch) heroes.set(id, [{ ...ch, halo: RIM[0] }, { ...ch, halo: RIM[1] }]);
    }),
  );
}
export const heroIn = (id: string): boolean => heroes.has(id);

const ANIM: Record<HeroState, readonly string[]> = { drop: ["idle"], walk: ["walk", "idle"], push: ["walk", "idle"], hurt: ["hurt", "idle"], stopped: ["idle"], going: ["defeat", "idle"], act: ["capture", "point", "power", "idle"] };
const animOf = (ch: Character, s: HeroState): string => ANIM[s].find((a) => ch.anims[a]) ?? "idle";
/** The frame at `t`, rounded to one of the few that are drawn. */
function frameOf(a: Anim, t: number, loop: boolean): number {
  const long = animLength(a);
  let left = loop ? t % long : Math.min(t, long - 1);
  let i = 0;
  while (i < a.frames.length - 1 && left >= a.frames[i]!.ms) left -= a.frames[i++]!.ms;
  const step = Math.ceil(a.frames.length / MOST);
  return Math.floor(i / step) * step;
}
const cell = (id: string, side: Side, anim: string, i: number, look?: HeroLook) => {
  const ch = heroes.get(id)![side];
  const b = bodyOf(ch, ch.anims.idle!.frames[0]!);
  return keep(`hero|${id}|${side}|${anim}|${i}|${look ?? ""}`, [Math.round(b.mid), b.sole + 1], () => {
    const pic = renderFrame(ch, ch.anims[anim]!.frames[i]!);
    if (!look) return pic;
    const [to, by] = TINTS[look];
    return { w: pic.w, h: pic.h, data: pic.data.map((v, n) => (n % 4 === 3 ? v : v + (to[n % 4]! - v) * by)) };
  });
};
/** A look is one picture: its own animation's first frame, whatever he was doing. */
const inLook = (id: string, side: Side, look: HeroLook) => cell(id, side, animOf(heroes.get(id)![side], look === "frozen" ? "stopped" : "hurt"), 0, look);

export function drawHero(g: CanvasRenderingContext2D, h: { id: string; side: Side; state: HeroState; t: number; px: number; x: number; y: number; alpha?: number; look?: HeroLook }): boolean {
  const ch = heroes.get(h.id)?.[h.side];
  if (!ch) return false;
  const anim = animOf(ch, h.state);
  const a = ch.anims[anim]!;
  const still = h.state === "stopped" || h.state === "drop";
  const b = bodyOf(ch, ch.anims.idle!.frames[0]!);
  const s = (TALL * h.px) / (b.sole + 1 - b.top);
  const c = h.look ? inLook(h.id, h.side, h.look) : cell(h.id, h.side, anim, still ? 0 : frameOf(a, h.t, h.state === "walk" || h.state === "push"));
  // He hops along on the spot his piece is at: up and down, a quarter of a second a hop.
  const hop = h.state === "walk" && h.look !== "frozen" ? Math.abs(Math.sin((h.t / 260) * Math.PI)) * 0.13 * h.px : 0;
  const fall = h.state === "drop" ? Math.max(0, 1 - h.t / HERO_LANDS) ** 1 : 0;
  const land = h.state === "drop" && h.t >= HERO_LANDS ? Math.sin(Math.min(1, (h.t - HERO_LANDS) / (HERO_DROP_MS - HERO_LANDS)) * Math.PI) * 0.14 : 0;
  const shake = h.state === "hurt" ? (Math.floor(h.t / 50) % 2 ? 1 : -1) * 0.04 * h.px : 0;
  const [was, smooth] = [g.globalAlpha, g.imageSmoothingEnabled];
  g.globalAlpha = was * (h.alpha ?? 1) * (h.state === "going" ? Math.max(0, Math.min(1, (HERO_GOING_MS - h.t) / 350)) : 1);
  g.imageSmoothingEnabled = false;
  g.save();
  g.translate(Math.round(h.x + shake), Math.round(h.y - hop - (1 - (1 - fall) ** 2) * 5 * h.px));
  if (land) g.scale(1 + land, 1 - land);
  copy(g, c, 0, 0, s);
  g.restore();
  g.globalAlpha = was;
  g.imageSmoothingEnabled = smooth;
  return true;
}

/** Makes a loaded hero's pictures ahead for a side, one a step. */
export function heroSteps(id: string, sides: readonly Side[] = [0, 1]): (() => void)[] {
  const pair = heroes.get(id);
  if (!pair) return [];
  return sides.flatMap((side) => [
    ...(Object.keys(TINTS) as HeroLook[]).map((look) => () => void inLook(id, side, look)),
    ...[...new Set((Object.keys(ANIM) as HeroState[]).map((s) => animOf(pair[side], s)))].flatMap((anim) => {
      const n = pair[side].anims[anim]!.frames.length;
      const step = Math.ceil(n / MOST);
      return Array.from({ length: Math.ceil(n / step) }, (_, i) => () => void cell(id, side, anim, i * step));
    }),
  ]);
}
