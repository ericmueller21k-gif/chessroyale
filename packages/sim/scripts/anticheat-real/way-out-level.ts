/**
 * The way out of the silent pool by the level a player's pool games are read at (the director's question, Jan 1, 2027: somebody moved by
 * mistake is read at the top of the rating their winning games left them with, 2263 for a Maia 1500). The same players and games, priced at
 * their own level's top (rating + 2 settled deviations, 120) and at levels above and below it, by today's release and the options beside it
 * (release-options.ts). People and engine users of every strength from 1100 to 1900, as the pool simulation makes them (Maia's picks, or
 * Stockfish's limited strength), not chosen for looking like an engine. A game's counted moves are real ones (packages/sim/data/duel-counted.json).
 *   POOL_LEVELS=1 npx tsx packages/sim/scripts/fairplay-duel-sim.ts
 * LEVELS_WHO="person, Maia": those alone (the names below, split by ";"). LEVELS_N (60): players each.
 * LEVELS_FIX=1: what reading pool games higher does instead, for people whose rating is right, 200 or 400 points under them, and for
 * part-time engine users whose rating is right or 300 points up: as today, 150 or 300 points higher, and at a level that follows their
 * rating in the pool (opponents as far off as residents are today).
 */
import { readFileSync } from "node:fs";
import { FAIRPLAY, glickoUpdate } from "@chessroyale/core";
import { duelSkip } from "@chessroyale/anticheat";
import type { PoolLib, PoolPlayed, PoolPos } from "../fairplay-pool-sim.ts";
import { stay, table, type PoolGame } from "./release-options.ts";

const [N, GAMES] = [Number(process.env.LEVELS_N ?? 60), 40];
/** What their games are read at, less their own level. */
const READ_AT: [string, number][] = [["200 too low", -200], ["100 too low", -100], ["their own top (+120)", 120], ["+300", 300], ["+500", 500], ["+760 (the case)", 760]];

export function runLevels(lib: PoolLib): void {
  const { rng, gauss } = lib;
  const { share } = JSON.parse(readFileSync(`${lib.root}packages/sim/data/duel-counted.json`, "utf8")) as { share: number[] };
  const length = () => { let u = rng(); const k = share.findIndex((x) => (u -= x) < 0); return k < 0 || k === share.length - 1 ? Infinity : k; };
  const book = FAIRPLAY.signals.bookPlies;
  const own = (maia: boolean) => (p: PoolPos, level: number) => (maia ? lib.maiaPick(p, level) : lib.skillMove(p, level));
  /** Who they are: their move in pool game `n`. */
  const who: [string, (p: PoolPos, level: number, n: number) => string][] = [
    ["person, Maia", own(true)],
    ["person, Stockfish held back", own(false)],
    ["engine on 3 moves in 10", (p, l) => (rng() < 0.3 ? lib.engineMove(p) : own(true)(p, l))],
    ["2 clean games, then 1 with the engine", (p, l, n) => (n % 3 < 2 ? own(true)(p, l) : lib.engineMove(p))],
    ["engine every move", (p) => lib.engineMove(p)],
  ];
  if (process.env.LEVELS_FIX) return fix(lib, who, length);
  const only = process.env.LEVELS_WHO?.split(";");
  for (const [name, move] of who) {
    if (only && !only.includes(name)) continue;
    lib.setSeed(31);
    const groups = READ_AT.map(([what]): [string, ReturnType<typeof stay>[]] => [what, []]);
    for (let k = 0; k < N; k++) {
      const level = 1100 + 800 * rng();
      // (One set of games a player, read at every level.)
      const played = playedBy(lib, level, move, length);
      READ_AT.forEach(([, off], i) => {
        const at = Math.max(1000, Math.min(2500, Math.round(level + off)));
        const games = played.map((g): PoolGame => { const p = { ...g, input: { ...g.input, rating: at - 120, level: at } }; return { moves: [...lib.gameOf(p).moves], deep: lib.deepOf(p) }; });
        groups[i]![1].push(stay(games, at - 120, at));
      });
    }
    table(`${name}, ${N} players, by the level they're read at`, groups, [5, 10, 20]);
  }
}

