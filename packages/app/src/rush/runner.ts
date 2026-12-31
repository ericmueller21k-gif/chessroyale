import { TICK_MS, type Battle, type CardId, type Command, type RushEvent, type Side } from "@chessroyale/chess/rush";
import { Meetings, type Met } from "./feel.ts";
import type { Skill } from "./kept.ts";
import { botCommands, newBattle, newBotMemory, step, type BotMemory } from "./rules.ts";

/** After a long frame the battle catches up at most this many steps, then lets the rest go: a hitch never turns into a jump. */
const MOST_STEPS = 5;

/**
 * Rush's battle as it runs on the screen: the rules a step every TICK_MS, with where everything was the step before, so the screen can draw
 * between the two at its own rate. No drawing and no clock of its own (`advance` is told how long a frame was).
 */
export class Runner {
  readonly battle: Battle;
  /** Where each piece was a step ago, by id: x, y. */
  readonly was = new Map<number, { x: number; y: number }>();
  barWas: [number, number];
  /** How far into the next step, 0 to 1. */
  part = 0;
  private left = 0;
  private meetings = new Meetings();
  private queue: Command[] = [];
  private bots: { side: Side; skill: Skill; memory: BotMemory }[];

  constructor(seed: number, readonly decks: [CardId[], CardId[]], skill: Skill, private onEvents: (events: RushEvent[], met: Met[]) => void, both = false) {
    this.battle = newBattle(seed, decks);
    this.barWas = [this.battle.sides[0].bar, this.battle.sides[1].bar];
    this.bots = (both ? [0, 1] : [1]).map((side) => ({ side: side as Side, skill, memory: newBotMemory(seed + side) }));
  }

  /** Something of yours waits for the next step. */
  get said(): boolean {
    return this.queue.length > 0;
  }

  /** Yours, played at the next step. */
  say(c: Command): void {
    this.queue.push(c);
  }

  advance(ms: number): void {
    this.left = Math.min(this.left + ms, TICK_MS * MOST_STEPS);
    while (this.left >= TICK_MS && !this.battle.over) {
      this.left -= TICK_MS;
      this.stepOnce();
    }
    this.part = this.battle.over ? 1 : this.left / TICK_MS;
  }

  stepOnce(): void {
    const b = this.battle;
    for (const u of b.units) {
      const at = this.was.get(u.id);
      if (at) ((at.x = u.x), (at.y = u.y));
      else this.was.set(u.id, { x: u.x, y: u.y });
    }
    this.barWas[0] = b.sides[0].bar;
    this.barWas[1] = b.sides[1].bar;
    const said = this.queue;
    this.queue = [];
    for (const bot of this.bots) said.push(...botCommands(b, bot.side, bot.skill, bot.memory));
    const events = step(b, said);
    for (const e of events) if (e.e === "gone" || e.e === "crossed") this.was.delete(e.unit);
    const met = this.meetings.after(b);
    if (events.length || met.length) this.onEvents(events, met);
  }
}
