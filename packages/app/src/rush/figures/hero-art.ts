/**
 * The bosses' and champions' own drawings as Rush's hero files (heroes/<id>.txt), one for each hero a card drops: `npx tsx scripts/bake-rush.ts`
 * renders them once. Only that script and the test import this: building a boss's poses takes a slow phone up to four seconds, and a battle
 * needs a few dozen of his pictures.
 */
import { CARDS } from "@chessroyale/chess/rush";
import { isChampion } from "../../characters/champion-voices.ts";
import { championHere } from "../../characters/champions.ts";
import { artOf, BOSS_KITS, facingOf } from "../../characters/kits.ts";
import { POWER_MOMENTS } from "../../characters/power-art.ts";
import { isGroundShadow, renderFrame, type Character } from "../../characters/sprite.ts";
import { bodyOf } from "../../characters/stand.ts";
import type { HeroAnim, HeroFile, HeroPlay } from "./heroes.ts";
import { CAST_LANDS, CAST_MS, HERO_GOING_MS, HERO_HURT_MS, ULT_LANDS, ULT_MS } from "./pose.ts";
import { inkKey, RIM_KEY, shapeText, trimmed, type Shape } from "./shape-art.ts";

/** Every hero a card drops. */
export const HERO_IDS: readonly string[] = [...new Set(CARDS.flatMap((c) => c.effects.flatMap((e) => (e.do === "hero" ? [e.hero] : []))))].sort();

