/**
 * Builds src/theory-data.ts, the opening theory set (docs/areas/fairplay.md, "1 v 1"; chess src/theory.ts): the positions that count as
 * well known, so a move into one is never evidence. Two public sources:
 *   - the Lichess masters explorer (explorer.lichess.ovh/masters: over-the-board games of players rated 2200 and up), pinned to games
 *     up to UNTIL so the answers don't change as the database grows, crawled best-first from the starting position, one request at a
 *     time with a pause between, every answer cached in data/theory-cache/ (not committed), so a second run asks only for what it
 *     hasn't seen. `masters` walks the cache and writes the kept positions to data/theory-masters.txt.gz (committed), so `pack`
 *     rebuilds the shipped set exactly without the cache;
 *   - every position along the named lines of lichess-org/chess-openings (data/sources/*.tsv, CC0), our named openings.
 *
 *   npx tsx packages/chess/scripts/build-theory.ts crawl [queries] [bar]   # the masters crawl (resumable; about 2 requests a second)
 *   npx tsx packages/chess/scripts/build-theory.ts masters [bar]           # the cache -> data/theory-masters.txt.gz
 *   npx tsx packages/chess/scripts/build-theory.ts pack                    # that file and the named lines -> src/theory-data.ts
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { gunzipSync, gzipSync } from "node:zlib";
import { START_FEN, applyMove, legalMoves, sanLineToUci } from "../src/rules.ts";
import { theoryKey, theoryHash } from "../src/theory.ts";

const dataDir = fileURLToPath(new URL("../data/", import.meta.url));
const cacheDir = dataDir + "theory-cache/";
/** The masters games counted: those played up to this month (the explorer's `until`), so the set rebuilds the same later. */
export const UNTIL = "2026-06";
/** The masters bar: a move played in this many games or more leads into theory. */
export const BAR = 500;
const CACHE = cacheDir + `masters-${UNTIL}.jsonl`;
const MASTERS = dataDir + "theory-masters.txt.gz";
const OUT = fileURLToPath(new URL("../src/theory-data.ts", import.meta.url));

export interface Answer {
  /** The position (theoryKey), its games and its moves' games. */
  k: string;
  n: number;
  m: [string, number][];
}

export function readCache(): Map<string, Answer> {
  const out = new Map<string, Answer>();
  if (!existsSync(CACHE)) return out;
  for (const line of readFileSync(CACHE, "utf8").split("\n")) {
    if (!line.trim()) continue;
    const a = JSON.parse(line) as Answer;
    out.set(a.k, a);
  }
  return out;
}

/** The explorer writes castling as the king taking its rook (e1h1); our rules take the king's own step (e1g1). */
export function ourMove(fen: string, uci: string): string | null {
  const legal = legalMoves(fen);
  if (legal.includes(uci)) return uci;
  const castle: Record<string, string> = { e1h1: "e1g1", e1a1: "e1c1", e8h8: "e8g8", e8a8: "e8c8" };
  const c = castle[uci];
  return c && legal.includes(c) ? c : null;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function ask(fen: string): Promise<{ n: number; m: [string, number][] }> {
  const url = `https://explorer.lichess.ovh/masters?fen=${encodeURIComponent(fen)}&moves=40&topGames=0&until=${UNTIL}`;
  for (let tries = 0; ; tries++) {
    const r = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(20_000) }).catch(() => null);
    if (r?.status === 429) {
      console.log("429: waiting a minute");
      await sleep(61_000);
      continue;
    }
    if (!r || !r.ok) {
      if (tries >= 5) throw new Error(`explorer: ${r?.status ?? "no answer"} for ${fen}`);
      await sleep(5_000 * (tries + 1));
      continue;
    }
    const j = (await r.json()) as { white: number; draws: number; black: number; moves: { uci: string; white: number; draws: number; black: number }[] };
    return { n: j.white + j.draws + j.black, m: j.moves.map((x) => [x.uci, x.white + x.draws + x.black] as [string, number]) };
  }
}

