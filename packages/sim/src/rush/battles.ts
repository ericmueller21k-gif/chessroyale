import { RUSH } from "@chessroyale/core";
import { botCommands, championDeck, deckFor, newBattle, newBotMemory, step, unitDef, type Battle, type BotSkill, type CardId, type ChampionId, type RushEvent, type Side } from "@chessroyale/chess/rush";
import { deckOf, player, type Player } from "./players.ts";
import { reader } from "./reader.ts";
import { STEPS, tapper } from "./tapper.ts";
import type { Way } from "./ways.ts";

/** One of Rush's battles between two small players (or the game's own computer), and what's worth knowing about it afterward. */

export type Who = Way | BotSkill;
export const nameOf = (w: Who): string => (typeof w === "string" ? `computer ${w}` : w.name);

/** What a side did with one kind of piece: sent, across, home over its own edge, beaten; the bar it took; points for and against. */
export interface Part { sent: number; across: number; home: number; beaten: number; bar: number; for: number; against: number }

export interface Result {
  winner: 0 | 1 | null;
  why: "points" | "time" | "none";
  minutes: number;
  points: [number, number];
  /** Times the lead went from one side to the other, the most each side was behind at any moment, and the lead at 1:00. */
  leads: number;
  behind: [number, number];
  lead1: number;
  /** Steps with a full bar, and the bar spent on cards. */
  full: [number, number];
  cardBar: [number, number];
  cards: [CardId[], CardId[]];
  parts: [Record<string, Part>, Record<string, Part>];
}

const none = (): Part => ({ sent: 0, across: 0, home: 0, beaten: 0, bar: 0, for: 0, against: 0 });

/** `champs`: each side's ten, in place of the ready-made ones. `watch` sees every step's events, after the step. */
export interface Options { champs?: readonly [ChampionId[], ChampionId[]]; watch?: (b: Battle, events: readonly RushEvent[]) => void }

export function battle(a: Who, c: Who, seed: number, limit = 15000, { champs, watch }: Options = {}): Result {
  const deck = (w: Who, s: number): CardId[] => (!RUSH.cards.on ? [] : typeof w === "string" ? deckFor(s) : w.cards === "none" ? [] : deckOf(w, s, deckFor));
  // (The ready-made champion decks aren't equally strong: 16 battles in a row go through every pair of the four.)
  const b = newBattle(seed, [deck(a, seed * 2 + 1), deck(c, seed * 2 + 2)], RUSH.champs.on ? [...(champs ?? [championDeck(seed), championDeck(Math.floor(seed / 4))])] : undefined);
  const make = (w: Who, s: number): Player => {
    if (typeof w !== "string") return w.taps ? tapper(w.taps, s) : w.reads ? reader(s, w.never) : player(w, s);
    const m = newBotMemory(s);
    return (bb, side) => botCommands(bb, side, w, m);
  };
  const [up, down] = [make(a, seed * 2 + 1), make(c, seed * 2 + 2)];
  const r: Result = { winner: null, why: "none", minutes: 0, points: [0, 0], leads: 0, behind: [0, 0], lead1: 0, full: [0, 0], cardBar: [0, 0], cards: [[], []], parts: [{}, {}] };
  // (Whose it was when it was sent: a painted piece counts for whoever has it as it crosses.)
  const own = new Map<number, Side>();
  const part = (side: Side, kind: string): Part => (r.parts[side][kind] ??= none());
  let ahead = 0;
  while (!b.over && b.tick < limit) {
    for (const u of b.units) own.set(u.id, u.side);
    const bars = [b.sides[0].bar, b.sides[1].bar];
    const cmds = [...up(b, 0), ...down(b, 1)];
    const events = step(b, cmds);
    watch?.(b, events);
    // (What was tapped is paid for at the tap, whether it goes at once or waits for room.)
    for (const c of cmds) if (c.do === "send" && !events.some((e) => e.e === "refused" && e.side === c.side)) part(c.side, c.piece).bar += unitDef(b, c.side, c.piece).cost;
    for (const e of events) {
      if (e.e === "sent") {
        own.set(e.unit, e.side);
        part(e.side, e.kind).sent++;
      } else if (e.e === "crossed") {
        const mine = own.get(e.unit)!;
        const p = part(mine, e.kind);
        if (mine === e.side) (p.across++, (p.for += e.points));
        else (p.home++, (p.against += e.points));
      } else if (e.e === "gone") part(e.side, e.kind).beaten++;
      else if (e.e === "card") r.cards[e.side].push(e.card);
    }
    for (const side of [0, 1] as const) {
      if (bars[side]! >= 9900) r.full[side]++;
      r.behind[side] = Math.max(r.behind[side], b.sides[1 - side]!.points - b.sides[side].points);
    }
    const now = Math.sign(b.sides[0].points - b.sides[1].points);
    if (now && ahead && now !== ahead) r.leads++;
    if (now) ahead = now;
    if (b.tick === 60 * STEPS) r.lead1 = b.sides[0].points - b.sides[1].points;
  }
  r.winner = b.over ? b.over.winner : null;
  r.why = b.over ? b.over.why : "none";
  r.minutes = b.tick / (60 * STEPS);
  r.points = [b.sides[0].points, b.sides[1].points];
  return r;
}
