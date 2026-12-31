import { RUSH } from "@chessroyale/core";
import { fileX, LENGTH, WIDTH } from "../acts.ts";
import type { Battle, RushEvent, Side, SideState } from "../types.ts";
import { championDef } from "./index.ts";
import type { ChampionHand, ChampionId } from "./types.ts";

/** The champion bar, the five cards you see and playing one. */

/** A shuffled deck's first cards, and the bar as a battle starts. */
export const newHand = (deck: readonly ChampionId[] = []): ChampionHand => ({
  bar: RUSH.champs.bar.start,
  cards: Array.from({ length: RUSH.champs.shown }, (_, i) => deck[i] ?? null),
  deck: deck.slice(RUSH.champs.shown),
});

export function fillChampions(b: Battle, s: SideState): void {
  s.champs.bar = Math.min(RUSH.champs.bar.max, s.champs.bar + Math.round((RUSH.champs.bar.perStep * RUSH.champs.bar.byLevel[b.level - 1]!) / 100));
}

/** What keeps a card from being played now, or null. */
export function whyNot(b: Battle, side: Side, champ: ChampionId): "bar" | "champBar" | "out" | "same" | null {
  const s = b.sides[side];
  const cost = championDef(champ).cost * 1000;
  const out = b.champs.filter((c) => c.side === side);
  if (out.some((c) => c.champ === champ)) return "same";
  if (out.length >= RUSH.champs.out) return "out";
  if (s.champs.bar < cost) return "champBar";
  return s.bar < cost ? "bar" : null;
}

/** Where he comes down: on the arrow's file, or if his friend is too near it, on the nearest place that's clear of him (of two as near, the one nearer the middle). */
function landsAt(b: Battle, side: Side, x: number, wide: number): number {
  const apart = RUSH.champs.apart.walks;
  const friends = b.champs.filter((c) => c.side === side);
  const far = (at: number): number => Math.abs(at - x) * WIDTH + Math.abs(at - WIDTH / 2);
  const clear = [x, ...friends.flatMap((c) => [c.x - apart, c.x + apart])].filter((at) => at >= wide && at <= WIDTH - wide && friends.every((c) => Math.abs(c.x - at) >= apart));
  return clear.sort((p, q) => far(p) - far(q))[0] ?? x;
}

export function playChampion(b: Battle, ev: RushEvent[], side: Side, slot: number, champ: ChampionId): void {
  const s = b.sides[side];
  const hand = s.champs;
  if (hand.cards[slot] !== champ) return;
  const why = whyNot(b, side, champ);
  if (why) return void ev.push({ e: "champRefused", side, slot, why });
  const def = championDef(champ);
  s.bar -= def.cost * 1000;
  hand.bar -= def.cost * 1000;
  hand.cards[slot] = hand.deck.shift() ?? null;
  // (A broad one on the outer file stands a little further in, so he's whole on the board.)
  const wide = def.wide ?? RUSH.champs.wide;
  const x = landsAt(b, side, Math.max(wide, Math.min(WIDTH - wide, fileX(s.aim))), wide);
  const hp = def.hp ?? RUSH.champs.hp[def.cost - 1]!;
  const up = (y: number): number => (side === 0 ? y : LENGTH - y);
  const id = b.nextId++;
  b.champs.push({
    id, side, champ, x, y: up(RUSH.champs.wander.from), homeX: x, toX: x, toY: up(RUSH.champs.walksTo), pause: 0, hp, maxHp: hp, on: [{ effect: "hopping", left: RUSH.champs.drop }],
    next: def.passive.every, ult: Math.round((def.ult.fills * RUSH.champs.ultStart) / 100), doing: [],
  });
  ev.push({ e: "champIn", id, side, champ, slot }, { e: "champCard", side, slot, champ: hand.cards[slot]! });
}
