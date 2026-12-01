/**
 * Opening theory in real games (docs/decisions/2026-12-01-duel-detection-theory.md; chess src/theory.ts), for the 1 v 1 sim and its report:
 *   - how far real rated games stay in theory, by rating: the first ply that can count (past the book and theory), from Lichess's open
 *     database (CC0: database.lichess.org), blitz and rapid games whose two players are near a rating;
 *   - a player with prepared openings: their own moves follow the masters' lines in the set, weighted by how often masters play them,
 *     for as long as the set goes on; their opponent's are a real player's at that rating (the same games), until a move leaves the set;
 *   - repeats: how much further a player's own earlier games (their positions) would carry each game past public theory.
 * Writes packages/sim/data/theory-real.json (counts only: no names, no games).
 *
 * Its input is a slice of one month's database as tab-separated lines (hashed white, hashed black, white's rating, black's, speed, time,
 * the first 40 plies in UCI), made from the first 200 MB of lichess_db_standard_rated_2024-01.pgn.zst (about 337,000 rated blitz and
 * rapid games of Jan 1, 2024, averaging 1200 or more). The theory set at the bar given (build-theory.ts's cache):
 *
 *   npx tsx packages/sim/scripts/theory-real.ts <games.tsv> [bar]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { Chess } from "chess.js";
import { fileURLToPath } from "node:url";
import { FAIRPLAY, mulberry32 } from "@chessroyale/core";
import { START_FEN, applyMove } from "@chessroyale/chess";
import { theoryHash, theoryKey } from "../../chess/src/theory.ts";
import { ourMove, readCache, theoryKeys } from "../../chess/scripts/build-theory.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
export const THEORY_REAL_FILE = root + "packages/sim/data/theory-real.json";
const BOOK = FAIRPLAY.signals.bookPlies;
/** The ratings the sim reads (its players' levels), each with the games whose two players average within `HALF` of it. */
const BANDS = [1500, 1800, 2100, 2400, 2600];
const HALF = 100;
const MAXP = 40;
const WALKS = 20_000;
/** Positions real rated players reach often: from games whose two players average this or more. */
const LICHESS_MIN = 1400;

export interface TheoryReal {
  bar: number;
  /** The set's positions: masters', named and in all (some are both). */
  set: { masters: number; named: number; size: number };
  /** By band: games, and how many games' first counting ply is each index (0..40; 40: 40 or later). */
  real: Record<string, { games: number; from: number[] }>;
  /** By band: the prepared player's walks, the same histogram. */
  prep: Record<string, { walks: number; from: number[] }>;
  /**
   * By band and the player's earlier games (1-4, 5-9, 10+): their own plies past public theory that their own earlier games would carry
   * (counts by number of plies, 0..10), and the games.
   */
  repeats: Record<string, Record<string, number[]>>;
  /**
   * By band and earlier games: the prep window (their own plies from the first that counts to the 8th move after the book): [games, their
   * moves there, of them played in a position they'd had in an earlier game, and with the same move].
   */
  window: Record<string, Record<string, [number, number, number, number]>>;
}

/** Each game's positions after each of its first 40 plies, as theoryHash (0: none), in input order: chess.js is the slow part, so cached. */
function hashGames(rows: readonly { moves: string[] }[], part: number, parts: number): Uint32Array {
  const hk = (fen: string) => theoryHash(theoryKey(fen));
  const out = new Uint32Array(rows.length * MAXP);
  for (let i = part; i < rows.length; i += parts) {
    // (One board per game: chess.js reading a FEN at every ply is ten times slower. The same FEN as rules.ts's applyMove writes.)
    const c = new Chess();
    rows[i]!.moves.slice(0, MAXP).forEach((m, k) => {
      c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
      out[i * MAXP + k] = hk(c.fen());
    });
  }
  return out;
}

