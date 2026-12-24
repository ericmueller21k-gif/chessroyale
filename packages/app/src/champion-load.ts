/**
 * The champion you wear, loaded when he's needed (Dec 24; docs/decisions/2026-12-24-load-on-demand.md): his drawing, effects, lines and
 * sounds are one file (characters/champion-<id>.ts), asked for as the account says who you wear (main.tsx). A match's screens wait for it
 * as they wait for their own (lazy-game.ts), so he's there from the battle's first picture. Only you see him, so no other is loaded for a match.
 * A file that won't come is tried once more by itself; after that, or after `FRONT_DOOR.championWaitMs`, the match goes on with the God King.
 */
import { FRONT_DOOR } from "@chessroyale/core";
import { championPicked, isChampionIn } from "./champion-on.ts";
import type { ChampionId } from "./characters/champion-voices.ts";
import { lazyGroup, type Also } from "./lazy.tsx";

/** Each says it's in as it loads (`addChampion`). */
const FILES: Readonly<Record<Exclude<ChampionId, "god-king">, { preload(): Promise<unknown> }>> = {
  "storm-wizard": lazyGroup(() => import("./characters/champion-storm-wizard.ts")),
  ninja: lazyGroup(() => import("./characters/champion-ninja.ts")),
  reina: lazyGroup(() => import("./characters/champion-reina.ts")),
  "god-queen": lazyGroup(() => import("./characters/champion-god-queen.ts")),
  goose: lazyGroup(() => import("./characters/champion-goose.ts")),
  bunny: lazyGroup(() => import("./characters/champion-bunny.ts")),
  baboon: lazyGroup(() => import("./characters/champion-baboon.ts")),
};

const wait = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));
/** The ones no screen waits for: they didn't come. Asked for again as the next match starts. */
const gaveUp = new Set<ChampionId>();
const loading = new Map<ChampionId, Promise<void>>();

function load(id: ChampionId): Promise<void> {
  if (id === "god-king" || isChampionIn(id)) return Promise.resolve();
  let p = loading.get(id);
  if (!p) {
    gaveUp.delete(id);
    const come = FILES[id].preload().then((m) => m ?? wait(FRONT_DOOR.loadAgainMs).then(FILES[id].preload));
    p = Promise.race([come, wait(FRONT_DOOR.championWaitMs)]).then(() => {
      loading.delete(id);
      if (!isChampionIn(id)) gaveUp.add(id);
    });
    loading.set(id, p);
  }
  return p;
}

/** What a match's screens wait for with their own chunk. */
export const championFile: Also = {
  here: () => isChampionIn(championPicked()) || gaveUp.has(championPicked()),
  load: () => load(championPicked()),
};

/** The file of the champion picked now, if he's another than last time (the account loads, he's changed). */
let asked: ChampionId | null = null;
export function askChampion(): void {
  const id = championPicked();
  if (id !== asked) void load((asked = id));
}
