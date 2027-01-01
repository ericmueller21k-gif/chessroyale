/**
 * The people of spikes.ts: real people's own games with every readable move, and, where the two engines were asked, what an engine would have
 * played there. Everybody here was used for a 1 v 1 number before (notes/briefs/spikes.md), so nothing read from them is an unseen test.
 *   FILES=<folder>: j5/ (games, won, won-3-6, own-7-on), asked/ (two-games-mixed-ask.ts's), j4/ (older, won-even), and sealed people,
 *   prices and choices as way-out-unseen.ts takes them: p300/ and p246/ (people.sealed, prices/, choices/), opened with KEY=<key.pem>.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { FAIRPLAY } from "@chessroyale/core";
import type { DuelMove } from "@chessroyale/anticheat";
import { good } from "./release-options.ts";
import { unseal } from "./seal.ts";
import type { AskedGame } from "./two-games-mixed-ask.ts";

export const ENGINES = ["Stockfish 19, full network", "Stockfish 16, phone"] as const;
export type Engine = (typeof ENGINES)[number];
type Score = [string, number, ...unknown[]];
/** One own move that version 1 can read: `at` counts the player's own moves from the game's first (0), read or not. */
export interface Spot {
  at: number;
  ply: number;
  /** Any move read in its place (`more`: scores our judge gave later). Null: our judge has no score for it. */
  play: (move: string, more?: readonly Score[]) => DuelMove | null;
  own: DuelMove;
  /** Maia's chance of a move for a person about 400 stronger, where she was asked (the 300 and the 246, their counted moves). */
  up: ((move: string) => number) | null;
  /** Our judge's own first choice here: what somebody who learned the opening at home would play. */
  learned: DuelMove;
  /** A move a person of their level might have played here instead: drawn by Maia's chances (`u`, 0 to 1), among the moves our judge scored. */
  person: (u: number) => DuelMove;
  /** Each engine's first choice, read in its place. Null: the engines weren't asked about this game. */
  best: Record<Engine, DuelMove> | null;
}
/** `from`, `to`: the first and last own move past the book, readable or not: where a run may stand. */
export interface PersonGame { n: number; from: number; to: number; spots: Spot[] }
export interface Person { id: string; set: string; kinds: string[]; level: number; games: PersonGame[] }

/** two-games-raw.ts `kept`, which can't be imported without its own files: a move as the game keeps it. */
export function kept(ply: number, move: string, scores: readonly Score[], maia: readonly [string, number][], legal: number): DuelMove {
  const top = scores.slice(0, 8);
  const own = scores.find((s) => s[0] === move);
  const list = own && !top.includes(own) ? [...top, own] : top;
  const e = list.map((s) => s[1]).sort((a, b) => b - a);
  const mine = own?.[1] ?? 0;
  return { ply, move, best: top[0]![0], loss: 100 * (e[0]! - mine), rank: 1 + e.filter((x) => x > mine + 1e-9).length, bestExp: e[0]!, gap: e.length > 1 ? 100 * (e[0]! - e[1]!) : null, near: 1, legal, place: own ? list.indexOf(own) : 8, ties: own ? e.filter((x) => Math.abs(x - mine) < 1e-9).length : 1, thinkMs: 0, humanPlayed: maia.find((x) => x[0] === move)?.[1] ?? 0 };
}

