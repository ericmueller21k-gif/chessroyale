/**
 * Rush: the computer against itself at each skill, each skill against the next, and one piece spammed against the normal computer.
 * For tuning: npx tsx packages/chess/scripts/rush-battles.ts [battles, 40] [bar.perStep=20 pieces.rook.hp=250 ... to try numbers]
 */
import { RUSH } from "@chessroyale/core";
import { botCommands, cardDef, deckFor, newBattle, newBotMemory, PIECES, step, type Battle, type BotSkill, type Command, type Side } from "../src/rush/index.ts";
import { spammer } from "../test/rush-duel.ts";

const N = Number(process.argv[2] ?? 40);
for (const [path, value] of process.argv.slice(3).map((a) => a.split("=") as [string, string])) {
  const keys = path.split(".");
  const last = keys.pop()!;
  (keys.reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], RUSH) as Record<string, number>)[last] = Number(value);
}
type Player = (b: Battle, side: Side) => Command[];
const computer = (skill: BotSkill, seed: number): Player => {
  const m = newBotMemory(seed);
  return (b, side) => botCommands(b, side, skill, m);
};
interface Tally { sent: number; out: number; home: number; faded: number; points: number }
const played = { cards: 0, level3: 0, heroes: 0, big: 0 };
const tally: Record<string, Tally> = {};
function battle(seed: number, up: Player, down: Player, count = false, cards: boolean | [string[], string[]] = true): Battle {
  const b = newBattle(seed, Array.isArray(cards) ? cards : cards ? [deckFor(seed), deckFor(seed + 500)] : [[], []]);
  const of = (k: string): Tally => (tally[k] ??= { sent: 0, out: 0, home: 0, faded: 0, points: 0 });
  while (!b.over && b.tick < 9000) {
    const sides = new Map(b.units.map((u) => [u.id, u.side]));
    for (const e of step(b, [...up(b, 0), ...down(b, 1)]))
      if (count) {
        if (e.e === "card") {
          const c = cardDef(e.card)!;
          played.cards++;
          if (c.tier === 3) played.level3++;
          if (c.type === "hero") played.heroes++;
          if (c.cost >= 5000) played.big++;
        }
        if (e.e === "sent") of(e.kind).sent++;
        if (e.e === "crossed") sides.get(e.unit) === e.side ? of(e.kind).out++ : of(e.kind).home++;
        if (e.e === "crossed") of(e.kind).points += e.points;
        if (e.e === "gone" && e.why === "faded") of(e.kind).faded++;
      }
  }
  return b;
}
function set(name: string, up: (seed: number) => Player, down: (seed: number) => Player, count = false, cards = true): void {
  const bs = Array.from({ length: N }, (_, i) => battle(i + 1, up(i + 1), down(i + 501), count, cards));
  const mins = bs.map((b) => b.tick / 1200).sort((p, q) => p - q);
  const wins = bs.filter((b) => b.over?.winner === 0).length;
  const avg = (side: Side): string => (bs.reduce((n, b) => n + b.sides[side].points, 0) / N).toFixed(1);
  console.log(name.padEnd(20), `first wins ${String(Math.round((100 * wins) / N)).padStart(3)}%`, `points ${avg(0)}:${avg(1)}`, `minutes ${mins[0]!.toFixed(1)} / ${mins[N >> 1]!.toFixed(1)} / ${mins[N - 1]!.toFixed(1)}`);
}
for (const k of ["easy", "normal", "hard"] as const) set(`${k} v ${k}`, (s) => computer(k, s), (s) => computer(k, s), k === "normal");
set("without cards", (s) => computer("normal", s), (s) => computer("normal", s), false, false);
set("normal v easy", (s) => computer("normal", s), (s) => computer("easy", s));
set("hard v normal", (s) => computer("hard", s), (s) => computer("normal", s));
console.log("\nnormal v normal, cards a battle (both sides):", Object.entries(played).map(([k, n]) => `${k} ${(n / N).toFixed(1)}`).join("  "));
for (const k of ["easy", "normal", "hard"] as const) set(`nobody v ${k}`, () => () => [], (s) => computer(k, s));
const against = Array.from({ length: 3 * N }, (_, i) => battle(i + 1, computer("normal", i + 1), computer("normal", i + 501), false, [deckFor(i + 1), []]));
console.log(`a ready-made deck beats none ${Math.round((100 * against.filter((b) => b.over?.winner === 0).length) / against.length)}%`);
// One card twenty times over against a ready-made deck, both played by the normal computer.
const full = (id: string): string => {
  const bs = Array.from({ length: N }, (_, i) => battle(i + 1, computer("normal", i + 1), computer("normal", i + 501), false, [Array(20).fill(id), deckFor(i + 501)]));
  return `${id} ${Math.round((100 * bs.filter((b) => b.over?.winner === 0).length) / N)}%`;
};
console.log("a deck of only:", ["carrot", "frost", "firework", "lasso", "funhouse", "seeds", "lightning", "shell"].map(full).join("  "));
console.log("\nnormal v normal: a piece's part");
for (const [k, t] of Object.entries(tally).sort(([, p], [, q]) => q.points - p.points)) console.log(k.padEnd(8), `sent ${String(t.sent).padStart(4)}  across ${Math.round((100 * t.out) / t.sent)}%  went home ${Math.round((100 * t.home) / t.sent)}%  faded ${Math.round((100 * t.faded) / t.sent)}%  points a battle ${(t.points / N).toFixed(1)}`);
console.log("");
for (const p of PIECES) set(`only ${p}`, () => spammer(p), (s) => computer("normal", s), false, false);