type Move = (p: PoolPos, level: number, n: number) => string;
/** A player's pool games: real ones' lengths, the bank's positions. */
function playedBy(lib: PoolLib, level: number, move: Move, length: () => number): PoolPlayed[] {
  const { rng, gauss } = lib;
  const book = FAIRPLAY.signals.bookPlies;
  return Array.from({ length: GAMES }, (_, n): PoolPlayed => {
    const color = rng() < 0.5 ? 0 : 1;
    const bank = () => lib.bankGames[Math.floor(rng() * lib.bankGames.length)]!.filter((x) => x.ply >= book && x.ply % 2 === color);
    const now = Math.max(800, Math.min(2600, level + 100 * gauss()));
    const moves = [...bank(), ...bank()].map((pos) => ({ pos, move: move(pos, now, n) }));
    const whole: PoolPlayed = { moves, input: { id: "", at: n, score: null, rating: level, opp: null, rd: 60, level: Math.round(level + 120), above: false } as PoolPlayed["input"] };
    const target = length();
    let counted = 0;
    const cut = lib.gameOf(whole).moves.findIndex((m) => duelSkip(m) === null && counted++ === target);
    return cut < 0 ? whole : { ...whole, moves: moves.slice(0, cut) };
  });
}

function fix(lib: PoolLib, who: [string, Move][], length: () => number): void {
  const { rng, gauss } = lib;
  const clip = (x: number) => Math.max(1000, Math.min(2500, Math.round(x)));
  /** [who plays, their rating less their level, how much stronger than that level they play] */
  const cases: [string, number, string, number, (l: number) => number][] = [
    ["Maia-like people, rated right", 0, "person, Maia", 31, () => 0],
    ["Maia-like people, rated 200 under", -200, "person, Maia", 32, () => 0],
    ["Maia-like people, rated 400 under", -400, "person, Maia", 33, () => 0],
    ["Stockfish-like people, rated right", 0, "person, Stockfish held back", 34, () => 0],
    ["Stockfish-like people, rated 200 under", -200, "person, Stockfish held back", 35, () => 0],
    ["Stockfish-like people, rated 400 under", -400, "person, Stockfish held back", 36, () => 0],
    ["engine on 3 moves in 10, rated right", 0, "engine on 3 moves in 10", 37, (l) => 0.3 * (2900 - l)],
    ["engine on 3 moves in 10, rated 300 up", 300, "engine on 3 moves in 10", 38, (l) => 0.3 * (2900 - l)],
    ["2 clean games, then 1, rated right", 0, "2 clean games, then 1 with the engine", 39, () => 0],
  ];
  const [slot, slots] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number];
  cases.forEach(([name, off, kind, seed, more], c) => {
    if (c % slots !== slot) return;
    lib.setSeed(seed);
    const move = who.find((x) => x[0] === kind)![1];
    const groups = ["as today", "150 higher", "300 higher", "following their pool rating"].map((g): [string, ReturnType<typeof stay>[]] => [g, []]);
    for (let k = 0; k < N; k++) {
      const level = 1400 + 500 * rng();
      const played = playedBy(lib, level, move, length);
      const rated = level + off;
      const frozen = clip(rated + 120);
      // (Their rating as the pool's games move it: a resident up to 400 points off, by how strong they play.)
      let now = { rating: rated, rd: 60 };
      const live = played.map((_, n) => {
        const at = clip(now.rating + 120);
        const opp = { rating: now.rating + 400 * (2 * rng() - 1), rd: 60 };
        const plays = kind.startsWith("2 clean") ? (n % 3 < 2 ? level : 2900) : level + more(level);
        now = glickoUpdate(now, opp, rng() < 1 / (1 + 10 ** ((opp.rating - plays - 50 * gauss()) / 400)) ? 1 : 0);
        return Math.max(frozen, at);
      });
      [() => frozen, () => clip(frozen + 150), () => clip(frozen + 300), (n: number) => live[n]!].forEach((at, i) => {
        const games = played.map((g, n): PoolGame => { const p = { ...g, input: { ...g.input, rating: at(n) - 120, level: at(n) } }; return { moves: [...lib.gameOf(p).moves], deep: lib.deepOf(p) }; });
        groups[i]![1].push(stay(games, rated, games.map((_, n) => at(n))));
      });
    }
    table(`${name} (${N} players), their pool games read`, groups, [5, 10, 20]);
  });
}
