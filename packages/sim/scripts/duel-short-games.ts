/**
 * How many ranked 1 v 1 games are "short" for the silent pool's release (HunChess AntiCheat, the #1139 review's M2): fewer than
 * `BEFORE.release.minCounted` counted moves for one side. Real Lichess games (database.lichess.org, CC0) through the game's own
 * judge: each side's plies from the book and theory on (chess duel/judge.ts duelJudgePlies), the judge's own job at the game's budget
 * (runQuickJob, duelMoveFromReport), and the check's own skips (anticheat duelSkip: decided, only moves, recaptures). As the real-games job
 * did, a ply already decided at a 12,000-node search (0.995 or more either way, past the judge's 0.97) is passed over as decided.
 *
 * On GitHub's runners (batch.yml, a script path): each shard reads a slice of the month at its own place in the file and judges up to
 * `GAMES` games there (rated, 2+1 and up short of classical, no bots), writing reports/duel-short-games/shard-<i>.json. Then, on any box:
 *
 *   SHARD=0/1 GAMES=2 npx tsx packages/sim/scripts/duel-short-games.ts            # one shard (a quick try)
 *   SHORT_MERGE=<dir> npx tsx packages/sim/scripts/duel-short-games.ts            # every shard-*.json under <dir> -> reports/duel-short-games.md
 *
 * MONTH (default 2026-10), GAMES (default 20 a shard). GAPS=0,100,200,300,400: only games whose two ratings are about that far apart (within
 * 25), as many of each (GAMES / 5), both players rated 1000 to 2400, to OUT (a folder): what an uneven game leaves to read
 * (anticheat-real/way-out-gaps.ts).
 */
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { zstdDecompressSync } from "node:zlib";
import { Chess } from "chess.js";
import { DEFAULT_SETTINGS, FAIRPLAY } from "@chessroyale/core";
import { duelSkip } from "@chessroyale/anticheat";
import { BEFORE } from "./anticheat-real/before.ts";
import { runQuickJob } from "@chessroyale/chess";
import { createNodeEngine } from "@chessroyale/chess/node";
import { duelJudgeJob, duelJudgePlies, duelMoveFromReport, duelPositions } from "@chessroyale/chess/duel";

const root = new URL("../../../", import.meta.url).pathname;
const MONTH = process.env.MONTH ?? "2026-10";
const URL_ = `https://database.lichess.org/standard/lichess_db_standard_rated_${MONTH}.pgn.zst`;
const GAMES = Number(process.env.GAMES ?? 20);
const MIN = BEFORE.release.minCounted;
const GAPS = process.env.GAPS?.split(",").map(Number) ?? null;
const PRE_NODES = 12_000;
const PRE_DECIDED = 0.995;

/** One side as judged. */
interface SideRow {
  elo: number;
  /** The other player's rating. */
  opp?: number;
  tc: string;
  /** The game's plies, how it ended ("Normal": mate or resignation; "Time forfeit"), and the side's score. */
  plies: number;
  how: string;
  score: number;
  /** The side's plies the judge scores (from the book and theory on), those passed over as decided, and those that count. */
  judged: number;
  decided: number;
  counted: number;
}

// ---------------- The month's file: pzstd frames, each behind a 12-byte skippable frame holding its size ----------------

const MAGIC = Buffer.from([0x28, 0xb5, 0x2f, 0xfd]);
const SKIP = Buffer.from([0x50, 0x2a, 0x4d, 0x18]);
const isHead = (b: Buffer, at: number) => at + 16 <= b.length && b.subarray(at, at + 4).equals(SKIP) && b.readUInt32LE(at + 4) === 4 && b.subarray(at + 12, at + 16).equals(MAGIC);

function curl(args: string[]): string {
  const r = spawnSync("curl", ["-sS", "--retry", "4", "--retry-all-errors", ...args], { encoding: "utf8", maxBuffer: 1 << 20 });
  if (r.status !== 0) throw new Error(`curl ${args.join(" ")}: ${r.stderr}`);
  return r.stdout;
}