type Ply = { ply: number; why?: string; lost?: boolean; played?: string; legal?: number; m?: { move: string; legal: number } & Partial<DuelMove>; scores?: Score[]; more?: Score[]; human?: [number, number, number?]; maia?: [string, number][]; up?: [string, number][] };
const rows = <T>(f: string): T[] => (existsSync(f) ? readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as T) : []);
let gaps = 0;
/** A position as a spot: the move played, and the engines' first choices where they were asked. Null: nothing version 1 reads. */
function spot(x: Ply, asked: AskedGame | undefined): Spot | null {
  const [move, legal] = [x.played ?? x.m?.move, x.m?.legal ?? x.legal ?? 2];
  if (!move || !x.scores?.length || !x.maia?.length || legal <= 1) return null;
  // (Lost positions are never read: duelMoveOdds.)
  if (x.why === "lost" || x.lost || Math.max(...x.scores.map((s) => s[1])) <= FAIRPLAY.signals.decided) return null;
  // (The counted moves come unordered by chance; the passed-over ones in the judge's own order, as two-games-mixed.ts has them.)
  const list: Score[] = x.m && !x.why ? [...x.scores].sort((a, b) => b[1] - a[1]) : [...x.scores];
  const choices = asked?.at[x.ply];
  for (const y of [...(x.more ?? []), ...(asked?.more[x.ply] ?? [])]) if (!list.some((z) => z[0] === y[0])) list.push(y);
  const play = (mv: string): DuelMove => {
    const m = kept(x.ply, mv, list, x.maia!, legal);
    return (x.m && x.human ? { ...x.m, ...m, near: x.m.near, human: [x.human[0], x.human[1]] } : { ...m, human: undefined }) as DuelMove;
  };
  let best: Spot["best"] = null;
  if (choices) {
    const of = ENGINES.map((e) => good(choices[e] ?? [])[0]);
    if (of.every((mv) => mv && list.some((z) => z[0] === mv))) best = { [ENGINES[0]]: play(of[0]!), [ENGINES[1]]: play(of[1]!) } as Record<Engine, DuelMove>;
    else gaps++;
  }
  const likely = x.maia.filter(([mv]) => list.some((z) => z[0] === mv));
  const all = likely.reduce((t, y) => t + y[1], 0);
  const person = (u: number) => { let t = u * all; return play((likely.find((y) => (t -= y[1]) <= 0) ?? [move])[0]); };
  const any: Spot["play"] = (mv, more = []) => (list.some((z) => z[0] === mv) ? play(mv) : more.some((z) => z[0] === mv) ? { ...play(mv), ...placed(mv, more) } : null);
  const placed = (mv: string, more: readonly Score[]) => { const { rank, loss, place, ties, bestExp, gap } = kept(x.ply, mv, [...list, ...more.filter((y) => !list.some((z) => z[0] === y[0]))], x.maia!, legal); return { rank, loss, place, ties, bestExp, gap }; };
  return { at: x.ply >> 1, ply: x.ply, play: any, up: x.up ? (mv) => x.up!.find((y) => y[0] === mv)?.[1] ?? 0 : null, person, own: play(move), learned: play(list[0]![0]), best };
}
function gameOf(n: number, plies: readonly Ply[], asked: AskedGame | undefined): PersonGame {
  const v = [...plies].sort((a, b) => a.ply - b.ply);
  return { n, from: (v[0]?.ply ?? 0) >> 1, to: (v.at(-1)?.ply ?? 0) >> 1, spots: v.flatMap((x) => spot(x, asked) ?? []) };
}
/** One list of a game's positions: the passed-over ones' later read stands in for the first. */
const merged = (plies: readonly Ply[], more: readonly Ply[]) => [...plies.filter((y) => !more.some((x) => x.ply === y.ply)), ...more];

