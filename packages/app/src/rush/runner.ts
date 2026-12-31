import { TICK_MS, isTurned, type Battle, type CardId, type ChampionId, type Command, type PieceId, type RushEvent, type Side, type Unit } from "@chessroyale/chess/rush";
import { Meetings, coilsNext, type Met } from "./feel.ts";
import type { Skill } from "./kept.ts";
import { botCommands, cardDef, championDef, newBattle, newBotMemory, step, unitDef, type BotMemory } from "./rules.ts";

/** After a long frame the battle catches up at most this many steps, then lets the rest go: a hitch never turns into a jump. */
const MOST_STEPS = 5;
/** A champion who has just come into a place of the row can't be played this long (steps), so a double tap plays one card and never two. The card slides in as long (champs.css, `cf-in`). */
export const ARRIVES = 600 / TICK_MS;

/** A piece you've tapped, from the tap to the rules' next step (at most TICK_MS): it stands on its file's arrow. `at`: when, ms. */
export interface Tapped { piece: PieceId; file: number; at: number }
type Refused = Extract<RushEvent, { e: "refused" | "champRefused" }>;
/** Each side's ten champions, yours first. */
export type Champions = [ChampionId[], ChampionId[]];

/**
 * Rush's battle as it runs on the screen: the rules a step every TICK_MS, with where everything was the step before, so the screen can draw
 * between the two at its own rate. No drawing and no clock of its own (`advance` is told how long a frame was).
 */
export class Runner {
  readonly battle: Battle;
  /** Where each piece was a step ago, by id: x, y. */
  readonly was = new Map<number, { x: number; y: number }>();
  barWas: [number, number];
  private champBarWas: number;
  /** How far into the next step, 0 to 1. */
  part = 0;
  private left = 0;
  private meetings = new Meetings();
  private queue: Command[] = [];
  tapped: Tapped[] = [];
  /** The step each place of your champions' row got its card in. */
  readonly dealt = new Map<number, number>();
  /** What your taps and cards have taken from the bar since the last step. */
  owed = 0;
  private champOwed = 0;
  private bots: { side: Side; skill: Skill; memory: BotMemory }[];

  constructor(seed: number, readonly decks: [CardId[], CardId[]], skill: Skill, private onEvents: (events: RushEvent[], met: Met[], coils: Unit[]) => void, both = false, readonly champs: Champions | null = null) {
    this.battle = newBattle(seed, decks, champs ?? undefined);
    this.champBarWas = this.battle.sides[0].champs.bar;
    this.barWas = [this.battle.sides[0].bar, this.battle.sides[1].bar];
    this.bots = (both ? [0, 1] : [1]).map((side) => ({ side: side as Side, skill, memory: newBotMemory(seed + side) }));
  }

  /** Played at the next step, as it is (your arrow; a scene's pieces). */
  say(c: Command): void {
    this.queue.push(c);
  }

  /**
   * A piece, a card or a champion of yours, played at the next step, if the rules will have it: they're asked at once, on a copy of the battle, so the screen
   * can answer in the next frame. Else why not, and nothing is played. Two go unanswered: "over" (the last point
   * is scored, and the end is about to be shown) and "new" (the second tap of two on a champion's card).
   */
  ask(c: Extract<Command, { do: "send" | "card" | "champ" }>, at = 0): Refused["why"] | "over" | "new" | null {
    if (this.battle.over) return "over";
    // (His card is taken already, or the next one has only just come into its place.)
    if (c.do === "champ" && (this.battle.tick - (this.dealt.get(c.slot) ?? -ARRIVES) < ARRIVES || this.queue.some((q) => q.do === "champ" && q.side === 0 && q.slot === c.slot))) return "new";
    const copy = structuredClone(this.battle);
    const no = step(copy, [...this.queue, c]).find((e): e is Refused => (e.e === "refused" || e.e === "champRefused") && e.side === 0);
    if (no) return no.why;
    this.queue.push(c);
    const cost = c.do === "send" ? unitDef(this.battle, 0, c.piece).cost : c.do === "card" ? cardDef(c.card).cost : championDef(c.champ).cost * 1000;
    this.owed += cost;
    if (c.do === "champ") this.champOwed += cost;
    if (c.do === "send") this.tapped.push({ piece: c.piece, file: copy.sides[0].aim, at });
    return null;
  }

  /** Your bar as it's shown, in thousandths: between two steps, less what you've just spent. */
  get bar(): number {
    return Math.max(0, this.barWas[0] + (this.battle.sides[0].bar - this.barWas[0]) * this.part - this.owed);
  }

  /** Your champion bar, the same way. */
  get champBar(): number {
    return Math.max(0, this.champBarWas + (this.battle.sides[0].champs.bar - this.champBarWas) * this.part - this.champOwed);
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
    this.barWas[0] = Math.max(0, b.sides[0].bar - this.owed);
    this.champBarWas = Math.max(0, b.sides[0].champs.bar - this.champOwed);
    this.owed = this.champOwed = 0;
    this.tapped = [];
    this.barWas[1] = b.sides[1].bar;
    const said = this.queue;
    this.queue = [];
    for (const bot of this.bots) said.push(...botCommands(b, bot.side, bot.skill, bot.memory));
    const soon = b.units.filter(coilsNext);
    const events = step(b, said);
    for (const e of events)
      if (e.e === "gone" || e.e === "crossed") this.was.delete(e.unit);
      else if (e.e === "champCard" && e.side === 0) this.dealt.set(e.slot, b.tick);
    const met = this.meetings.after(b);
    // (Turned pieces that began to wind themselves up in this step.)
    const coils = soon.filter((u) => b.units.includes(u) && !coilsNext(u) && isTurned(u));
    if (events.length || met.length || coils.length) this.onEvents(events, met, coils);
  }
}