/** About `bytes` of the month's text from `from` on (whole frames only). */
function slice(from: number, bytes: number, file: string): string {
  curl(["-r", `${from}-${from + bytes - 1}`, "-o", file, URL_]);
  const buf = readFileSync(file);
  let at = buf.indexOf(SKIP);
  while (at >= 0 && !isHead(buf, at)) at = buf.indexOf(SKIP, at + 1);
  let text = "";
  while (at >= 0 && at + 12 <= buf.length) {
    const size = buf.readUInt32LE(at + 8);
    const end = at + 12 + size;
    if (end > buf.length) break;
    text += zstdDecompressSync(buf.subarray(at + 12, end)).toString("utf8");
    at = end;
  }
  return text;
}

/** The games in a run of PGN text (the first and last may be cut: they fail to parse or lack headers and are dropped). */
function* games(text: string): Generator<{ h: Record<string, string>; movetext: string }> {
  for (const chunk of text.split(/\n\n(?=\[Event )/)) {
    const h: Record<string, string> = {};
    for (const m of chunk.matchAll(/^\[(\w+) "([^"]*)"\]$/gm)) h[m[1]!] = m[2]!;
    const movetext = chunk.split(/\n\n/)[1];
    if (h.Event && h.Result && movetext) yield { h, movetext };
  }
}

/** A game HunChess's clocks have: rated, 2+1 and up short of classical (Lichess's own estimate, base + 40 increments), two people. */
function wanted(h: Record<string, string>): boolean {
  if (!/Rated/.test(h.Event ?? "") || h.WhiteTitle === "BOT" || h.BlackTitle === "BOT" || h.Termination === "Abandoned") return false;
  const [base, inc] = (h.TimeControl ?? "-").split("+").map(Number);
  if (!Number.isFinite(base) || !Number.isFinite(inc)) return false;
  return base! >= 120 && base! + 40 * inc! < 1500 && !!Number(h.WhiteElo) && !!Number(h.BlackElo);
}

/** A game's moves in UCI (null: one doesn't parse). */
function uciOf(movetext: string): string[] | null {
  const sans = movetext
    .replace(/\{[^}]*\}/g, " ")
    .replace(/\d+\.(\.\.)?/g, " ")
    .split(/\s+/)
    .filter((t) => t && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t) && !/^\$\d+$/.test(t))
    .map((t) => t.replace(/[?!]+$/, ""));
  const c = new Chess();
  const out: string[] = [];
  try {
    for (const san of sans) {
      const m = c.move(san);
      out.push(m.from + m.to + (m.promotion ?? ""));
    }
  } catch {
    return null;
  }
  return out;
}

const scoreOf = (result: string, side: 0 | 1) => (result === "1/2-1/2" ? 0.5 : (result === "1-0") === (side === 0) ? 1 : 0);

// ---------------- A shard: judge its slice's games ----------------

