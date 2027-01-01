/**
 * Why honest people leave the silent pool faster here (two-games-pool.ts: 83% within 10 pool games) than in the pool's simulation (22 of 97):
 * here it's everybody, on their ordinary games. So the same people again: only those likeliest to be moved by mistake (the tenth with the
 * highest two games in a row by the two-game rule, those two games left out of what they play in the pool), and with fewer moves a game.
 *   DATA=<J5's files> EDGE=<J4's even half> npx tsx packages/sim/scripts/anticheat-real/two-games-way-out.ts
 */
import { readFileSync } from "node:fs";
import { FAIRPLAY } from "@chessroyale/core";
import { duelGameOdds, poolRead, type DuelGameInput, type DuelMove } from "@chessroyale/anticheat";
import { hardAt, input, type Side } from "./two-games-raw.ts";

type Counted = { ply: number; m?: Partial<DuelMove>; human?: [number, number, number?] };
const j4 = new Map(readFileSync(`${process.env.EDGE}/older.jsonl`, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as { p: number; n: number; plies: Counted[] }).map((g) => [`${g.p}|${g.n}`, new Map(g.plies.map((x) => [x.ply, x]))]));
const whole = (s: Side, low: number): DuelMove[] => s.moves.map((m) => {
  const c = j4.get(`${s.who.slice(3)}|${s.n}`)?.get(m.ply);
  const played = m.humanPlayed === undefined ? {} : { humanPlayed: m.humanPlayed / low };
  return c?.m && c.human ? ({ ...c.m, ...m, near: c.m.near ?? m.near, human: [c.human[0] / low, c.human[1]], ...played } as DuelMove) : ({ ...m, ...played, human: undefined } as DuelMove);
});
let seed = 5;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const by = new Map<string, Side[]>();
for (const s of hardAt(false).sort((a, b) => a.n - b.n)) (by.get(s.who) ?? by.set(s.who, []).get(s.who)!).push(s);
const people = [...by.values()].filter((v) => v.length >= 7).map((v) => {
  const e = v.map((s) => duelGameOdds(input(s))?.evidence ?? -99);
  const at = e.slice(1).map((x, i) => x + e[i]!).reduce((b, x, i, all) => (x > all[b]! ? i : b), 0);
  return { top: e[at]! + e[at + 1]!, all: v, rest: v.filter((_, i) => i !== at && i !== at + 1) };
}).sort((a, b) => b.top - a.top);
const few = people.slice(0, Math.round(people.length / 10));
const counted = (v: readonly DuelMove[]) => v.filter((m) => m.human).length;
console.log(`${people.length} people with 7 games or more; the likeliest tenth: ${few.length}, their highest pairs ${few.at(-1)!.top.toFixed(1)} to ${few[0]!.top.toFixed(1)}\n\n| Who | Moves counted a game | Level read | Out within 4 | 10 | 20 | 40 pool games |\n|---|---|---|---|---|---|---|`);
const DRAWS = Number(process.env.DRAWS ?? 20);
for (const [name, set] of [["everybody", people.map((p) => p.all)], ["the likeliest tenth", few.map((p) => p.rest)]] as const)
  for (const low of [1, 1.5])
    for (const keep of [1, 0.5, 0.25]) {
      const n = Math.max(1, Math.round((name === "everybody" ? 4 : 10) * (DRAWS / 20)));
      const freed: number[] = [];
      let [moves, games] = [0, 0];
      for (const v of set) for (let k = 0; k < n; k++) {
        const list: DuelGameInput[] = [];
        for (let g = 1; g <= 40; g++) {
          const all = whole(v[Math.floor(rnd() * v.length)]!, low);
          const m = all.slice(0, Math.max(1, Math.ceil(all.length * keep)));
          [moves, games] = [moves + counted(m), games + 1];
          list.unshift({ id: String(g), at: g * 3_600_000, moves: m, deep: m, source: "devices", score: 0.5, rating: 1500, opp: 1500, rd: 60, level: 1620, above: false });
          if (poolRead(list, 1500, g * 3_600_000 + 1, { again: false, locked: false, mode: "1v1" }, 0, FAIRPLAY.anticheat, FAIRPLAY.duel).action === "release") { freed.push(g); break; }
        }
      }
      console.log(`| ${name} | ${(moves / games).toFixed(1)}${keep < 1 ? ` (the first ${100 * keep}% of each game)` : ""} | ${low === 1 ? "right" : "1.5 times too low"} | ${[4, 10, 20, 40].map((g) => `${Math.round((100 * freed.filter((x) => x <= g).length) / (set.length * n))}%`).join(" | ")} |`);
    }
