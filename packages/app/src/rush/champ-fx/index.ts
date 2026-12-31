/** The looks of the champions in a battle: a champion's file comes only when he's in one of its two decks (docs/areas/rush.md, "Champions"). */
import { blowSteps } from "./blow.ts";
import { chance } from "./ease.ts";
import { drawsFor, dropCells } from "./sheet.ts";
import { STAND_IN } from "./stand-in.ts";
import type { Fx, Look, LooksFile } from "./types.ts";

const FILES = import.meta.glob<LooksFile>(["./*.ts", "!./index.ts", "!./types.ts", "!./ease.ts", "!./sheet.ts", "!./stamp.ts", "!./stamps.ts", "!./film.ts", "!./stand-in.ts", "!./stage.ts", "!./figure.ts", "!./blow.ts", "!./scene-battle.ts"]);
const looks = new Map<string, LooksFile>();

/** Brings these champions' looks in. One whose file isn't there, or won't come, is drawn with the stand-ins. */
export async function loadLooks(ids: readonly string[]): Promise<void> {
  await Promise.all(
    ids.map(async (id) => {
      const file = FILES[`./${id}.ts`];
      if (looks.has(id) || !file) return;
      const got = await file().catch((e: unknown) => void console.warn(`rush: no looks for ${id}`, e));
      if (got) looks.set(id, got);
    }),
  );
}
/** Lets go of every champion's looks and pictures but these. */
export function dropLooks(but: readonly string[]): void {
  for (const id of looks.keys()) if (!but.includes(id)) looks.delete(id);
  dropCells(but);
}
/** How one of his looks draws a kind of thing: his own, or a stand-in in his side's color while he has none. */
export function lookOf<K extends keyof typeof STAND_IN>(by: string, name: string | null | undefined, kind: K): NonNullable<Look[K]> {
  drawsFor(by);
  return (looks.get(by)?.LOOKS[name ?? ""]?.[kind] ?? STAND_IN[kind]) as NonNullable<Look[K]>;
}
/** What a status of his looks like on a piece, if he has drawn that. */
export function wornOf(by: string | undefined, status: string): Look["worn"] {
  if (!by) return undefined;
  drawsFor(by);
  return looks.get(by)?.LOOKS[`on:${status}`]?.worn;
}
export const hasLook = (by: string, name: string | null | undefined, kind: keyof Look): boolean => !!looks.get(by)?.LOOKS[name ?? ""]?.[kind];

/** Draws every loaded look through once, for both sides, on a canvas nobody sees, a look a step: that paints its pictures ahead. */
export function lookSteps(ids: readonly string[], sq: number): (() => void)[] {
  let ctx: CanvasRenderingContext2D;
  const g = (): CanvasRenderingContext2D => {
    if (ctx) return ctx;
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    return (ctx = c.getContext("2d")!);
  };
  /** A step for each moment of it: one paints a picture or two at most, so none holds up a frame. */
  const through = (id: string, ms: number, draw: (fx: Fx, at: number) => void): (() => void)[] =>
    ([0, 1] as const).flatMap((side) => Array.from({ length: Math.ceil(ms / 40) }, (_, i) => () => {
      const t = i * 40;
      drawsFor(id);
      draw({ ctx: g(), sq, ms: t, side, seed: 1 + Math.floor(chance(t, side) * 99), up: side ? -1 : 1, board: { x: 0, y: 0 } }, t / ms);
    }));
  const at = { x: 32, y: 32 };
  const to = [{ x: 32, y: 32 - sq * 3 }, { x: 32 + sq, y: 32 - sq * 2 }];
  return [...blowSteps(), ...ids.flatMap((id) => [
    ...(looks.get(id)?.STEPS ?? []).map((make) => () => (drawsFor(id), make())),
    ...Object.values(looks.get(id)?.LOOKS ?? {}).flatMap((look) => {
      const { touch, shot, field, wall, worn, end } = look;
      return [
        ...(touch ? through(id, touch.ms, (fx) => touch.draw(fx, at, to)) : []),
        ...(shot ? through(id, 1200, (fx) => shot.call(look, fx, at)) : []),
        ...(field ? through(id, 2400, (fx, t) => field.draw(fx, at, { w: sq * 0.9, h: sq * 0.9 }, 1 - t)) : []),
        // (A wall over every file, and one on a file by itself, which has two ends.)
        ...(wall ? [8, 1].flatMap((files) => through(id, 1200, (fx, t) => wall.call(look, fx, { x: 0, y: 32 }, sq * files, 1 - t))) : []),
        ...(worn ? through(id, 1200, (fx, t) => worn.draw(fx, at, 1 - t)) : []),
        ...(end ? (["hit", "used", "time", "broken"] as const).flatMap((why) => through(id, end.ms, (fx) => end.draw(fx, at, why))) : []),
      ];
    }),
  ])];
}
