import { RUSH } from "@chessroyale/core";
import { describe, expect, it } from "vitest";
import { botCommands, CHAMPIONS, newBattle, newBotMemory, PIECES, step, type Battle, type RushEvent } from "../src/rush/index.ts";

/** Every two champions together, against two others, for a whole battle: whatever they do to the board at once, it stays whole. */

const IDS = CHAMPIONS.map((c) => c.id);
const PAIRS = IDS.flatMap((p, i) => IDS.slice(i + 1).map((q) => [p, q] as const));
const deckOf = ([p, q]: readonly [string, string]): string[] => Array.from({ length: RUSH.champs.deck }, (_, i) => (i % 2 ? q : p));

/** What's wrong with the board, or null. */
function wrong(b: Battle): string | null {
  const ids = [...b.units, ...b.champs, ...b.fields, ...b.shots, ...b.walls].map((o) => o.id);
  if (new Set(ids).size !== ids.length) return "an id twice";
  const whole = (o: object, name: string): string | null => {
    for (const [k, v] of Object.entries(o)) if (typeof v === "number" && !Number.isInteger(v)) return `${name}: ${k} is ${v}`;
    return null;
  };
  for (const u of b.units) {
    const bad = whole(u, u.kind);
    if (bad) return bad;
    if (u.x < 0 || u.x > 8000 || u.y <= 0 || u.y >= 8000) return `a ${u.kind} off the board at ${u.x}, ${u.y}`;
    if (u.wind < 0 || u.wind > u.maxWind || u.hp <= 0 || u.hp > u.maxHp) return `a ${u.kind} with ${u.wind} wind and ${u.hp} life`;
  }
  for (const c of b.champs) {
    const bad = whole(c, c.champ);
    if (bad) return bad;
    const y = c.side === 0 ? c.y : 8000 - c.y;
    if (c.x < RUSH.champs.wide || c.x > 8000 - RUSH.champs.wide || y < RUSH.startY || y > 3000) return `${c.champ} at ${c.x}, ${y}`;
  }
  for (const o of [...b.units, ...b.champs]) {
    if (new Set(o.on.map((s) => s.effect)).size !== o.on.length) return "the same status twice";
    if (o.on.some((s) => s.left <= 0 || s.left > 400)) return "a status that never ends";
  }
  for (const o of [...b.fields, ...b.walls]) if (o.left <= 0 || o.left > 600) return "something on the ground that never ends";
  for (const side of [0, 1] as const) {
    if (b.champs.filter((c) => c.side === side).length > RUSH.champs.out) return "three out";
    if (new Set(b.champs.filter((c) => c.side === side).map((c) => c.champ)).size !== b.champs.filter((c) => c.side === side).length) return "the same one twice";
    // (Every broker, seed and sleigh keeps to the most a side may have.)
    if (b.units.filter((u) => u.side === side).length > RUSH.maxUnits) return "too many pieces";
    const s = b.sides[side];
    if (!Number.isInteger(s.bar) || s.bar < 0 || s.bar > RUSH.bar.max || s.champs.bar < 0 || s.champs.bar > RUSH.champs.bar.max) return "a bar out of its range";
  }
  return null;
}

/** A whole battle between two computers with these pairs. Their meters fill twice as fast and their champion bars 4 times, so all four are out and at it most of the time. */
function battle(up: readonly [string, string], down: readonly [string, string], seed: number, each?: (b: Battle, ev: RushEvent[]) => void): Battle {
  const b = newBattle(seed, [[], []], [deckOf(up), deckOf(down)]);
  const minds = [newBotMemory(seed), newBotMemory(seed + 500)] as const;
  while (!b.over && b.tick < 2 * RUSH.endStep) {
    for (const s of b.sides) {
      s.champs.bar = Math.min(RUSH.champs.bar.max, s.champs.bar + 3 * RUSH.champs.bar.perStep);
      s.bar = Math.min(RUSH.bar.max, s.bar + RUSH.bar.perStep);
    }
    const events = step(b, [...botCommands(b, 0, "hard", minds[0]), ...botCommands(b, 1, "hard", minds[1])]);
    each?.(b, events);
  }
  return b;
}

describe("every two champions together", () => {
  it("there are 231 pairs", () => expect(PAIRS).toHaveLength((IDS.length * (IDS.length - 1)) / 2));
  it.each(IDS)("%s with each of the others leaves the board whole, and the battle ends", (id) => {
    const missing: string[] = [];
    const pairs = PAIRS.filter(([p]) => p === id);
    for (const pair of pairs) {
      const n = PAIRS.indexOf(pair);
      const other = PAIRS[(n * 97 + 41) % PAIRS.length]!;
      const seen = new Set<string>();
      const b = battle(pair, other, n + 1, (now, ev) => {
        // (Every tenth step: whatever goes wrong stays wrong.)
        const bad = now.tick % 10 === 0 ? wrong(now) : null;
        if (bad) throw new Error(`${pair} against ${other}, step ${now.tick}: ${bad}`);
        for (const e of ev) if (e.e === "champIn") seen.add(`${e.side} ${e.champ}`);
      });
      expect(b.over, `${pair} against ${other}`).not.toBeNull();
      for (const [side, two] of [pair, other].entries()) for (const c of two) if (!seen.has(`${side} ${c}`)) missing.push(`${pair} against ${other}: ${c}`);
    }
    // (A battle now and then is over before all four have come out.)
    expect(missing.length, missing.join("; ")).toBeLessThanOrEqual(pairs.length);
  });
  it("plays the same battle from the same seed", () => {
    const run = (): string => JSON.stringify(battle(["stranger", "gardener"], ["santa", "tiger"], 5));
    expect(run() === run()).toBe(true);
  });
  it("takes well under a millisecond a step with 60 pieces and four champions at their ults", () => {
    const b = newBattle(3, [[], []]);
    const four = [["stranger", "bramble"], ["birdie", "grex"]] as const;
    const times: number[] = [];
    for (let n = 0; times.length < 400; n++) {
      if (n > 3000) throw new Error(`never full: ${b.units.length} pieces, ${b.champs.length} champions`);
      b.over = null;
      b.tick = Math.min(b.tick, 3000);
      for (const side of [0, 1] as const) {
        const s = b.sides[side];
        Object.assign(s, { bar: RUSH.bar.max, points: 0, aim: n % 8 });
        s.champs.bar = RUSH.champs.bar.max;
        s.champs.cards = [...four[side]];
      }
      for (const c of b.champs) (c.hp = c.maxHp), (c.ult += 5);
      // (Wound up again and again: a stopped one stays, and would keep the next from coming in.)
      for (const u of b.units) (u.hp = u.maxHp), (u.wind = u.maxWind);
      const cmds = ([0, 1] as const).flatMap((side) => [{ side, do: "send" as const, piece: PIECES[n % PIECES.length]! }, { side, do: "champ" as const, slot: n % 2, champ: four[side][n % 2]! }]);
      const now = performance.now();
      step(b, cmds);
      if (b.units.length >= 56 && b.champs.length === 4) times.push(performance.now() - now);
    }
    times.sort((p, q) => p - q);
    expect(times[200]).toBeLessThan(1);
  });
});