export function people(dir = process.env.FILES!, key = process.env.KEY!): Person[] {
  const out: Person[] = [];
  const add = (id: string, set: string, kinds: string[], level: number, g: PersonGame) => {
    const p = out.find((x) => x.id === id) ?? out[out.push({ id, set, kinds, level, games: [] }) - 1]!;
    p.games.push(g);
  };
  if (existsSync(`${dir}/j5/games.jsonl`)) {
    type G = { p: number; n: number; level: number; plies: Ply[] };
    const won = new Map(["won", "won-3-6", "own-7-on"].flatMap((f) => rows<G>(`${dir}/j5/${f}.jsonl`)).map((g) => [`${g.p}|${g.n}`, g.plies]));
    const asked = new Map(readdirSync(`${dir}/asked`).filter((f) => f.endsWith(".jsonl")).flatMap((f) => rows<AskedGame>(`${dir}/asked/${f}`)).map((g) => [`${g.p}|${g.n}`, g]));
    for (const g of rows<G>(`${dir}/j5/games.jsonl`)) { const more = won.get(`${g.p}|${g.n}`); if (more) add(`j5:${g.p}`, "114", ["random"], g.level, gameOf(g.n, merged(g.plies, more), asked.get(`${g.p}|${g.n}`))); }
  }
  if (existsSync(`${dir}/j4/older.jsonl`)) {
    type E = { p: number; n: number; kind: string; above: boolean; lv: number[]; plies: (Omit<Ply, "maia"> & { maia?: [string, number][][] })[] };
    const won = new Map(rows<E>(`${dir}/j4/won-even.jsonl`).map((g) => [`${g.p}|${g.n}`, g.plies]));
    for (const g of rows<E>(`${dir}/j4/older.jsonl`)) {
      const more = won.get(`${g.p}|${g.n}`);
      if (g.above || !more) continue;
      const at = g.lv.length - 1;
      add(`j4:${g.p}`, "J4", [g.kind], g.lv[at]!, gameOf(g.n, merged(g.plies as unknown as Ply[], more as unknown as Ply[]).map((x) => ({ ...x, maia: ((x.maia as unknown as [string, number][][] | undefined)?.[at] ?? (x.maia as unknown as [string, number][][] | undefined)?.[0]) })), undefined));
    }
  }
  for (const set of ["300", "246"]) {
    const at = `${dir}/p${set}`;
    if (!existsSync(`${at}/people.sealed`)) continue;
    type L = { p: number; n: number; level: number; above: boolean; lv: number[]; tags?: string[]; error?: string; plies: (Omit<Ply, "maia"> & { maia?: [string, number][][] })[] };
    const open = <T>(f: string) => unseal(f, key).flatMap((l) => l.split("\n")).filter(Boolean).map((l) => JSON.parse(l) as T);
    const all = <T extends { p: number; n: number }>(d: string) => new Map((existsSync(d) ? readdirSync(d) : []).filter((f) => f.endsWith(".sealed")).flatMap((f) => open<T>(`${d}/${f}`)).map((x) => [`${x.p}|${x.n}`, x]));
    const [prices, asked] = [all<{ p: number; n: number; plies?: Ply[] }>(`${at}/prices`), all<AskedGame & { error?: string }>(`${at}/choices`)];
    for (const g of open<L>(`${at}/people.sealed`)) {
      if (g.error || g.above) continue;
      const more = new Map((prices.get(`${g.p}|${g.n}`)?.plies ?? []).map((y) => [y.ply, y]));
      const plies = g.plies.map((x): Ply => {
        const y = more.get(x.ply);
        // (Priced apart means passed over at first: the judge's own order stands, so it's named as such.)
        return { ply: x.ply, lost: y?.lost, m: (y?.m ?? x.m) as Ply["m"], scores: y?.scores ?? x.scores, maia: y?.maia ?? x.maia?.[g.lv.indexOf(g.level)], up: x.maia?.[g.lv.indexOf(g.level) + 1], ...(x.m && x.human ? { human: x.human } : { why: "won" }) };
      });
      const a = asked.get(`${g.p}|${g.n}`);
      add(`${set}:${g.p}`, set, g.tags?.length ? g.tags : ["no tag"], g.level, gameOf(g.n, plies, a && !a.error && a.at ? a : undefined));
    }
  }
  for (const p of out) p.games.sort((a, b) => a.n - b.n);
  return out;
}
export const gapsSeen = () => gaps;

/** Which of a game's own moves (by `at`) are the engine's. */
export type Plan = (g: PersonGame, rnd: () => number) => (at: number, i: number) => boolean;
export const none = () => false;
export const spike = (share: number, least = 2, most = 8, from: (g: PersonGame) => number = (g) => g.from, to: (g: PersonGame) => number = (g) => g.to): Plan => (g, rnd) => {
  if (rnd() >= share) return none;
  const length = least + Math.floor(rnd() * (most - least + 1));
  const last = Math.max(from(g), to(g) - length + 1);
  const at = from(g) + Math.floor(rnd() * (last - from(g) + 1));
  return (x) => x >= at && x < at + length;
};
