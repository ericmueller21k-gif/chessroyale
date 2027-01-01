/**
 * Step 1 of fair play on real games (common.ts): one month of Lichess's open database (database.lichess.org, CC0), read in byte ranges
 * at once (the file is a run of independent zstd frames, so each range is read from its first frame on), keeping every game with a clock
 * HunChess has (2+1 and up, short of classical) that a sampled player played (an eighth of all players by a hash of the name, and every
 * titled player; never a bot). Writes the cache (never committed): `games-<chunk>.jsonl.gz` (GameRec lines) and `players-<chunk>.json`
 * (each kept player's counts), and `done-<chunk>` when a range is finished, so a restart picks up where it stopped.
 *
 *   npx tsx packages/sim/scripts/anticheat-real/scan.ts [procs=5]           # the whole month
 *   npx tsx packages/sim/scripts/anticheat-real/scan.ts child <i> <of>      # (one process's share)
 */
import { spawn, spawnSync } from "node:child_process";
import {
  createWriteStream,
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { createGzip, zstdDecompressSync } from "node:zlib";
import {
  CACHE,
  MONTH,
  evalCp,
  sampled,
  speedOf,
  type GameRec,
  type Speed,
} from "./common.ts";

const URL_ = `https://database.lichess.org/standard/lichess_db_standard_rated_${MONTH}.pgn.zst`;
export const CHUNK = 128 * 1024 * 1024;
/** HunChess's fastest ranked clock, 1+1 (Lichess's 60+1): kept by the scale run's bullet players (Reader's `bullet11`). */
export const BULLET_11 = "60+1";
/** Read past a range's end to finish its last game: a frame is about 4.7 MB. */
const MARGIN = 12 * 1024 * 1024;
const MAGIC = Buffer.from([0x28, 0xb5, 0x2f, 0xfd]);

/**
 * The month's file size, from a HEAD request answered 200 (retried: a refused or throttled answer's own small body once read as the
 * file's size, so two of the anchored re-read's ranges were never read).
 */
export function fileSize(): number {
  for (let attempt = 0; ; attempt++) {
    const r = spawnSync("curl", ["-sSI", URL_], { encoding: "utf8" });
    const ok = /^HTTP\/[\d.]+ 200/m.test(r.stdout ?? "");
    const m = /content-length:\s*(\d+)/i.exec(r.stdout ?? "");
    if (ok && m && Number(m[1]) > 1e9) return Number(m[1]);
    if (attempt >= 5) throw new Error(`no size for ${URL_}: ${r.stdout?.split("\n")[0] ?? ""} ${r.stderr}`);
    spawnSync("sleep", [String(10 * (attempt + 1))]);
  }
}

/** Downloads bytes [from, to) to a file (curl: the proxy and its certificates), retrying. */
export function download(from: number, to: number, file: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const tryOnce = (left: number) => {
      const c = spawn(
        "curl",
        [
          "-sS",
          "--retry",
          "4",
          "--retry-all-errors",
          "-r",
          `${from}-${to - 1}`,
          "-o",
          file,
          URL_,
        ],
        { stdio: ["ignore", "ignore", "inherit"] },
      );
      c.on("exit", (code) => {
        if (code === 0 && existsSync(file) && statSync(file).size === to - from)
          return resolve();
        if (left > 0) return setTimeout(() => tryOnce(left - 1), 10_000);
        reject(new Error(`download ${from}-${to} failed (${code})`));
      });
    };
    tryOnce(3);
  });
}

/**
 * The file is pzstd's: each zstd frame (about 4.7 MB, 35 MB of text) is preceded by a 12-byte skippable frame holding its size, so frames
 * are found exactly. (Node's zstd stream stops after one frame, so each frame is inflated on its own.)
 */
const SKIP = Buffer.from([0x50, 0x2a, 0x4d, 0x18]);
const isFrameHead = (buf: Buffer, at: number): boolean =>
  at + 12 <= buf.length &&
  buf.subarray(at, at + 4).equals(SKIP) &&
  buf.readUInt32LE(at + 4) === 4 &&
  (at + 16 > buf.length || buf.subarray(at + 12, at + 16).equals(MAGIC));

/** The first frame head at or after `from` (or -1). */
function nextFrame(buf: Buffer, from: number): number {
  let at = buf.indexOf(SKIP, from);
  while (at >= 0 && !isFrameHead(buf, at)) at = buf.indexOf(SKIP, at + 1);
  return at;
}

/** The frames from `at` on, while whole, each as text; `until` (a byte offset) stops before a frame head at or past it. */
function* frames(buf: Buffer, at: number, until = Infinity): Generator<string> {
  while (at < until && isFrameHead(buf, at)) {
    const size = buf.readUInt32LE(at + 8);
    if (at + 12 + size > buf.length) return;
    yield zstdDecompressSync(buf.subarray(at + 12, at + 12 + size)).toString(
      "utf8",
    );
    at += 12 + size;
  }
}

const MOVE =
  /\d+\.(?:\.\.)? (\S+?)[?!]* \{ (?:\[%eval ([^\]]+)\] )?\[%clk (\d+):(\d+):(\d+(?:\.\d+)?)\] \}/g;

