import { baseDef, botCommands, championDeck, championDef, CHAMPIONS, newBattle, newBotMemory, step, type Battle, type BotSkill, type ChampionId, type Side } from "@chessroyale/chess/rush";

/**
 * Rush's champions, measured by the game's own computer against itself (docs/areas/rush.md, "Champions"):
 *   npx tsx packages/sim/scripts/rush-champions.ts lives [battles] [skill]        how long each one lives, his ults, what beating him takes, and how much of the fighting is the champions'
 *   npx tsx packages/sim/scripts/rush-champions.ts worth [battles] [skill] [0/4]  a deck with three of him in place of its own nearest in cost, against the same deck without him
 * `0/4` is the first quarter of them, so four can run side by side.
 */
const [mode = "lives", battles = mode === "lives" ? "250" : "100", skill = "normal", part = "0/1"] = process.argv.slice(2);
const N = Number(battles);
const [quarter, of4] = part.split("/").map(Number) as [number, number];

interface Seen { ins: number; steps: number; beaten: number; ults: number; spent: number; carried: number; came: number }
const seen = new Map<ChampionId, Seen>(CHAMPIONS.map((c) => [c.id, { ins: 0, steps: 0, beaten: 0, ults: 0, spent: 0, carried: 0, came: 0 }]));
/** Pieces beaten or turned, all of them and by a champion's doing. */
const lost = { all: 0, champs: 0 };

function battle(decks: [ChampionId[], ChampionId[]], seed: number, watch = true): { b: Battle; winner: Side | null } {
  const b = newBattle(seed, [[], []], decks);
  const minds = [newBotMemory(seed * 2 + 1), newBotMemory(seed * 2 + 2)] as const;
  /** The step a champion last did something to a piece, and the pieces that have pressed on each champion. */
  const reached = new Map<number, number>();
  const pressed = new Map<number, Map<number, number>>();
  const came = [new Set<ChampionId>(), new Set<ChampionId>()] as const;
  while (!b.over && b.tick < 9000) {
    const events = step(b, [...botCommands(b, 0, skill as BotSkill, minds[0]), ...botCommands(b, 1, skill as BotSkill, minds[1])]);
    if (!watch) continue;
    for (const e of events) {
      if (e.e === "part" || e.e === "shotHit") for (const id of e.units) reached.set(id, b.tick);
      else if (e.e === "fieldHit") reached.set(e.unit, b.tick);
      else if (e.e === "champIn") (seen.get(e.champ)!.ins++, came[e.side].add(e.champ), pressed.set(e.id, new Map()));
      else if (e.e === "ult") seen.get(e.champ)!.ults++;
      else if (e.e === "champGone") {
        const s = seen.get(e.champ)!;
        s.beaten++;
        s.spent += [...pressed.get(e.id)!.values()].reduce((n, cost) => n + cost, 0);
      }
    }
    // (A piece that was held, marked or hurt in the last second and a half is the champion's, and one he turned in this step.)
    for (const e of events) {
      if (e.e !== "turned" && !(e.e === "gone" && (e.why === "beaten" || e.why === "zapped"))) continue;
      lost.all++;
      if (b.tick - (reached.get(e.unit) ?? -99) <= (e.e === "turned" ? 0 : 30)) lost.champs++;
    }
    for (const c of b.champs) seen.get(c.champ)!.steps++;
    for (const u of b.units) if (u.against !== undefined) pressed.get(u.against)?.set(u.id, baseDef(u.kind).cost);
  }
  if (watch) for (const side of [0, 1] as const) for (const id of new Set(decks[side])) (seen.get(id)!.carried++, (seen.get(id)!.came += came[side].has(id) ? 1 : 0));
  return { b, winner: b.over?.winner ?? null };
}

const percent = (n: number, all: number): string => `${Math.round((100 * n) / Math.max(1, all))}%`.padStart(4);

if (mode === "lives") {
  const all = Array.from({ length: N }, (_, i) => battle([championDeck(i), championDeck(i * 7 + 1)], i + 1));
  const minutes = all.map(({ b }) => b.tick / 1200).sort((p, q) => p - q);
  const ins = [...seen.values()].reduce((n, s) => n + s.ins, 0);
  console.log(`${N} battles, ${skill}: ${(ins / N / 2).toFixed(1)} champions a side, median ${minutes[N >> 1]!.toFixed(1)} min, ${percent(all.filter(({ b }) => b.over?.why === "time").length, N)} to the whistle, lower side wins ${percent(all.filter((r) => r.winner === 0).length, N)}, champions' share of what's beaten or turned ${percent(lost.champs, lost.all)}`);
  for (const c of CHAMPIONS) {
    const s = seen.get(c.id)!;
    console.log(`${c.cost} ${c.name.padEnd(14)} in ${String(s.ins).padStart(4)}  in ${percent(s.came, s.carried)} of battles with him  lives ${(s.steps / Math.max(1, s.ins) / 20).toFixed(0).padStart(3)} s  beaten ${percent(s.beaten, s.ins)}  ults ${(s.ults / Math.max(1, s.ins)).toFixed(1)}  spent on him ${(s.spent / Math.max(1, s.beaten) / 1000 / c.cost).toFixed(1)}x his cost`);
  }
} else {
  for (const c of CHAMPIONS.filter((_, i) => i % of4 === quarter)) {
    let won = 0;
    for (let i = 0; i < N; i++) {
      const deck = championDeck(i >> 1).filter((id) => id !== c.id);
      const near = [...deck].sort((p, q) => Math.abs(championDef(p).cost - c.cost) - Math.abs(championDef(q).cost - c.cost));
      const mine = [...near.slice(3), c.id, c.id, c.id];
      const side = (i % 2) as Side;
      if (battle(side ? [deck, mine] : [mine, deck], (i >> 1) + 7000, false).winner === side) won++;
    }
    console.log(`${c.cost} ${c.name.padEnd(14)} wins ${percent(won, N)}`);
  }
}
