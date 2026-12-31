/**
 * The bosses' and champions' own drawings as Rush's hero files (heroes/<id>.txt), one for each hero a card drops: `npx tsx scripts/bake-rush.ts`
 * renders them once. Only that script and the test import this: building a boss's poses takes a slow phone up to four seconds, and a battle
 * needs a few dozen of his pictures.
 */
import { CARDS } from "@chessroyale/chess/rush";
import { isChampion } from "../../characters/champion-voices.ts";
import { championHere } from "../../characters/champions.ts";
import { artOf, BOSS_KITS } from "../../characters/kits.ts";
import { renderFrame, type Character } from "../../characters/sprite.ts";
import { bodyOf } from "../../characters/stand.ts";
import type { HeroAnim, HeroFile } from "./heroes.ts";
import { inkKey, RIM_KEY, shapeText, trimmed } from "./shape-art.ts";

/** Every hero a card drops. */
export const HERO_IDS: readonly string[] = [...new Set(CARDS.flatMap((c) => c.effects.flatMap((e) => (e.do === "hero" ? [e.hero] : []))))].sort();

/** A long animation is drawn at this many of its frames at most. */
const MOST = 10;
const ANIMS: Record<HeroAnim, readonly string[]> = { stopped: ["idle"], walk: ["walk", "idle"], hurt: ["hurt", "idle"], act: ["capture", "point", "power", "idle"], going: ["defeat", "idle"] };
/** His rim as he's rendered, before a side's color goes there: one no drawing has, a shade off solid. */
const MARK = "#010203fe";

/** His drawing: a champion's by his id, a boss's by his drawing's id. */
export async function drawingOf(id: string): Promise<Character> {
  if (isChampion(id)) {
    if (id !== "god-king") await import(`../../characters/champion-${id}.ts`);
    return championHere(id)!.ch;
  }
  return artOf(BOSS_KITS[id] ?? Object.values(BOSS_KITS).find((k) => artOf(k).id === id)!);
}

/** A hero's file: his size, colors and animations on the first line, then his pictures by number, each one once. */
export async function paintHero(id: string): Promise<string> {
  const ch: Character = { ...(await drawingOf(id)), halo: MARK };
  const b = bodyOf(ch, ch.anims.idle!.frames[0]!);
  const colors = new Map<number, string>();
  const keyOf = (rgba: number): string => {
    if (!(rgba & 255)) return ".";
    if (rgba === parseInt(MARK.slice(1), 16)) return RIM_KEY;
    if (!colors.has(rgba)) colors.set(rgba, inkKey(colors.size));
    return colors.get(rgba)!;
  };
  const pics = new Map<string, number>();
  const picOf = (frame: Parameters<typeof renderFrame>[1]): number => {
    const { w, h, data } = renderFrame(ch, frame);
    const px = new DataView(data.buffer);
    const rows = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => keyOf(px.getUint32((y * w + x) * 4))).join(""));
    const pic = shapeText("", trimmed(rows, [Math.round(b.mid), b.sole + 1]));
    if (!pics.has(pic)) pics.set(pic, pics.size);
    return pics.get(pic)!;
  };
  const anim = (state: HeroAnim) => {
    const { frames } = ch.anims[ANIMS[state].find((a) => ch.anims[a])!]!;
    const step = Math.ceil(frames.length / MOST);
    return { ms: frames.map((f) => f.ms), pics: frames.map((_, i) => picOf(frames[i - (i % step)]!)) };
  };
  const anims: HeroFile["anims"] = { stopped: anim("stopped"), walk: anim("walk"), hurt: anim("hurt"), act: anim("act"), going: anim("going") };
  const head: HeroFile = { tall: b.sole + 1 - b.top, colors: [...colors.keys()].map((c) => (c >>> 0).toString(16).padStart(8, "0")), anims };
  return `${JSON.stringify(head)}\n${[...pics.keys()].map((pic, i) => `>${i}${pic.slice(1)}`).join("")}`;
}