async function shard(i: number, n: number): Promise<void> {
  const size = Number(/content-length:\s*(\d+)/i.exec(curl(["-I", URL_]))?.[1]);
  if (!size) throw new Error(`no size for ${URL_}`);
  const dir = process.env.OUT ?? join(root, "reports/duel-short-games");
  mkdirSync(dir, { recursive: true });
  const tmp = join(process.env.OUT ?? root, `.short-${i}.zst`);
  // (Spread over the month: shard i reads at i/n of the file, so the games come from every day of it.)
  const from = Math.floor((size * i) / n);
  const picked: { h: Record<string, string>; moves: string[] }[] = [];
  const left = new Map(GAPS?.map((g) => [g, Math.round(GAMES / GAPS.length)]));
  /** The gap (GAPS) this game stands for and that still needs games, or null. */
  const gapFor = (h: Record<string, string>): number | null => {
    const [w, b] = [Number(h.WhiteElo), Number(h.BlackElo)];
    if (Math.min(w, b) < 1000 || Math.max(w, b) > 2400) return null;
    return GAPS!.find((g) => Math.abs(Math.abs(w - b) - g) <= 25 && left.get(g)! > 0) ?? null;
  };
  for (const g of games(slice(from, 10 * 1024 * 1024, tmp))) {
    if (picked.length >= GAMES) break;
    if (!wanted(g.h)) continue;
    const gap = GAPS ? gapFor(g.h) : null;
    if (GAPS && gap === null) continue;
    const moves = uciOf(g.movetext);
    if (!moves?.length) continue;
    picked.push({ h: g.h, moves });
    if (gap !== null) left.set(gap, left.get(gap)! - 1);
  }
  const s = DEFAULT_SETTINGS;
  const engine = await createNodeEngine({ nodes: s.engineNodes, hashMb: s.engineHashMb });
  const rows: SideRow[] = [];
  const t0 = Date.now();
  for (const { h, moves } of picked) {
    const fens = duelPositions(moves);
    const plies = duelJudgePlies(moves);
    for (const side of [0, 1] as const) {
      let judged = 0;
      let decided = 0;
      let counted = 0;
      for (const ply of plies) {
        if (ply % 2 !== side) continue;
        judged++;
        const fen = fens[ply]!;
        const pre = await engine.topMovesAt(fen, 1, PRE_NODES);
        const e = pre[0]?.expected;
        if (e !== undefined && (e >= PRE_DECIDED || e <= 1 - PRE_DECIDED)) {
          decided++;
          continue;
        }
        const report = await runQuickJob(engine, duelJudgeJob(fen, moves[ply]!, ply));
        const m = duelMoveFromReport(fen, moves[ply]!, ply, ply > 0 ? moves[ply - 1]! : null, report);
        if (!m) continue;
        const reason = duelSkip({ ...m, thinkMs: 0 });
        if (reason === "decided") decided++;
        if (reason === null) counted++;
      }
      rows.push({ elo: Number(side === 0 ? h.WhiteElo : h.BlackElo), opp: Number(side === 0 ? h.BlackElo : h.WhiteElo), tc: h.TimeControl!, plies: moves.length, how: h.Termination ?? "?", score: scoreOf(h.Result!, side), judged, decided, counted });
    }
    console.log(`shard ${i}/${n}: ${rows.length / 2} games in ${Math.round((Date.now() - t0) / 1000)} s`);
  }
  engine.close();
  writeFileSync(join(dir, `shard-${i}.json`), JSON.stringify({ month: MONTH, from, rows }));
  try {
    spawnSync("rm", ["-f", tmp]);
  } catch {
    // (Gone already.)
  }
}

// ---------------- The merge: the report ----------------

