/**
 * The way out of the silent pool, by judged moves: a pooled player's pool games read after each one, on real players' games (their own,
 * and with an engine's moves planted), under today's rule and under rules that add up moves over every game, short ones too (release-rule.ts). A player's
 * judged games are drawn again at random to make a longer stay. Prints rates only.
 *
 * The games' numbers are the devices' (the pool reads the deep check's), so the rules are compared with each other here; the pool sim has
 * the live rule's own rates.
 *
 *   ANTICHEAT_MONTH=2026-07 RELEASE_HALF=<0|1> npx tsx packages/sim/scripts/anticheat-real/release-read.ts   (a rule picked on 0, counted on 1)
 */
import { mulberry32 } from "@chessroyale/core";
import { fnv1a } from "./common.ts";
import { gameInput } from "./analyze.ts";
import { load, type Person } from "./choice-read.ts";
import { own, plant, PLANTS, PREPS } from "./adding-read.ts";
import { STAY_RULES, stayGame, type StayGame } from "./release-rule.ts";

const STAY = Number(process.env.RELEASE_STAY ?? 40);
function stay(p: Person, moves: ReturnType<typeof own>, seed: number): StayGame[] {
  const rnd = mulberry32(seed);
  const each = p.games.map((g, i) => {
    return stayGame(gameInput(g.side, moves[i]!));
  });
  const at = each[0]!.input.at;
  return Array.from({ length: STAY }, (_, t) => {
    const g = each[Math.floor(rnd() * each.length)]!;
    const when = { at: at + t * 3_600_000, id: String(t) };
    const moved = <T extends { input: StayGame["input"] }>(r: T): T => ({ ...r, input: { ...r.input, ...when } });
    return { ...moved(g), after: { 4: moved(g.after[4]), 8: moved(g.after[8]) } };
  });
}

function main(): void {
  const people = load().filter((p) => p.group === "clean" && p.rating < 2380 && p.games.length >= 10 && (process.env.RELEASE_HALF === undefined || p.split === Number(process.env.RELEASE_HALF))).slice(0, Number(process.env.RELEASE_PEOPLE ?? 120));
  const random = people.filter((p) => p.set === "R");
  const kinds: [string, Person[], ((p: Person, s: number) => ReturnType<typeof own>)][] = [
    ["honest at random", random, own],
    ["honest, rated 200 under their strength", people.filter((p) => p.set === "U"), own],
    ...[...PREPS, ...PLANTS].map((k): [string, Person[], (p: Person, s: number) => ReturnType<typeof own>] => [k.name, random, (p, s) => plant(p, k, s)]),
  ];
  console.log(`| who | players | ${Object.keys(STAY_RULES).join(" | ")} |\n|---|---|${Object.keys(STAY_RULES).map(() => "---|").join("")}`);
  // (RELEASE_SLOT=i/n: every n-th kind, so parts run side by side.)
  const [slot, slots] = (process.env.RELEASE_SLOT ?? "0/1").split("/").map(Number) as [number, number];
  for (const [name, ps, moves] of kinds.filter((_, i) => i % slots === slot)) {
    if (!ps.length) continue;
    const stays = ps.map((p, i) => stay(p, moves(p, fnv1a(p.key) % 1e6), i + 1));
    const cells = Object.values(STAY_RULES).map((rule) => {
      const at = stays.map((gs) => {
        for (let k = 3; k <= STAY; k++) if (rule(gs.slice(0, k).reverse(), gs[0]!.input.rating)) return k;
        return Infinity;
      });
      const s = [...at].sort((a, b) => a - b);
      const share = (n: number) => `${Math.round((100 * at.filter((x) => x <= n).length) / at.length)}%`;
      const mid = s[Math.floor(s.length / 2)]!;
      return `${share(12)} by 12, ${share(STAY)} by ${STAY}; median ${mid === Infinity ? "never" : mid}`;
    });
    console.log(`| ${name} | ${ps.length} | ${cells.join(" | ")} |`);
  }
}
if (process.argv[1]?.endsWith("release-read.ts")) main();
