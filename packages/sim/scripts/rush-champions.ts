import { botCommands, championDeck, CHAMPIONS, newBattle, newBotMemory, step, type BotSkill, type ChampionId } from "@chessroyale/chess/rush";

/**
 * Rush's champions, measured by the game's own computer against itself (docs/areas/rush.md, "Champions"):
 *   npx tsx packages/sim/scripts/rush-champions.ts lives [battles] [skill]   how long each one lives, how often he's beaten, his ults and what they reach
 *   npx tsx packages/sim/scripts/rush-champions.ts worth [battles] [skill] [0/4]   a deck with five of him against the ready-made ones
 * Each takes well under a minute at the numbers it starts with.
 */
const [mode = "lives", battles = mode === "lives" ? "400" : "60", skill = "normal", part = "0/1"] = process.argv.slice(2);
/** "1/4": the second quarter of them, so four can run side by side. */
const [quarter, of4] = part.split("/").map(Number) as [number, number];
const N = Number(battles);

interface Seen { ins: number; steps: number; beaten: number; ults: number; hits: number }
const seen = new Map<ChampionId, Seen>();
const of = (id: ChampionId): Seen => seen.get(id) ?? (seen.set(id, { ins: 0, steps: 0, beaten: 0, ults: 0, hits: 0 }), seen.get(id)!);

function battle(decks: [ChampionId[], ChampionId[]], seed: number): { winner: 0 | 1 | null; minutes: number; why: string } {
  const b = newBattle(seed, [[], []], decks);
  const minds = [newBotMemory(seed * 2 + 1), newBotMemory(seed * 2 + 2)] as const;
  while (!b.over && b.tick < 9000) {
    const events = step(b, [...botCommands(b, 0, skill as BotSkill, minds[0]), ...botCommands(b, 1, skill as BotSkill, minds[1])]);
    for (const e of events) {
      if (e.e === "champIn") of(e.champ).ins++;
      else if (e.e === "champGone") of(e.champ).beaten++;
      else if (e.e === "ult") of(e.champ).ults++;
      else if (e.e === "part") of(e.by).hits += e.units.length;
      else if (e.e === "shotHit") of(e.by).hits += e.units.length;
      else if (e.e === "fieldHit") of(e.by).hits++;
    }
    for (const c of b.champs) of(c.champ).steps++;
  }
  return { winner: b.over?.winner ?? null, minutes: b.tick / 1200, why: b.over?.why ?? "none" };
}

/** Five of him, and the first five of a ready-made deck that aren't. */
const deckOf = (id: ChampionId, seed: number): ChampionId[] => [...Array<ChampionId>(5).fill(id), ...championDeck(seed).filter((c) => c !== id).slice(0, 5)];
const percent = (n: number, all: number): string => `${Math.round((100 * n) / Math.max(1, all))}%`.padStart(4);

if (mode === "lives") {
  const all = Array.from({ length: N }, (_, i) => battle([championDeck(i), championDeck(i * 7 + 1)], i + 1));
  const minutes = all.map((r) => r.minutes).sort((p, q) => p - q);
  const ins = [...seen.values()].reduce((n, s) => n + s.ins, 0);
  console.log(`${N} battles, ${skill}: ${(ins / N / 2).toFixed(1)} champions a side, median ${minutes[N >> 1]!.toFixed(1)} min, ${percent(all.filter((r) => r.why === "time").length, N)} to the whistle, lower side wins ${percent(all.filter((r) => r.winner === 0).length, N)}`);
  for (const c of CHAMPIONS) {
    const s = of(c.id);
    console.log(`${c.cost} ${c.name.padEnd(14)} in ${String(s.ins).padStart(4)}  lives ${(s.steps / Math.max(1, s.ins) / 20).toFixed(0).padStart(4)} s  beaten ${percent(s.beaten, s.ins)}  ults ${(s.ults / Math.max(1, s.ins)).toFixed(1)}  reached ${(s.hits / Math.max(1, s.ins)).toFixed(0)}`);
  }
} else {
  for (const c of CHAMPIONS.filter((_, i) => i % of4 === quarter)) {
    let won = 0;
    for (let i = 0; i < N; i++) {
      const side = (i % 2) as 0 | 1;
      const mine = deckOf(c.id, i);
      const against = (theirs: ChampionId[]): number => (battle(side ? [theirs, mine] : [mine, theirs], i + 7000).winner === side ? 1 : 0);
      won += against(championDeck(i * 3 + 1));
    }
    console.log(`${c.cost} ${c.name.padEnd(14)} against decks ${percent(won, N)}`);
  }
}
