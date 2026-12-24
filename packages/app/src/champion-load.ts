/**
 * The champion you wear, loaded when he's needed (Dec 24; docs/decisions/2026-12-24-load-on-demand.md): his drawing, effects, lines and
 * sounds are one file (characters/champion-<id>.ts), asked for as the account says who you wear (main.tsx). A match's screens wait for it
 * as they wait for their own (lazy-game.ts), so he's there from the battle's first picture. Only you see him, so no other is loaded for a match.
 * A file that won't come is tried once more by itself; after that, or after `FRONT_DOOR.championWaitMs`, the God King stands in for him for
 * that whole battle, and it's asked for again before the next.
 */
import { FRONT_DOOR } from "@chessroyale/core";
import { championPicked, isChampionIn, isStoodInFor, standInFor } from "./champion-on.ts";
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
const loading = new Map<ChampionId, Promise<void>>();
/** A battle is on screen (App.tsx): a figure in it is never changed for his file. */
let battle = false;

function load(id: ChampionId): Promise<void> {
  if (id === "god-king") return Promise.resolve();
  if (isStoodInFor(id)) {
    if (battle) return Promise.resolve();
    standInFor(null);
  }
  if (isChampionIn(id)) return Promise.resolve();
  let p = loading.get(id);
  if (!p) {
    const come = FILES[id].preload().then((m) => m ?? wait(FRONT_DOOR.loadAgainMs).then(FILES[id].preload));
    p = Promise.race([come, wait(FRONT_DOOR.championWaitMs)]).then(() => {
      loading.delete(id);
      if (!isChampionIn(id)) standInFor(id);
    });
    loading.set(id, p);
  }
  return p;
}

/** What a match's screens wait for with their own chunk: every battle's, solo, online, in the tower, the dungeon, on two boards or in a tutorial. */
export const championFile: Also = {
  here: () => isChampionIn(championPicked()) || isStoodInFor(championPicked()),
  load: () => load(championPicked()),
};

/** Asks for the file of the champion picked now, if he's another than last time: as the page opens, as the account loads, as he's put on. */
let asked: ChampionId | null = null;
export function askChampion(): void {
  const id = championPicked();
  if (id === asked) return;
  asked = id;
  // (Picked under a battle, by an account that answered late: he's there from the next one.)
  if (battle && !isChampionIn(id)) standInFor(id);
  else void load(id);
}

/** App.tsx says as a battle comes on screen and goes: a file that didn't come is asked for again once it's over. */
export function noteBattle(on: boolean): void {
  battle = on;
  if (!on) void championFile.load();
}