/** Best-first from the starting position: the most-played position not yet asked about, until `queries` are spent or none reaches `bar`. */
async function crawl(queries: number, bar: number): Promise<void> {
  mkdirSync(cacheDir, { recursive: true });
  const cache = readCache();
  // (The frontier: a position's FEN and the most games any parent's move gave it; a position's own total once asked.)
  const frontier = new Map<string, { fen: string; n: number }>([[theoryKey(START_FEN), { fen: START_FEN, n: Infinity }]]);
  const done = new Set<string>();
  let asked = 0;
  const t0 = Date.now();
  while (frontier.size) {
    let topKey = "";
    let top = { fen: "", n: -1 };
    for (const [k, v] of frontier) if (v.n > top.n) [topKey, top] = [k, v];
    if (top.n < bar) break;
    frontier.delete(topKey);
    done.add(topKey);
    let a = cache.get(topKey);
    if (!a) {
      if (asked >= queries) break;
      const r = await ask(top.fen);
      a = { k: topKey, n: r.n, m: r.m };
      cache.set(topKey, a);
      appendFileSync(CACHE, JSON.stringify(a) + "\n");
      asked++;
      if (asked % 200 === 0) console.log(`${asked} asked, ${cache.size} cached, this one ${a.n} games, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
      await sleep(250);
    }
    for (const [uci, n] of a.m) {
      if (n < bar) continue;
      const mv = ourMove(top.fen, uci);
      if (!mv) continue;
      const fen = applyMove(top.fen, mv);
      const k = theoryKey(fen);
      if (done.has(k)) continue;
      const f = frontier.get(k);
      if (!f || f.n < n) frontier.set(k, { fen, n: Math.max(n, f?.n ?? 0) });
    }
  }
  console.log(`crawl done: ${asked} asked this run, ${cache.size} positions cached, frontier ${frontier.size}`);
}

/** Every position along the named lines (after each of their moves). */
function namedPositions(): Set<string> {
  const out = new Set<string>();
  for (const f of ["a", "b", "c", "d", "e"]) {
    const rows = readFileSync(`${dataDir}sources/${f}.tsv`, "utf8").split("\n").slice(1).filter((l) => l.trim());
    for (const row of rows) {
      const pgn = row.split("\t")[2]!;
      const sans = pgn.split(/\s+/).filter((t) => t && !/^\d+\.+$/.test(t));
      let fen = START_FEN;
      for (const uci of sanLineToUci(sans)) {
        fen = applyMove(fen, uci);
        out.add(theoryKey(fen));
      }
    }
  }
  return out;
}

/**
 * The set's positions (theoryKey): every masters position reached from the start by moves played in `bar` or more games (asked about or
 * not: its parent's answer says so), and every named position. `cache`: the explorer's answers (readCache).
 */
export function theoryKeys(bar: number, cache: Map<string, Answer> = readCache()): { masters: Set<string>; named: Set<string>; unasked: number } {
  const masters = new Set<string>();
  // (Walk the cached answers from the start, so every kept position is reached by moves of `bar`+ games from the start.)
  const queue = [START_FEN];
  masters.add(theoryKey(START_FEN));
  while (queue.length) {
    const fen = queue.shift()!;
    const a = cache.get(theoryKey(fen));
    if (!a) continue;
    for (const [uci, n] of a.m) {
      if (n < bar) continue;
      const mv = ourMove(fen, uci);
      if (!mv) continue;
      const next = applyMove(fen, mv);
      const k = theoryKey(next);
      if (masters.has(k)) continue;
      masters.add(k);
      queue.push(next);
    }
  }
  const unasked = [...masters].filter((k) => !cache.has(k)).length;
  return { masters, named: namedPositions(), unasked };
}

/** Writes the masters positions kept at `bar` (the cache walked from the start) to MASTERS, so `pack` needs no cache. */
function writeMasters(bar: number): void {
  const { masters, unasked } = theoryKeys(bar);
  if (unasked) throw new Error(`${unasked} kept positions were never asked about: finish the crawl first`);
  const lines = [`# masters until ${UNTIL}, bar ${bar}: ${masters.size} positions`, ...[...masters].sort()];
  writeFileSync(MASTERS, gzipSync(lines.join("\n") + "\n", { level: 9 }));
  console.log(`${masters.size} masters positions at ${bar}+ games up to ${UNTIL} -> ${MASTERS}`);
}

/** The committed masters positions, with their bar and month. */
function readMasters(): { keys: Set<string>; bar: number; until: string } {
  const lines = gunzipSync(readFileSync(MASTERS)).toString("utf8").split("\n");
  const m = /^# masters until (\S+), bar (\d+):/.exec(lines[0]!);
  if (!m) throw new Error(`${MASTERS}: no header`);
  return { keys: new Set(lines.slice(1).filter((l) => l.trim())), bar: Number(m[2]), until: m[1]! };
}

/**
 * The positions one move from the set's, outside it: walked from the start through the set (every member is reached so, along its masters
 * or named line), each member's every legal move. A game leaves theory only into one of these.
 */
/** `reached`: the members reached so. */
export function theoryEdge(all: ReadonlySet<string>): { reached: number; edge: string[] } {
  const seen = new Set([theoryKey(START_FEN)]);
  const edge = new Set<string>();
  const queue = [START_FEN];
  while (queue.length) {
    const fen = queue.pop()!;
    for (const mv of legalMoves(fen)) {
      const next = applyMove(fen, mv);
      const k = theoryKey(next);
      if (!all.has(k)) edge.add(k);
      else if (!seen.has(k)) {
        seen.add(k);
        queue.push(next);
      }
    }
  }
  return { reached: [...seen].filter((k) => all.has(k)).length, edge: [...edge] };
}

/** The first FNV starting value from the standard one up under which no edge position's hash is a member's. */
export function chooseBasis(all: ReadonlySet<string>, edge: readonly string[]): { basis: number; tries: number } {
  for (let basis = 0x811c9dc5, tries = 1; ; basis = (basis + 1) >>> 0, tries++) {
    const hashes = new Set([...all].map((k) => theoryHash(k, basis)));
    if (!edge.some((k) => hashes.has(theoryHash(k, basis)))) return { basis, tries };
  }
}

function pack(): void {
  const { keys: masters, bar, until } = readMasters();
  const named = namedPositions();
  const all = new Set([...masters, ...named]);
  const { reached, edge } = theoryEdge(all);
  if (reached !== all.size) throw new Error(`${all.size - reached} positions in the set aren't reached from the start through it`);
  const { basis, tries } = chooseBasis(all, edge);
  const hashes = [...new Set([...all].map((k) => theoryHash(k, basis)))].sort((a, b) => a - b);
  // (Sorted 32-bit hashes, each the gap from the one before, in base 36: small in the repo and in the server's bundle.)
  const gaps: string[] = [];
  let last = 0;
  for (const h of hashes) {
    gaps.push((h - last).toString(36));
    last = h;
  }
  const head = `/** The opening theory set (theory.ts), generated by packages/chess/scripts/build-theory.ts: don't edit. A module, so every tool reads it. */\n`;
  const data = { until, bar, masters: masters.size, named: named.size, size: hashes.length, basis, h: gaps.join(",") };
  writeFileSync(OUT, `${head}export const THEORY_DATA = ${JSON.stringify(data)};\n`);
  console.log(
    `theory: ${masters.size} masters positions (${bar}+ games up to ${until}), ${named.size} named, ${all.size} in all (${hashes.length} hashes); ` +
      `${edge.length} positions one move outside, none matching under basis ${basis.toString(16)} (try ${tries}) -> ${OUT}`,
  );
}

const [mode, a1, a2] = process.argv.slice(2);
if (!import.meta.url.endsWith(process.argv[1]?.split("/").pop() ?? "-")) {
  // (Imported, e.g. by the sim's real-games script: no command.)
} else if (mode === "crawl") await crawl(Number(a1 ?? 20000), Number(a2 ?? BAR));
else if (mode === "masters") writeMasters(Number(a1 ?? BAR));
else if (mode === "pack") pack();
else console.log("usage: build-theory.ts crawl [queries] [bar] | masters [bar] | pack");
