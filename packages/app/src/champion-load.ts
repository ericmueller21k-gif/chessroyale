/**
 * The champion you wear, loaded when he's needed (Dec 24; docs/decisions/2026-12-24-load-on-demand.md): his drawing, effects, lines and
 * sounds are one file (characters/champion-<id>.ts), asked for as the account says who you wear (main.tsx). Only a boss battle draws him,
 * so only a boss battle waits for him: its start (`championFile.load`) and its first picture (`useBattleChampion`). No other mode does.
 * A file that won't come is tried once more by itself; after that, or after `FRONT_DOOR.championWaitMs` (sooner online), the God King stands in for him for
 * that whole battle, and it's asked for again at its result.
 */
import { useEffect, useLayoutEffect, useReducer, useRef } from "preact/hooks";
import { FRONT_DOOR } from "@chessroyale/core";
import { championPicked, holdChampion, isChampionIn, isHeld, letChampionGo } from "./champion-on.ts";
import { isChampion, type ChampionId } from "./characters/champion-voices.ts";
import { lazyGroup } from "./lazy.tsx";
import { warmChampion, warmSounds } from "./sound.ts";
import { MINE, afresh } from "./stale.ts";

/** Each says it's in as it loads (`addChampion`). */
const FILES: Readonly<Record<Exclude<ChampionId, "god-king">, { preload(): Promise<unknown> }>> = {
  "storm-wizard": lazyGroup(() => import("./characters/champion-storm-wizard.ts")),
  ninja: lazyGroup(() => import("./characters/champion-ninja.ts")),
  reina: lazyGroup(() => import("./characters/champion-reina.ts")),
  "god-queen": lazyGroup(() => import("./characters/champion-god-queen.ts")),
  goose: lazyGroup(() => import("./characters/champion-goose.ts")),
  bunny: lazyGroup(() => import("./characters/champion-bunny.ts")),
  baboon: lazyGroup(() => import("./characters/champion-baboon.ts")),
  turtle: lazyGroup(() => import("./characters/champion-turtle.ts")),
  sumo: lazyGroup(() => import("./characters/champion-sumo.ts")),
  "t-rex": lazyGroup(() => import("./characters/champion-t-rex.ts")),
  octopus: lazyGroup(() => import("./characters/champion-octopus.ts")),
  stargazer: lazyGroup(() => import("./characters/champion-stargazer.ts")),
  "abominable-snowman": lazyGroup(() => import("./characters/champion-abominable-snowman.ts")),
};

const wait = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));
const loading = new Map<ChampionId, Promise<void>>();
/** The one no battle waits for any more: his file failed twice, or took too long. */
let gaveUp: ChampionId | null = null;

/**
 * Those whose file has failed: asked for by another address from then on, as an older browser never asks for the same one again (stale.ts
 * `afresh`). `quiet`: failing there too never loads the page again. The God King stands in, and the Boss Battle screen stays as it is (Jan 1).
 */
const failed = new Set<ChampionId>();
const bring = async (id: Exclude<ChampionId, "god-king">): Promise<unknown> => {
  const file = await (failed.has(id) ? afresh((names) => names.champions?.[id], { quiet: true }) : FILES[id].preload());
  if (!file) failed.add(id);
  return file;
};

function load(id: ChampionId): Promise<void> {
  if (id === "god-king" || isChampionIn(id) || isHeld()) return Promise.resolve();
  if (gaveUp === id) gaveUp = null;
  let p = loading.get(id);
  if (!p) {
    const come = bring(id).then((m) => m ?? wait(FRONT_DOOR.loadAgainMs).then(() => bring(id)));
    p = Promise.race([come, wait(FRONT_DOOR.championWaitMs)]).then(() => {
      loading.delete(id);
      // (Not if another was picked meanwhile: he's the one waited for now.)
      if (!isChampionIn(id) && id === championPicked()) gaveUp = id;
    });
    loading.set(id, p);
  }
  return p;
}

export const championFile = {
  /** He's in, or no longer waited for. */
  here: (): boolean => isChampionIn(championPicked()) || gaveUp === championPicked(),
  /** Asks for him: settles once he's in or given up on, and never fails. */
  load: (): Promise<void> => load(championPicked()),
};

/** The files a 1 v 1 is asking for. */
const quiet = new Set<ChampionId>();
/**
 * The champions of a 1 v 1's two players, for the winner's on its final board (Dec 28; duel-finisher.ts): asked for as the players meet, with
 * their sounds. Nothing waits for one, and one that won't come, tried twice, is left out: never by Vite's own import, whose failure after a
 * deploy would load the page again in the middle of the game (`quiet`). An id this page doesn't know, or none: the God King, always here.
 */
export async function askDuelChampion(champion: string | undefined): Promise<void> {
  const id = isChampion(champion) ? champion : "god-king";
  if (quiet.has(id)) return;
  quiet.add(id);
  const ask = (again: boolean) => (MINE === "dev" ? bring(id as Exclude<ChampionId, "god-king">) : afresh((names) => names.champions?.[id], { again, quiet: true }));
  if (!isChampionIn(id) && !(await ask(false)) && !isChampionIn(id)) await wait(FRONT_DOOR.loadAgainMs).then(() => isChampionIn(id) || ask(true));
  quiet.delete(id);
  if (!isChampionIn(id)) return;
  warmSounds(["gkLastCrash", "gkSlash", "gkHit", "gkLastLeap"]);
  warmChampion(id);
}

/** A battle can be drawn: with him, or with the one another battle on screen holds (`load` asks for nobody then, so waiting on it would never end). */
const canBegin = (): boolean => championFile.here() || isHeld();

/** Asks for the file of the champion picked now, if he's another than last time: as the page opens, as the account loads, as he's put on. */
let asked: ChampionId | null = null;
export function askChampion(): void {
  const id = championPicked();
  if (id === asked) return;
  asked = id;
  void load(id);
}

/**
 * Whether a boss battle (`on`: one is on screen, until its result) can be drawn: once your champion's file is in, or given up on. From then
 * until its result he's the same, whatever comes. True where there's no such battle. `running`: only he keeps an online battle, its clock
 * running, from the screen, so he's waited for `FRONT_DOOR.championWaitOnlineMs` more at most.
 */
export function useBattleChampion(on: boolean, running = false): boolean {
  const [, look] = useReducer((n: number) => n + 1, 0);
  const begun = useRef(false);
  begun.current = on && (begun.current || canBegin());
  const ready = !on || begun.current;
  useEffect(() => {
    if (ready) return;
    let live = true;
    const again = () => void (live && (canBegin() ? look(0) : championFile.load().then(again)));
    again();
    return () => void (live = false);
  }, [ready]);
  useEffect(() => {
    if (ready || !running) return;
    const over = setTimeout(() => ((gaveUp = championPicked()), look(0)), FRONT_DOOR.championWaitOnlineMs);
    return () => clearTimeout(over);
  }, [ready, running]);
  useLayoutEffect(() => {
    if (!begun.current) return;
    holdChampion();
    return () => (letChampionGo(), void championFile.load());
  }, [begun.current]);
  return ready;
}
