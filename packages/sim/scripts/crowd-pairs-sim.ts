/**
 * Two players' picks on the same positions at the same moment, a prototype (nothing here ships): how much more two teammates of one crowd
 * match agree than their strengths and the room's own answers explain. For each position both picked in, the chance that the second would
 * play the first one's move by themselves: how often a player that strong finds a move of its kind here (crowd-room-sim.ts's room model)
 * times that move's share of the room's moves of the kind. Against it: a share of the second's moves are the first's.
 *
 *   npx tsx packages/sim/scripts/crowd-pairs-sim.ts <rooms> [seed]
 */
import { readFileSync } from "node:fs";
import { CROWD_KNOCKOUTS, CROWD_STAGE_ROUNDS } from "@chessroyale/core";
import { D, MODEL_FILE, classOf, gauss, loadGames, loss, maiaPick, reseed, rng, roomChances, roomDifficulty, sfPick, shapeMean, type Models, type Pos } from "./crowd-room-sim.ts";

const rooms = Number(process.argv[2] ?? 100);
const seed = Number(process.argv[3] ?? 1);
const model = (JSON.parse(readFileSync(MODEL_FILE, "utf8")) as Record<string, Models>).mixed!.judge;
reseed(5);
const games = loadGames(process.argv[4] ?? "a");
reseed(900 + seed);
const KNOCK = CROWD_KNOCKOUTS.team.map((k) => k / 2);
const CUT_AFTER = KNOCK.map((_, i) => CROWD_STAGE_ROUNDS.slice(0, i + 1).reduce((a, b) => a + b, 0) / 2);

/** Seats 0-1: B plays A's move every time; 2-3: half the time; 4-5: both on one engine (another than the judge's); 6-7: both on its 2nd choice; the rest honest. */
const LINKS = ["one plays the other's move, every move", "one plays the other's move, half the moves", "both on one engine, every move", "both on one engine's 2nd choice"];
const SHARES = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 0.97];
const counted = (p: Pos) => p.ply >= 8 && p.legal > 1 && p.bestExp > 0.03 && p.bestExp < 0.97 && !(p.gap !== null && p.gap >= 20);

function side(game: Pos[], color: 0 | 1): { honest: number[]; linked: number[]; strongPair: number } {
  const seats = Array.from({ length: 50 }, (_, i) => {
    const elo = Math.max(1000, Math.min(2700, (i < 8 ? 1500 : 1500) + 350 * gauss()));
    return { elo, rating: elo + 100 * gauss(), sf: rng() < 0.5, score: 0, alive: true };
  });
  const like = seats.map(() => seats.map(() => new Float64Array(SHARES.length)));
  let cut = 0;
  const plies = game.filter((p) => p.ply % 2 === color);
  for (let k = 0; k < plies.length && cut < KNOCK.length; k++) {
    const pos = plies[k]!;
    const move = seats.map((s) => (s.sf ? sfPick(pos, s.elo) : maiaPick(pos, s.elo)));
    move[1] = move[0]!;
    if (rng() < 0.5) move[3] = move[2]!;
    const engine = rng() < 0.85 ? pos.cheat[0]! : (pos.cheat[1] ?? pos.cheat[0]!);
    move[4] = move[5] = engine;
    move[6] = move[7] = pos.cheat[1] ?? pos.cheat[0]!;
    const alive = seats.flatMap((s, i) => (s.alive ? [i] : []));
    const ls = move.map((m) => loss(pos, m));
    const avg = alive.reduce((t, i) => t + ls[i]!, 0) / alive.length;
    for (const i of alive) seats[i]!.score += avg - ls[i]!;
    if (counted(pos)) {
      const rs = alive.map((i) => D(seats[i]!.rating));
      const cs = alive.map((i) => classOf(pos, "judge", move[i]!));
      const a = model.prior.map((w, t) => roomDifficulty(shapeMean(w, pos), model.sd[t]!, model.slope[t]!, rs, cs.map((c) => (c <= t ? 1 : 0)), -1));
      const tally = new Map<string, number>();
      const kind = [0, 0, 0, 0];
      alive.forEach((i, n) => {
        tally.set(move[i]!, (tally.get(move[i]!) ?? 0) + 1);
        kind[cs[n]!]!++;
      });
      const chance = alive.map((i) => roomChances(a, D(seats[i]!.rating), model));
      alive.forEach((i, n) =>
        alive.forEach((j, o) => {
          if (n === o) return;
          const l = like[i]![j]!;
          if (move[i] !== move[j]) {
            for (let q = 0; q < SHARES.length; q++) l[q]! += Math.log(1 - SHARES[q]!);
            return;
          }
          // (The others' share of this move among the room's moves of its kind, the pair left out, as if one more of each had been played.)
          const c = cs[n]!;
          const within = c === 0 ? 1 : (tally.get(move[i]!)! - 2 + 0.5) / (kind[c]! - 2 + 1.5);
          const p = Math.min(0.97, Math.max(0.01, chance[o]![c]! * within));
          for (let q = 0; q < SHARES.length; q++) l[q]! += Math.log(1 - SHARES[q]! + SHARES[q]! / p);
        }),
      );
    }
    if (k + 1 === CUT_AFTER[cut]) {
      const order = [...alive].sort((x, y) => seats[x]!.score - seats[y]!.score);
      for (const i of order.slice(0, KNOCK[cut]!)) seats[i]!.alive = false;
      cut++;
    }
  }
  const ev = (i: number, j: number) => Math.max(0, Math.min(Math.max(...like[i]![j]!), Math.max(...like[j]![i]!)));
  const honest: number[] = [];
  for (let i = 8; i < 50; i++) for (let j = i + 1; j < 50; j++) honest.push(ev(i, j));
  return { honest, linked: [0, 2, 4, 6].map((i) => ev(i, i + 1)), strongPair: Math.max(...[...Array(42)].map((_, i) => ev(4, i + 8))) };
}

const honest: number[] = [];
const linked: number[][] = LINKS.map(() => []);
const cross: number[] = [];
for (let r = 0; r < rooms; r++) {
  const s = side(games[r % games.length]!, (Math.floor(r / games.length) % 2) as 0 | 1);
  honest.push(...s.honest);
  s.linked.forEach((x, i) => linked[i]!.push(x));
  cross.push(s.strongPair);
}
honest.sort((a, b) => b - a);
const q = (xs: number[], p: number) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(p * xs.length))]!;
console.log(`${rooms} team sides, ${honest.length} honest pairs: highest ${honest.slice(0, 5).map((x) => x.toFixed(1)).join(", ")}; 1 in 1,000 ${honest[Math.floor(honest.length / 1000)]!.toFixed(1)}; 1 in 10,000 ${honest[Math.floor(honest.length / 10000)]!.toFixed(1)}`);
LINKS.forEach((n, i) => console.log(`${n}: median ${q(linked[i]!, 0.5).toFixed(1)}, 90th ${q(linked[i]!, 0.9).toFixed(1)}; over the highest honest pair ${((100 * linked[i]!.filter((x) => x > honest[0]!).length) / rooms).toFixed(0)}%; over 1 in 10,000 ${((100 * linked[i]!.filter((x) => x > honest[Math.floor(honest.length / 10000)]!).length) / rooms).toFixed(0)}%`));
console.log(`an engine user with their closest honest teammate: median ${q(cross, 0.5).toFixed(1)}, highest ${q(cross, 1).toFixed(1)}`);