function merge(dirIn: string): void {
  const files: string[] = [];
  const walk = (d: string) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/^shard-\d+\.json$/.test(f)) files.push(p);
    }
  };
  walk(dirIn);
  const rows = files.flatMap((f) => (JSON.parse(readFileSync(f, "utf8")) as { rows: SideRow[] }).rows);
  const month = files.length ? (JSON.parse(readFileSync(files[0]!, "utf8")) as { month: string }).month : MONTH;
  const pc = (x: number, of: number) => (of ? `${((100 * x) / of).toFixed(1)}%` : "–");
  const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  const short = (r: SideRow) => r.counted < MIN;
  const q = rows.filter(short).length / Math.max(1, rows.length);
  // (Games to the release: the newest R must all be solid (before the fix) or any R solid ones are read (after it).)
  const R = BEFORE.release.games;
  const blocked = (qq: number) => (1 - (1 - qq) ** R) / (qq * (1 - qq) ** R);
  const skipped = (qq: number) => R / (1 - qq);
  const hist = new Map<number, number>();
  for (const r of rows) hist.set(Math.min(r.counted, 30), (hist.get(Math.min(r.counted, 30)) ?? 0) + 1);
  const bands = [0, 1200, 1500, 1800, 2100, 4000];
  const L: string[] = [];
  L.push("# Short games in ranked 1 v 1: real Lichess games through the game's own judge");
  L.push("");
  L.push(
    `Generated by \`packages/sim/scripts/duel-short-games.ts\` on GitHub's runners (batch.yml): ${rows.length / 2} rated Lichess games of ${month} (database.lichess.org, CC0; 2+1 and up short of classical, no bots), ${rows.length} sides, from ${files.length} places spread over the month. Each side's plies from the book and theory on went through the judge's own job at the game's budget and the check's own skips (anticheat \`duelSkip\`). A side is **short** for the silent pool's release when it has fewer than ${MIN} counted moves (\`BEFORE.release.minCounted\`). For the #1139 review's M2.`,
  );
  L.push("");
  L.push("## In short");
  L.push("");
  L.push(
    `- **${pc(rows.filter(short).length, rows.length)} of sides are short** (a mean of ${mean(rows.map((r) => r.counted)).toFixed(1)} counted moves a side; the median ${[...rows.map((r) => r.counted)].sort((a, b) => a - b)[Math.floor(rows.length / 2)] ?? "–"}). Of a side's ${mean(rows.map((r) => r.judged)).toFixed(1)} plies from the book and theory on, ${mean(rows.map((r) => r.decided)).toFixed(1)} come in a decided game.`,
  );
  L.push(
    `- **The release's wait** at that share (q = ${q.toFixed(3)}), on average: ${blocked(q).toFixed(0)} pool games when every one of the newest ${R} must be solid (before the fix), ${skipped(q).toFixed(1)} when short games are skipped and the newest ${R} solid ones are read (after it).`,
  );
  L.push("");
  L.push("## Counted moves a side");
  L.push("");
  L.push("| Counted moves | Sides | Share | Share at or under |");
  L.push("| --- | --- | --- | --- |");
  let cum = 0;
  for (let k = 0; k <= 30; k++) {
    const n = hist.get(k) ?? 0;
    cum += n;
    L.push(`| ${k === 30 ? "30+" : k} | ${n} | ${pc(n, rows.length)} | ${pc(cum, rows.length)} |`);
  }
  L.push("");
  L.push("## By rating and by how the game ended");
  L.push("");
  L.push("| Sides | Count | Short | Counted moves (mean) |");
  L.push("| --- | --- | --- | --- |");
  for (let b = 0; b < bands.length - 1; b++) {
    const xs = rows.filter((r) => r.elo >= bands[b]! && r.elo < bands[b + 1]!);
    L.push(`| Rated ${bands[b]} to ${bands[b + 1]! - 1} | ${xs.length} | ${pc(xs.filter(short).length, xs.length)} | ${mean(xs.map((r) => r.counted)).toFixed(1)} |`);
  }
  for (const how of [...new Set(rows.map((r) => r.how))].sort()) {
    const xs = rows.filter((r) => r.how === how);
    L.push(`| Ended: ${how} | ${xs.length} | ${pc(xs.filter(short).length, xs.length)} | ${mean(xs.map((r) => r.counted)).toFixed(1)} |`);
  }
  for (const [name, f] of [["Won", (r: SideRow) => r.score === 1], ["Drawn", (r: SideRow) => r.score === 0.5], ["Lost", (r: SideRow) => r.score === 0]] as const) {
    const xs = rows.filter(f);
    L.push(`| ${name} | ${xs.length} | ${pc(xs.filter(short).length, xs.length)} | ${mean(xs.map((r) => r.counted)).toFixed(1)} |`);
  }
  L.push("");
  L.push(
    "How it could mislead: Lichess's players aren't HunChess's (a pool game is often against a pooled engine user, which ends sooner), and a few marked accounts are among them. The pool sim draws each game's counted moves from the table above (`POOL_SHORT`).",
  );
  writeFileSync(join(root, "reports/duel-short-games.md"), L.join("\n") + "\n");
  // (The table the pool sim reads: the share of sides at each count, 0 to 30+.)
  writeFileSync(join(root, "packages/sim/data/duel-counted.json"), JSON.stringify({ month, sides: rows.length, share: Array.from({ length: 31 }, (_, k) => Math.round((1e5 * (hist.get(k) ?? 0)) / rows.length) / 1e5) }) + "\n");
  console.log(L.slice(0, 8).join("\n"));
}

if (process.env.SHORT_MERGE) merge(process.env.SHORT_MERGE);
else {
  const [i, n] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number];
  await shard(i, n);
}