/** A copy that holds only itself: a piece cut from a longer string keeps the whole of it in memory (here a frame's text, about 35 MB a game kept). */
const own = (s: string): string => Buffer.from(s, "utf8").toString("utf8");

interface PlayerStat {
  games: number;
  evalGames: number;
  rmin: number;
  rmax: number;
  title: string;
  speed: Record<Speed, number>;
  first: number;
  last: number;
}

export type Keep = (name: string, title: string, seen: number) => boolean;

/** A PGN reader fed text piece by piece: headers, then the move line closes a game. */
export class Reader {
  private rest = "";
  private h: Record<string, string> = {};
  private started: boolean;
  kept = 0;
  seen = 0;
  bySpeed: Record<Speed, number> = { bullet: 0, blitz: 0, rapid: 0 };
  players = new Map<string, PlayerStat>();
  /**
   * `out` gets each kept game and its place among the range's kept games (0, 1, …; the scale run finds a game by its range and place).
   * `bullet11`: keep HunChess's 1+1 too (Lichess's 60+1, faster than speedOf reads), as "bullet".
   * `keep`: whose games are kept (the sampled eighth and the titled, unless another sample is asked for), asked with the game's place
   * among all the range's games at our clocks, which `out` gets too: the same number whoever is kept.
   */
  constructor(
    private out: (r: GameRec, at: number, seen: number) => void,
    skipFirst: boolean,
    private bullet11 = false,
    private keep: Keep = (name, title) => sampled(name) || !!title,
  ) {
    this.started = !skipFirst;
  }
  feed(s: string): void {
    const text = this.rest + s;
    let i = 0;
    for (;;) {
      const j = text.indexOf("\n", i);
      if (j < 0) break;
      this.line(text.slice(i, j));
      i = j + 1;
    }
    this.rest = text.slice(i);
  }
  flush(): void {
    if (this.rest) this.line(this.rest);
    this.rest = "";
  }
  private line(l: string): void {
    if (!this.started) {
      if (!l.startsWith("[Event ")) return;
      this.started = true;
    }
    if (l.startsWith("[")) {
      const sp = l.indexOf(" ");
      if (sp < 0) return;
      const k = l.slice(1, sp);
      if (k === "Event") this.h = {};
      this.h[k] = l.slice(sp + 2, l.length - 2);
      return;
    }
    if (!l.trim()) return;
    const h = this.h;
    this.h = {};
    if (!h.White || !h.TimeControl) return;
    this.game(h, l);
  }
  private game(h: Record<string, string>, movetext: string): void {
    const speed: Speed | null = speedOf(h.TimeControl!) ?? (this.bullet11 && h.TimeControl === BULLET_11 ? "bullet" : null);
    if (!speed) return;
    this.seen++;
    this.bySpeed[speed]++;
    const wt = own(h.WhiteTitle ?? "");
    const bt = own(h.BlackTitle ?? "");
    if (wt === "BOT" || bt === "BOT") return;
    const w = own(h.White!);
    const b = own(h.Black!);
    const keepW = this.keep(w, wt, this.seen - 1);
    const keepB = this.keep(b, bt, this.seen - 1);
    if (!keepW && !keepB) return;
    const welo = Number(h.WhiteElo);
    const belo = Number(h.BlackElo);
    const res =
      h.Result === "1-0"
        ? 1
        : h.Result === "0-1"
          ? 0
          : h.Result === "1/2-1/2"
            ? 0.5
            : -1;
    if (!Number.isFinite(welo) || !Number.isFinite(belo) || res < 0) return;
    const san: string[] = [];
    const clk: number[] = [];
    const ev: (number | null)[] = [];
    let anyEval = false;
    for (const m of movetext.matchAll(MOVE)) {
      san.push(m[1]!);
      clk.push(Number(m[3]) * 3600 + Number(m[4]) * 60 + Number(m[5]));
      if (m[2]) {
        anyEval = true;
        ev.push(evalCp(m[2]));
      } else ev.push(null);
    }
    if (san.length < 16) return;
    const d = (h.UTCDate ?? "").replace(/\./g, "-");
    const ts = Math.round(
      Date.parse(`${d}T${h.UTCTime ?? "00:00:00"}Z`) / 1000,
    );
    const id = own((h.Site ?? "").slice(-8));
    this.kept++;
    this.out([
      id,
      ts,
      own(h.TimeControl!),
      w,
      b,
      welo,
      belo,
      wt,
      bt,
      res,
      own(h.Termination ?? ""),
      san.join(" "),
      clk,
      anyEval ? ev : null,
    ], this.kept - 1, this.seen - 1);
    for (const [name, keep, r, t] of [
      [w, keepW, welo, wt],
      [b, keepB, belo, bt],
    ] as const) {
      if (!keep) continue;
      const key = name.toLowerCase();
      let p = this.players.get(key);
      if (!p)
        this.players.set(
          key,
          (p = {
            games: 0,
            evalGames: 0,
            rmin: r,
            rmax: r,
            title: t,
            speed: { bullet: 0, blitz: 0, rapid: 0 },
            first: ts,
            last: ts,
          }),
        );
      p.games++;
      if (anyEval) p.evalGames++;
      p.rmin = Math.min(p.rmin, r);
      p.rmax = Math.max(p.rmax, r);
      if (t) p.title = t;
      p.speed[speed]++;
      p.first = Math.min(p.first, ts);
      p.last = Math.max(p.last, ts);
    }
  }
}

