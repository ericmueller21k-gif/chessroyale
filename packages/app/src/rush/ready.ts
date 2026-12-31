import { dropLooks, loadLooks, lookSteps } from "./champ-fx/index.ts";
import { dropHeroes, effectSteps, figureSteps, heroIn, heroSteps, loadHeroes } from "./figures/index.ts";
import { rushSoundSteps } from "./sounds.ts";

/**
 * The battle's pictures and sounds, made ahead a few at a time. They start as Rush's start page opens. The countdown waits only for what
 * every battle needs; the heroes are made after it, the likeliest to be played first, through the countdown and the battle.
 */

/** How long each go works and rests, ms: on Rush's pages, behind "Loading…", in the countdown, and in the battle. */
const PACE = { page: [6, 10], wait: [12, 0], count: [6, 10], play: [3, 14] } as const;
type Pace = keyof typeof PACE;

type Steps = (() => void)[];
/** What every battle needs. */
let first: Steps | null = null;
/** The struck and frozen looks, last (each is made as it's needed if it isn't here). */
let looks: Steps = [];
/** The heroes to make, in this order, and what's left of each one's pictures once his drawing is here. */
let order: readonly string[] = [];
const heroes = new Map<string, Steps>();
const asked = new Set<string>();
let pace: Pace | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let waiting: (() => void)[] = [];

/** (After those in the order, any other begun: none is left half made.) */
const nextHero = () => [...order, ...heroes.keys()].map((id) => heroes.get(id)).find((left) => left?.length)?.shift();
const next = (): (() => void) | undefined => first?.shift() ?? nextHero() ?? looks.shift();

function go(): void {
  timer = undefined;
  if (!pace) return;
  const [work, rest] = PACE[pace];
  const until = performance.now() + work;
  let step: (() => void) | undefined;
  while (performance.now() < until && (step = next())) step();
  if (!first?.length) {
    for (const done of waiting) done();
    waiting = [];
  }
  // (With nothing left it rests until a hero's drawing comes.)
  if (first?.length || step || looks.length) timer = setTimeout(go, rest);
}

/** Works at a pace from now on; null rests. */
export function paced(to: Pace | null): void {
  pace = to;
  if (!first) {
    first = [...figureSteps(), ...effectSteps(), ...rushSoundSteps()];
    looks = figureSteps(undefined, ["flash", "frozen"]);
  }
  clearTimeout(timer);
  timer = to ? setTimeout(go) : undefined;
}

/** The heroes or champions to make, the likeliest to be played first, each with all he throws and lays down. */
export function heroesNext(ids: readonly string[]): void {
  order = ids;
  for (const id of ids) {
    if (asked.has(id)) continue;
    asked.add(id);
    void Promise.all([loadHeroes([id]), loadLooks([id])]).then(() => {
      // (It wouldn't come: it's asked for again next time.)
      if (!heroIn(id)) return void asked.delete(id);
      heroes.set(id, [...heroSteps(id), ...lookSteps([id], 40)]);
      if (pace && timer === undefined) timer = setTimeout(go);
    });
  }
}
/** All of a hero's pictures are made: until then he's drawn standing still, which takes one. */
export const heroReady = (id: string): boolean => heroes.get(id)?.length === 0;

/** Rush's pages: everything for a battle with these heroes, while the page is used. */
export function warm(ids: readonly string[]): void {
  heroesNext(ids);
  paced("page");
}

/** Lets go of every hero but these. */
function only(ids: readonly string[]): void {
  dropHeroes(ids);
  dropLooks(ids);
  for (const id of asked) if (!ids.includes(id)) (asked.delete(id), heroes.delete(id));
}
/** Rush is left: nothing more is made, and its heroes go. */
export function rest(): void {
  paced(null);
  only([]);
}

/** A battle with these heroes begins: any other hero is let go of. Settles once what every battle needs is here, and what this one needs too (`more`). */
export function ready(ids: readonly string[], more: Steps = []): Promise<void> {
  only(ids);
  return new Promise((done) => {
    waiting.push(done);
    paced("wait");
    first!.push(...more);
  });
}
