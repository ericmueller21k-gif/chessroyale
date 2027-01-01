/**
 * The silent pool for cheaters who mix in the engine's 2nd and 3rd choices (the second reading's review, Jan 1, 2027): two-games-mixed.ts's
 * people, already in the pool, play 40 games drawn from their own six with an engine's choices by each habit. How many a release lets out by
 * the rule as it ships, with the first reading alone, and with neither reading; and the same people on their own moves.
 *   DATA=<J5's files> ASKED=<two-games-mixed-ask.ts's folder> npx tsx packages/sim/scripts/anticheat-real/two-games-mix-pool.ts
 */
import { FAIRPLAY } from "@chessroyale/core";
import { poolRead, type DuelGameInput, type DuelSettings } from "@chessroyale/anticheat";
import { HABITS, rnd, whole } from "./two-games-mixed.ts";
import { ALONE } from "./two-games-raw.ts";

const [GAMES, DRAWS, OWN] = [40, Number(process.env.DRAWS ?? 6), "their own moves"];
const d = FAIRPLAY.duel;
const RULES: [string, DuelSettings][] = [["as it ships", d], ["the first reading alone", ALONE], ["neither", { ...ALONE, odds: { ...ALONE.odds, bars: [] } } as unknown as DuelSettings]];
console.log(`${whole.length} people, ${GAMES} pool games each, ${DRAWS} draws a person\n| Engine | They play | Rule | Locked | Let out within 10 games | 20 | 40 |\n|---|---|---|---|---|---|---|`);
for (const engine of ["Stockfish 19, full network", "Stockfish 16, phone"])
  for (const habit of [...Object.keys(HABITS), ...(engine.startsWith("Stockfish 19") ? [OWN] : [])]) {
    const out = RULES.map(() => ({ locked: 0, freed: [] as number[] }));
    for (const p of whole)
      for (let k = 0; k < DRAWS; k++) {
        const drawn = Array.from({ length: GAMES }, () => p.games.get(Math.floor(rnd() * 6))!.flatMap((x) => x.play(habit === OWN ? x.own : HABITS[habit]!(x.choices[engine]!)) ?? []));
        RULES.forEach(([, rule], i) => {
          const games: DuelGameInput[] = [];
          for (let n = 1; n <= GAMES; n++) {
            const [at, moves] = [n * 3_600_000, drawn[n - 1]!];
            games.unshift({ id: String(n), at, moves, deep: moves, source: "devices", score: 0.5, rating: 1500, opp: 1500, rd: 60, level: 1620, above: false });
            const read = poolRead(games, 1500, at + 1, { again: false, locked: false, mode: "1v1" }, 0, FAIRPLAY.anticheat, rule);
            if (read.action === "lock") return void out[i]!.locked++;
            if (read.action === "release") return void out[i]!.freed.push(n);
          }
        });
      }
    const pc = (n: number) => { const s = (100 * n) / (whole.length * DRAWS); return `${s.toFixed(s && s < 10 ? 1 : 0)}%`; };
    RULES.forEach(([name], i) => console.log(`| ${engine} | ${habit} | ${name} | ${pc(out[i]!.locked)} | ${[10, 20, 40].map((n) => pc(out[i]!.freed.filter((x) => x <= n).length)).join(" | ")} |`));
  }