/**
 * Range `i` of the month's file (CHUNK bytes, read past its end to finish its last game) through a Reader: every kept game to `out`, in
 * order. `tmp`: where the range's bytes wait while read (deleted after). Returns the reader (its counts and players).
 */
export async function chunkGames(i: number, size: number, tmp: string, out: (r: GameRec, at: number, seen: number) => void, bullet11 = false, keep?: Keep): Promise<Reader> {
  const from = i * CHUNK;
  const to = Math.min(size, from + CHUNK + MARGIN);
  const last = from + CHUNK >= size;
  await download(from, to, tmp);
  const buf = readFileSync(tmp);
  unlinkSync(tmp);
  const f0 = nextFrame(buf, 0);
  if (f0 < 0 || f0 >= CHUNK) throw new Error(`chunk ${i}: no frame in range`);
  const reader = new Reader(out, i !== 0, bullet11, keep);
  // The range's frames: those whose head is inside it.
  let at = f0;
  let n = 0;
  for (const text of frames(buf, f0, last ? Infinity : CHUNK)) {
    reader.feed(text);
    n++;
  }
  // (Where the next frame starts: walk the heads again, cheaply.)
  while (
    at < (last ? Infinity : CHUNK) &&
    isFrameHead(buf, at) &&
    at + 12 + buf.readUInt32LE(at + 8) <= buf.length
  )
    at += 12 + buf.readUInt32LE(at + 8);
  if (!last) {
    if (at < CHUNK)
      throw new Error(`chunk ${i}: a frame in range runs past the margin`);
    // The range's last game runs into the next frame: read that frame up to the next game's start.
    const tail = frames(buf, at).next();
    if (tail.done)
      throw new Error(
        `chunk ${i}: the frame past the range isn't whole within the margin`,
      );
    const t = tail.value;
    const cut = t.startsWith("[Event ") ? 0 : t.search(/\n\[Event /);
    reader.feed(cut >= 0 ? t.slice(0, cut + 1) : t);
  }
  if (n === 0) throw new Error(`chunk ${i}: no whole frame`);
  reader.flush();
  return reader;
}

async function scanChunk(i: number, size: number): Promise<void> {
  const gz = createGzip({ level: 6 });
  const outFile = CACHE + `games-${i}.jsonl.gz`;
  const ws = createWriteStream(outFile);
  gz.pipe(ws);
  const reader = await chunkGames(i, size, CACHE + `raw-${i}.zst`, (r) => gz.write(JSON.stringify(r) + "\n"));
  await new Promise<void>((r) => {
    ws.on("finish", () => r());
    gz.end();
  });
  writeFileSync(
    CACHE + `players-${i}.json`,
    JSON.stringify(Object.fromEntries(reader.players)),
  );
  writeFileSync(
    CACHE + `done-${i}`,
    JSON.stringify({
      seen: reader.seen,
      kept: reader.kept,
      bySpeed: reader.bySpeed,
    }),
  );
  console.log(
    `chunk ${i}: ${reader.seen} games with our clocks, ${reader.kept} kept, ${reader.players.size} players`,
  );
}

async function child(k: number, of: number): Promise<void> {
  const size = fileSize();
  // (SCAN_RANGES: only the month's first ranges, for a sample that needs no more.)
  const n = Math.min(Math.ceil(size / CHUNK), Number(process.env.SCAN_RANGES ?? Infinity));
  for (let i = k; i < n; i += of) {
    if (existsSync(CACHE + `done-${i}`)) continue;
    for (let attempt = 0; ; attempt++) {
      try {
        await scanChunk(i, size);
        break;
      } catch (e) {
        console.error(`chunk ${i}: ${String(e)}`);
        if (attempt >= 2) throw e;
      }
    }
  }
}

async function main(): Promise<void> {
  mkdirSync(CACHE, { recursive: true });
  if (process.argv[2] === "child")
    return child(Number(process.argv[3]), Number(process.argv[4]));
  const procs = Number(process.argv[2] ?? 5);
  const size = fileSize();
  console.log(
    `${URL_}: ${(size / 1e9).toFixed(1)} GB, ${Math.ceil(size / CHUNK)} ranges, ${procs} processes`,
  );
  const kids = Array.from(
    { length: procs },
    (_, k) =>
      new Promise<number>((r) =>
        spawn(
          process.execPath,
          [
            "--import",
            "tsx",
            new URL(import.meta.url).pathname,
            "child",
            String(k),
            String(procs),
          ],
          { stdio: "inherit" },
        ).on("exit", (c) => r(c ?? 1)),
      ),
  );
  const codes = await Promise.all(kids);
  console.log("exit codes", codes.join(" "));
}

if (process.argv[1]?.endsWith("scan.ts")) await main();