/** A long animation is drawn at this many of its frames at most, and his standing about (which is his walk too: he hops along) at fewer. */
const MOST = 10;
const STANDS = 6;
const ANIMS: Record<Exclude<HeroAnim, "cast" | "ult">, readonly string[]> = { stopped: ["idle"], walk: ["walk", "idle"], hurt: ["hurt", "hit", "wail", "rattled", "idle"], act: ["capture", "point", "power", "idle"], going: ["defeat", "fallen", "idle"] };
/** A boss's small power (Rush's passive) and his big one: an animation, the cue or the frame where it lands, and one that leads up to it if it lands at once. Left out: his power's and his ultimate's in his match (power-art.ts). */
type Move = readonly [anim: string, lands: string | number, lead?: string];
const MOVES: Record<string, { cast?: Move; ult?: Move }> = {
  bigboy: { ult: ["tantrum", "stomp"] },
  birdie: { cast: ["capture", "trill"], ult: ["signal", "signal"] },
  bramble: { cast: ["blow", "release"], ult: ["blow", "release"] },
  chandy: { cast: ["fire", "fire"], ult: ["fire", "fire"] },
  dash: { cast: ["clockSlap", "slam"], ult: ["timeScramble", "slam"] },
  folio: { cast: ["capture", "pick"], ult: ["check", "ink"] },
  pig: { cast: ["lasso", "throw"], ult: ["lasso", "throw"] },
  santa: { cast: ["move", 1], ult: ["missingKnight", 11] },
  sawyer: { ult: ["boardSaw", "bigsaw", "rev"] },
  stranger: { cast: ["cast", "cast"], ult: ["castFull", "cast"] },
  timber: { cast: ["gnaw", "chomp"], ult: ["build", "set"] },
  zebra: { cast: ["volley", "volley"], ult: ["goldPlate", "gild"] },
};
/** How many pictures each takes at most. Bramble's are twice the others' size, so he has fewer. */
const few = (id: string) => (id === "bramble" ? { stands: 4, hurt: 2, cast: 4, ult: 6, going: 5 } : { stands: STANDS, hurt: 3, cast: 6, ult: MOST, going: MOST });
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
  const [name, kit] = Object.entries(BOSS_KITS).find(([, k]) => artOf(k).id === ch.id) ?? [];
  const b = bodyOf(ch, ch.anims.idle!.frames[0]!);
  const colors = new Map<number, string>();
  const keyOf = (rgba: number): string => {
    if (!(rgba & 255)) return ".";
    if (rgba === parseInt(MARK.slice(1), 16)) return RIM_KEY;
    if (!colors.has(rgba)) colors.set(rgba, inkKey(colors.size));
    return colors.get(rgba)!;
  };
  const most = few(id);
  const pics = new Map<string, number>();
  const drawn = (frame: Parameters<typeof renderFrame>[1]): Shape => {
    // (No shadow under him: Eric has had them taken out from under every figure.)
    const { w, h, data } = renderFrame(ch, { ...frame, layers: frame.layers.filter((l) => !isGroundShadow(ch, l.part)) });
    const px = new DataView(data.buffer);
    const rows = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => keyOf(px.getUint32((y * w + x) * 4))).join(""));
    return trimmed(rows, [Math.round(b.mid), b.sole + 1]);
  };
  const picOf = (frame: Parameters<typeof renderFrame>[1]): number => {
    const pic = shapeText("", drawn(frame));
    if (!pics.has(pic)) pics.set(pic, pics.size);
    return pics.get(pic)!;
  };
  const framesOf = (state: keyof typeof ANIMS) => ch.anims[ANIMS[state].find((a) => ch.anims[a])!]!.frames;
  const anim = (state: keyof typeof ANIMS) => {
    const frames = framesOf(state);
    const step = Math.ceil(frames.length / (state === "act" ? MOST : most.stands));
    return { ms: frames.map((f) => f.ms), pics: frames.map((_, i) => picOf(frames[i - (i % step)]!)) };
  };
  /** These frames in `many` pictures and `long` ms. */
  const fit = (frames: ReturnType<typeof framesOf>, many: number, long: number): HeroPlay => {
    const n = Math.min(many, frames.length);
    const all = frames.reduce((s, f) => s + f.ms, 0);
    const cuts = Array.from({ length: n + 1 }, (_, i) => Math.floor((i * frames.length) / n));
    const at = (i: number) => Math.round((frames.slice(0, cuts[i]).reduce((s, f) => s + f.ms, 0) / all) * long);
    return { ms: Array.from({ length: n }, (_, i) => at(i + 1) - at(i)), pics: Array.from({ length: n }, (_, i) => picOf(frames[cuts[i]!]!)) };
  };
  /** A power, its landing at `lands` ms: what leads up to it is fitted before that, and the rest after. */
  const power = ([name, cue, lead]: Move, many: number, lands: number, long: number): HeroPlay => {
    const all = [...(lead ? ch.anims[lead]!.frames : []), ...ch.anims[name]!.frames];
    const landing = typeof cue === "number" ? all[cue] : all.find((f) => f.cue === cue);
    if (!landing) throw new Error(`${id}: ${name} has no ${cue}`);
    // (In a match some of them leap in from out of sight. Here he's on the board already: it begins once he's down.)
    const tall = b.sole + 1 - b.top;
    const down = all.findIndex((f) => { const { h, top } = drawn(f); return h > tall / 2 && -top < tall * 1.1; });
    const frames = drawn(all[0]!).h > tall / 2 ? all : all.slice(down);
    const hit = frames.indexOf(landing);
    if (hit <= 0) return { ...fit(frames, many, long), strike: 0 };
    const [before, after] = [fit(frames.slice(0, hit), Math.ceil(many / 3), lands), fit(frames.slice(hit), many - Math.ceil(many / 3), long - lands)];
    return { ms: [...before.ms, ...after.ms], pics: [...before.pics, ...after.pics], strike: lands };
  };
  const moment = name && POWER_MOMENTS[name];
  const cast = MOVES[id]?.cast ?? (moment ? ([moment.power.anim, moment.power.hit ?? 0] as const) : null);
  const ult = MOVES[id]?.ult ?? (moment ? ([moment.ultimate.anim, moment.ultimate.hit ?? 0] as const) : null);
  const anims: HeroFile["anims"] = {
    stopped: anim("stopped"),
    walk: anim("walk"),
    hurt: fit(framesOf("hurt"), most.hurt, HERO_HURT_MS),
    ...(cast && ult ? { cast: power(cast, most.cast, CAST_LANDS, CAST_MS), ult: power(ult, most.ult, ULT_LANDS, ULT_MS) } : { act: anim("act") }),
    // (He's down before he starts to fade.)
    going: fit(framesOf("going"), most.going, HERO_GOING_MS - 350),
  };
  const head: HeroFile = { tall: b.sole + 1 - b.top, faces: kit ? facingOf(kit, ch) : "front", colors: [...colors.keys()].map((c) => (c >>> 0).toString(16).padStart(8, "0")), anims };
  return `${JSON.stringify(head)}\n${[...pics.keys()].map((pic, i) => `>${i}${pic.slice(1)}`).join("")}`;
}