const readRows = (file: string) =>
  readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => {
    const [w, b, we, be, speed, time, moves] = l.split("\t");
    return { w: w!, b: b!, we: Number(we), be: Number(be), speed: speed!, time: time!, moves: moves ? moves.split(" ") : [] };
  });

if (process.argv[1]?.endsWith("theory-real.ts") && process.argv[2] === "hash") {
  // (npx tsx theory-real.ts hash <games.tsv> <part> <parts>: one process's share of the hashes, written beside the input.)
  const [, file, part, parts] = process.argv.slice(2);
  const h = hashGames(readRows(file!), Number(part), Number(parts));
  writeFileSync(`${file}.h${part}.bin`, h);
  console.log(`part ${part} hashed`);
} else if (process.argv[1]?.endsWith("theory-real.ts")) {
  const [file, barArg, lichessArg, partsArg] = process.argv.slice(2);
  const bar = Number(barArg ?? 300);
  const cache = readCache();
  const { masters, named, unasked } = theoryKeys(bar, cache);
  const set = new Set([...masters, ...named].map(theoryHash));
  const size = set.size;
  const hk = (fen: string) => theoryHash(theoryKey(fen));
  console.log(`set at ${bar}: ${masters.size} masters (${unasked} unasked), ${named.size} named`);
  const rows0 = readRows(file!);
  // (The hashes, from `hash` runs' parts: each holds every `parts`-th game.)
  const parts = Number(partsArg ?? 3);
  const hashes = new Uint32Array(rows0.length * MAXP);
  for (let p = 0; p < parts; p++) {
    const h = new Uint32Array(readFileSync(`${file}.h${p}.bin`).buffer.slice(0));
    for (let i = p; i < rows0.length; i += parts) hashes.set(h.subarray(i * MAXP, (i + 1) * MAXP), i * MAXP);
  }
  const rows = rows0.map((r, i) => ({ ...r, i })).sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : a.i - b.i));
  // (Positions real rated players reach often, from the first 60% of the games by time: those reached in `lichessBar`+ of them join the
  // set, and only the other 40% are measured, so the set is tried on games it wasn't built from.)
  const lichessBar = Number(lichessArg ?? 0);
  const built = Math.floor(rows.length * 0.6);
  if (lichessBar > 0) {
    const count = new Map<number, number>();
    for (const r of rows.slice(0, built)) {
      if ((r.we + r.be) / 2 < LICHESS_MIN) continue;
      for (const h of new Set(hashes.subarray(r.i * MAXP, r.i * MAXP + Math.min(r.moves.length, MAXP)))) count.set(h, (count.get(h) ?? 0) + 1);
    }
    let added = 0;
    for (const [h, c] of count) if (c >= lichessBar && h && !set.has(h)) (set.add(h), added++);
    console.log(`lichess: ${added} positions reached in ${lichessBar}+ of ${built} games added (set ${set.size})`);
  }
  const measured = (k: number) => lichessBar <= 0 || k >= built;
  // Each game's positions (after each ply, keys) and its theory end (first ply leaving the set).
  const keysOf = (i: number, len: number) => Array.from(hashes.subarray(i * MAXP, i * MAXP + Math.min(len, MAXP)));
  const bandOf = (r: { we: number; be: number }) => BANDS.find((c) => Math.abs((r.we + r.be) / 2 - c) <= HALF && Math.abs(r.we - c) <= 2 * HALF && Math.abs(r.be - c) <= 2 * HALF) ?? null;
  const hist = () => new Array<number>(MAXP + 1).fill(0);
  const real: TheoryReal["real"] = Object.fromEntries(BANDS.map((c) => [c, { games: 0, from: hist() }]));
  const repeats: TheoryReal["repeats"] = Object.fromEntries(BANDS.map((c) => [c, { "1-4": new Array(11).fill(0), "5-9": new Array(11).fill(0), "10+": new Array(11).fill(0) }]));
  // (Real players' moves in theory positions, by band: the prepared player's opponents.)
  const tree = new Map<number, Map<number, Map<string, number>>>(BANDS.map((c) => [c, new Map()]));
  const seen = new Map<string, { games: number; keys: Set<number>; pairs: Set<number> }>();
  // (The prep window, the sim's prepared player's: their own plies from the first that counts to the 8th move after the book. How many,
  // and of them how many were played in a position they'd had before, and with the same move, without needing the path to repeat.)
  const PREP_END = BOOK + 16;
  const win: Record<string, Record<string, [number, number, number, number]>> = Object.fromEntries(BANDS.map((c) => [c, { "1-4": [0, 0, 0, 0], "5-9": [0, 0, 0, 0], "10+": [0, 0, 0, 0] }]));
  const pair = (a: number, b: number) => (Math.imul(a, 0x9e3779b1) ^ b) >>> 0;
  let n = 0;
  for (const r of rows) {
    if (++n % 50_000 === 0) console.log(`${n} games`);
    const keys = keysOf(r.i, r.moves.length);
    let t = 0;
    while (t < keys.length && set.has(keys[t]!)) t++;
    const band = measured(n - 1) ? bandOf(r) : null;
    if (band !== null && r.moves.length >= 20) {
      real[band]!.games++;
      real[band]!.from[Math.min(MAXP, Math.max(BOOK, t))]!++;
      const tb = tree.get(band)!;
      for (let k = 0; k < Math.min(t + 1, r.moves.length); k++) {
        const before = k === 0 ? hk(START_FEN) : keys[k - 1]!;
        const at = tb.get(before) ?? new Map<string, number>();
        at.set(r.moves[k]!, (at.get(r.moves[k]!) ?? 0) + 1);
        tb.set(before, at);
      }
    }
    for (const [who, color] of [[r.w, 0], [r.b, 1]] as const) {
      const mine = seen.get(who) ?? { games: 0, keys: new Set<number>(), pairs: new Set<number>() };
      if (band !== null && mine.games > 0 && r.moves.length >= 20) {
        let t2 = t;
        while (t2 < keys.length && (set.has(keys[t2]!) || mine.keys.has(keys[t2]!))) t2++;
        let extra = 0;
        for (let k = Math.max(BOOK, t); k < Math.max(BOOK, t2); k++) if (k % 2 === color) extra++;
        const bucket = mine.games < 5 ? "1-4" : mine.games < 10 ? "5-9" : "10+";
        repeats[band]![bucket]![Math.min(10, extra)]!++;
        const w = win[band]![bucket]!;
        w[0]++;
        for (let k = Math.max(BOOK, t); k < Math.min(PREP_END, keys.length); k++) {
          if (k % 2 !== color) continue;
          w[1]++;
          if (mine.keys.has(keys[k - 1]!)) w[2]++;
          if (mine.pairs.has(pair(keys[k - 1]!, keys[k]!))) w[3]++;
        }
      }
      mine.games++;
      for (let k = 0; k < keys.length; k++) {
        mine.keys.add(keys[k]!);
        if (k > 0 && k % 2 === color) mine.pairs.add(pair(keys[k - 1]!, keys[k]!));
      }
      seen.set(who, mine);
    }
  }
  // The prepared player's walks.
  const rng = mulberry32(2026);
  const pick = (moves: readonly [string, number][]): string | null => {
    const total = moves.reduce((s, [, c]) => s + c, 0);
    if (!total) return null;
    let x = rng() * total;
    for (const [m, c] of moves) if ((x -= c) <= 0) return m;
    return moves.at(-1)![0];
  };
  // (Each position's masters moves in our form, with whether each stays in the set: worked out once.)
  const kids = new Map<string, { m: string; c: number; fen: string; stay: boolean }[]>();
  const kidsOf = (fen: string, key: string) => {
    let k = kids.get(key);
    if (!k) {
      // (Only the bar's own positions' answers: the crawl may have asked about others, and the walks mustn't depend on how far it went.)
      k = (masters.has(key) ? (cache.get(key)?.m ?? []) : []).flatMap(([u, c]) => {
        const m = ourMove(fen, u);
        if (!m) return [];
        const next = applyMove(fen, m);
        return [{ m, c, fen: next, stay: set.has(hk(next)) }];
      });
      kids.set(key, k);
    }
    return k;
  };
  const after = new Map<string, string>();
  const step = (fen: string, m: string) => {
    const id = fen + m;
    let f = after.get(id);
    if (!f) after.set(id, (f = applyMove(fen, m)));
    return f;
  };
  const prep: TheoryReal["prep"] = {};
  for (const band of BANDS) {
    const tb = tree.get(band)!;
    const from = hist();
    for (let w = 0; w < WALKS; w++) {
      const color = w % 2;
      let fen = START_FEN;
      let k = 0;
      for (; k < 60; k++) {
        const key = theoryKey(fen);
        const h = theoryHash(key);
        const ks = kidsOf(fen, key);
        let mv: string | null = null;
        if (k % 2 === color) {
          // (Their own move: a masters move that stays in the set, as often as masters play each; none left: their theory ends here.)
          mv = pick(ks.filter((x) => x.stay).map((x) => [x.m, x.c] as [string, number]));
        } else {
          // (The opponent's: a real player's at this rating where 20 or more were seen here, else the masters' (any move they played).)
          const real = tb.get(h);
          const seenHere = real ? [...real.values()].reduce((s, c) => s + c, 0) : 0;
          mv = pick(seenHere >= 20 ? [...real!.entries()] : ks.map((x) => [x.m, x.c] as [string, number]));
        }
        if (!mv) break;
        fen = step(fen, mv);
        if (!set.has(hk(fen))) break;
      }
      from[Math.min(MAXP, Math.max(BOOK, k))]!++;
    }
    prep[band] = { walks: WALKS, from };
  }
  const out: TheoryReal = { bar, set: { masters: masters.size, named: named.size, size }, real, prep, repeats, window: win };
  writeFileSync(THEORY_REAL_FILE, JSON.stringify(out) + "\n");
  const mean = (h: number[]) => h.reduce((s, c, i) => s + c * i, 0) / h.reduce((s, c) => s + c, 0);
  for (const b of BANDS) {
    const rp = repeats[b]!;
    const repMean = (k: string) => mean(rp[k]!).toFixed(2);
    const q = (h: number[], f: number) => {
      const tot = h.reduce((x, y) => x + y, 0);
      let acc = 0;
      for (let i = 0; i < h.length; i++) if ((acc += h[i]!) >= f * tot) return i;
      return h.length - 1;
    };
    const share = (h: number[], from: number) => (h.slice(from).reduce((x, y) => x + y, 0) / h.reduce((x, y) => x + y, 0)).toFixed(2);
    console.log(`  real: median ${q(real[b]!.from, 0.5)}, 90% ${q(real[b]!.from, 0.9)}, in theory at 12 ${share(real[b]!.from, 12)}, at 16 ${share(real[b]!.from, 16)}; prepared median ${q(prep[b]!.from, 0.5)}, 90% ${q(prep[b]!.from, 0.9)}, at 16 ${share(prep[b]!.from, 16)}`);
    for (const [k, w] of Object.entries(win[b]!)) console.log(`  prep window, ${k} earlier games: ${w[0]} games, ${(w[1] / w[0]).toFixed(2)} own moves a game, position had before ${((100 * w[2]) / w[1]).toFixed(1)}%, same move too ${((100 * w[3]) / w[1]).toFixed(1)}%`);
    console.log(`${b}: ${real[b]!.games} games, first counted ply mean ${mean(real[b]!.from).toFixed(1)}; prepared ${mean(prep[b]!.from).toFixed(1)}; repeats' extra own plies 1-4: ${repMean("1-4")}, 5-9: ${repMean("5-9")}, 10+: ${repMean("10+")}`);
  }
}
