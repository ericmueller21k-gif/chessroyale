import { effectSteps, figureSteps, heroIn, heroSteps, loadHeroes } from "./figures/index.ts";
import { rushSoundSteps } from "./sounds.ts";

/**
 * The battle's pictures and sounds, made ahead a few at a time. They start as Rush's start page opens, so PLAY waits only for what's left
 * (on a phone a quarter as fast as a laptop they take about 20 seconds in all).
 */

/** How long each go works and rests, ms: on Rush's pages, behind "Loading…", and in a battle. */
const PACE = { page: [6, 10], wait: [12, 0], play: [3, 14] } as const;
type Pace = keyof typeof PACE;

type Steps = (() => void)[];
/** What every battle needs, then the heroes of the decks to come, then the struck and frozen looks (made as they're needed if they aren't here). */
let first: Steps | null = null;
const heroes: Steps = [];
let looks: Steps = [];
const asked = new Map<string, Promise<void>>();
let pace: Pace | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let waiting: (() => void)[] = [];

const next = (): (() => void) | undefined => first?.shift() ?? heroes.shift() ?? looks.shift();

function go(): void {
  timer = undefined;
  if (!pace) return;
  const [work, rest] = PACE[pace];
  const until = performance.now() + work;
  let step: (() => void) | undefined;
  while (performance.now() < until && (step = next())) step();
  if (!first?.length && !heroes.length) {
    for (const done of waiting) done();
    waiting = [];
  }
  if (first?.length || heroes.length || looks.length) timer = setTimeout(go, rest);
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

/** Asks for these heroes, each once. */
const ask = (ids: readonly string[]): Promise<unknown> =>
  Promise.all(
    ids.map((id) => {
      let here = asked.get(id);
      if (!here) asked.set(id, (here = loadHeroes([id]).then(() => {
        heroes.push(...heroSteps(id));
        // (Not here: it's asked for again next time.)
        if (!heroIn(id)) asked.delete(id);
      })));
      return here;
    }),
  );

/** Rush's pages: everything for a battle with these heroes, while the page is used. */
export function warm(ids: readonly string[]): void {
  paced("page");
  void ask(ids).then(() => pace && paced(pace));
}

/** All a battle with these heroes needs is here. */
export async function ready(ids: readonly string[]): Promise<void> {
  paced("wait");
  await ask(ids);
  await new Promise<void>((done) => {
    waiting.push(done);
    paced("wait");
  });
}
