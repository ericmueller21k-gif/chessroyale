/**
 * Step 3 of fair play on real games (common.ts): the sampled players' games through the same judge and pricing the game uses.
 *   - `select`: the players judged: every marked player with 10+ games in their main clock (the speed they played most), and clean players
 *     with 30+ there, spread over the rating bands, titled players among them; each in the fit or the held-out half by a hash of the name.
 *   - `extract`: their games in that speed, the month's first 30 each, as sides: the moves in UCI, each ply's think time from the clocks, the
 *     rating before and 50 games before (the anchor), and Lichess's evaluations where the game has them.
 *   - `run <slot> <slots>`: each side's plies from the book and theory on (chess duel/judge.ts duelJudgePlies), the player's only: the
 *     judge's own job (the top 8 at the game's budget, then the pick; runQuickJob on the WebAssembly build the app runs) worked out by
 *     duelMoveFromReport, then Maia-3 at the level the side is read against (core duelAnchor, a settled deviation) over the judge's classes
 *     (human-price.ts priceSide, the judge scoring Maia's likely moves where its top 8 are all sound) and Maia's 20 likeliest moves there.
 *     A ply already decided at a 12,000-node search (expected 0.995 or more either way, past the judge's 0.97: the judge agreed on 80 of
 *     80 checked) is passed over and marked.
 *   - `mistakes <slot> <slots>`: afterwards, for some players, each mistake's move at five other levels (the level mistakes read at).
 *
 *   npx tsx packages/sim/scripts/anticheat-real/judge.ts select pre|marked     # adds to sample.json (sample-<mode>.json: the batch)
 *   npx tsx packages/sim/scripts/anticheat-real/judge.ts extract pre|marked    # that batch's sides, put first in sides.jsonl
 *   npx tsx packages/sim/scripts/anticheat-real/judge.ts run <slot> <slots>
 *   npx tsx packages/sim/scripts/anticheat-real/judge.ts shard | batch | merge <dir>     # the same on GitHub Actions (batch.yml)
 */
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { createGunzip, gunzipSync, gzipSync } from "node:zlib";
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { Chess } from "chess.js";
import {
  DEFAULT_SETTINGS,
  FAIRPLAY,
  RANKED_1V1,
  glickoUpdate,
} from "@chessroyale/core";
import { duelAnchor, duelSkip } from "@chessroyale/anticheat";
import {
  HumanUciEngine,
  runQuickJob,
  type MoveScore,
  type UciEngine,
} from "@chessroyale/chess";
import { createNodeEngine } from "@chessroyale/chess/node";
import {
  duelJudgeJob,
  duelJudgePlies,
  duelMoveFromReport,
  duelPositions,
  type DuelScored,
} from "@chessroyale/chess/duel";
import { maiaProcess } from "../../src/maia-process.ts";
import { priceSide } from "../../../../scripts/residents/human-price.ts";
import {
  CACHE,
  MONTH,
  ROOT,
  fnv1a,
  groupOf,
  speedOf,
  splitOf,
  type GameRec,
  type Group,
  type Speed,
} from "./common.ts";
import type { Label, PlayerTotals } from "./labels.ts";

/** Games a side's player is read over, and the fewest a clean or a marked player needs. */
export const GAMES = 30;
const CLEAN_MIN = 30;
/** Games judged for a marked-and-gone player and for a marked player still seen (catch within 10 games is the target). */
const MARKED_GAMES = Number(process.env.MARKED_GAMES ?? 12);
const MARKED_SEEN_GAMES = Number(process.env.MARKED_SEEN_GAMES ?? 12);
const MARKED_MIN = 10;
/** Clean players judged per rating band (their first game's rating), and the bands. */
const PER_BAND = Number(process.env.PER_BAND ?? 50);
export const BANDS = [0, 1200, 1500, 1800, 2100, 2400, 4000];
/** Maia's other levels for a mistake's move (the level the mistakes read at). */
export const MISTAKE_LEVELS = [1100, 1400, 1700, 2000, 2300];
/** The pre-search that passes over decided plies. */
const PRE_NODES = 12_000;
const PRE_DECIDED = 0.995;

export interface SamplePick {
  key: string;
  group: Group;
  /** 0: the fit half, 1: held out. */
  split: 0 | 1;
  speed: Speed;
  band: number;
  title: string;
}

/** A side as extracted: one player's side of one game. */
export interface Side {
  key: string;
  group: Group;
  split: 0 | 1;
  title: string;
  g: string;
  at: number;
  tc: string;
  side: "w" | "b";
  /** The game's index in their sequence (0: their first in the month in that speed). */
  n: number;
  rating: number;
  opp: number;
  score: number;
  /** Their rating 50 games before (the anchor; null: fewer games in the month). */
  then: number | null;
  level: number;
  above: boolean;
  /** The deviation the level was read with (a new account's narrows game by game). */
  rd: number;
  /** An anchored side's review level (the top of their rating) and whether that's past Maia's range (the scale run; #1157's rules). */
  top?: number;
  topAbove?: boolean;
  moves: string[];
  /** Each ply's think time (ms, from the clocks: the clock before, less after, plus the increment) and clock left before it (s). */
  think: number[];
  clock: number[];
  /** Lichess's evaluation after each ply (centipawns, White's), where the game has them. */
  ev: (number | null)[] | null;
  term: string;
}

/** One judged ply of a side. */
export interface Judged {
  ply: number;
  /** Passed over as decided by the pre-search. */
  decided?: true;
  m?: DuelScored;
  /** The judge's scores: [move, mover's expected], its top 8 then any pick outside them. */
  scores?: [string, number][];
  /** Maia at the level: [near the best, good, the move played], and her 20 likeliest moves there. */
  human?: [number, number, number];
  /** An anchored side's prices at the top of their rating (the review's level since #1157's Fable point 5): the scale run. */
  humanTop?: [number, number, number];
  maia?: [string, number][];
  /** The case reader's people (anticheat-people): her 20 likeliest at each of `levels`, in order, and another engine's three best moves. */
  maiaLv?: [string, number][][];
  other?: string[];
  /** Moves outside the judge's top 8 it scored on their own: Maia's likely ones (the pricing's: where the top 8 are all sound), and `other`'s. */
  more?: [string, number][];
  /** A mistake's move: Maia's chance of it at MISTAKE_LEVELS (her 20 likeliest; past them, the rest shared out): the `mistakes` pass. */
  lv?: number[];
}

const mainSpeed = (p: PlayerTotals): Speed =>
  (["blitz", "rapid", "bullet"] as const).reduce(
    (a, s) => (p.speed[s] > p.speed[a] ? s : a),
    "blitz" as Speed,
  );
export const bandOf = (r: number): number =>
  BANDS.findIndex((b, i) => r >= b && r < BANDS[i + 1]!);

/**
 * `select pre` (before the labels): players with 30+ games in their main speed, `PER_BAND` a rating band (the middle of their month's
 * range) in a fixed random order, and up to `TITLED` titled players; `select marked` (with the labels): every marked player with 10+ games
 * there not picked yet. Each call adds to sample.json; the groups are read from the labels when the numbers are read.
 */
const TITLED = Number(process.env.TITLED ?? 60);
function select(mode: string): void {
  const players = JSON.parse(
    readFileSync(CACHE + "players.json", "utf8"),
  ) as Record<string, PlayerTotals>;
  const file = CACHE + "sample.json";
  const picks: SamplePick[] = existsSync(file)
    ? JSON.parse(readFileSync(file, "utf8"))
    : [];
  const have = new Set(picks.map((p) => p.key));
  const add: SamplePick[] = [];
  const pickOf = (
    key: string,
    p: PlayerTotals,
    group: Group,
    title: string,
  ): SamplePick => ({
    key,
    group,
    split: splitOf(key),
    speed: mainSpeed(p),
    band: bandOf((p.rmin + p.rmax) / 2),
    title,
  });
  if (mode === "pre") {
    const bands: SamplePick[][] = BANDS.slice(0, -1).map(() => []);
    const titled: SamplePick[] = [];
    for (const [key, p] of Object.entries(players)) {
      if (have.has(key) || p.speed[mainSpeed(p)] < CLEAN_MIN) continue;
      const pick = pickOf(key, p, "clean", p.title);
      if (p.title && p.title !== "LM") titled.push(pick);
      else bands[pick.band]!.push(pick);
    }
    const order = (a: SamplePick, b: SamplePick) =>
      fnv1a(a.key + "#pick") - fnv1a(b.key + "#pick");
    for (const b of bands) add.push(...b.sort(order).slice(0, PER_BAND));
    add.push(...titled.sort(order).slice(0, TITLED));
    console.log(
      `available with ${CLEAN_MIN}+ games by band: ${bands.map((b) => b.length).join(" / ")}; titled ${titled.length}`,
    );
  } else if (mode === "marked") {
    const labels = JSON.parse(
      readFileSync(CACHE + "labels.json", "utf8"),
    ) as Record<string, Label>;
    for (const [key, l] of Object.entries(labels)) {
      const p = players[key];
      const group = groupOf(l);
      if (
        !p ||
        have.has(key) ||
        (group !== "gone" && group !== "marked") ||
        p.speed[mainSpeed(p)] < MARKED_MIN
      )
        continue;
      add.push(pickOf(key, p, group, p.title || l.title));
    }
    // (Marked and gone first: the cleanest label. Marked players still seen: at most MARKED_SEEN_MAX in the whole sample.)
    add.sort((a, b) =>
      a.group === b.group
        ? fnv1a(a.key + "#pick") - fnv1a(b.key + "#pick")
        : a.group === "gone"
          ? -1
          : 1,
    );
    const room = Math.max(
      0,
      Number(process.env.MARKED_SEEN_MAX ?? Infinity) -
        picks.filter((p) => p.group === "marked").length,
    );
    let taken = 0;
    for (let i = 0; i < add.length; )
      if (add[i]!.group === "marked" && taken++ >= room) add.splice(i, 1);
      else i++;
  } else throw new Error("select pre | select marked");
  writeFileSync(file, JSON.stringify([...picks, ...add]));
  writeFileSync(CACHE + `sample-${mode}.json`, JSON.stringify(add));
  console.log(
    `select ${mode}: ${add.length} players added (${picks.length + add.length} in all)`,
  );
}

async function* games(): AsyncGenerator<GameRec> {
  const files = readdirSync(CACHE)
    .filter((f) => /^games-\d+\.jsonl\.gz$/.test(f))
    .sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]));
  for (const f of files) {
    const rl = createInterface({
      input: createReadStream(CACHE + f).pipe(createGunzip()),
      crlfDelay: Infinity,
    });
    for await (const line of rl) if (line) yield JSON.parse(line) as GameRec;
  }
}

export function toUci(san: string[]): string[] | null {
  const c = new Chess();
  const out: string[] = [];
  for (const m of san) {
    try {
      const mv = c.move(m);
      out.push(mv.from + mv.to + (mv.promotion ?? ""));
    } catch {
      return null;
    }
  }
  return out;
}

async function extract(mode: string): Promise<void> {
  const picks = JSON.parse(
    readFileSync(CACHE + `sample-${mode}.json`, "utf8"),
  ) as SamplePick[];
  const want = new Map(picks.map((p) => [p.key, p]));
  // Every game of theirs in their main speed, in time order (the anchor needs their rating 50 games before).
  const seq = new Map<string, { rec: GameRec; side: "w" | "b" }[]>();
  for await (const r of games()) {
    const sp = speedOf(r[2]);
    for (const side of ["w", "b"] as const) {
      const key = (side === "w" ? r[3] : r[4]).toLowerCase();
      const p = want.get(key);
      if (!p || p.speed !== sp) continue;
      let a = seq.get(key);
      if (!a) seq.set(key, (a = []));
      a.push({ rec: r, side });
    }
  }
  const out: string[] = [];
  // A new account (made in the month) is read as HunChess reads one: its deviation from `startRd`, narrowed game by game as Glicko does
  // (core glickoUpdate); everyone else's settled (`minRd`).
  const labels = JSON.parse(
    readFileSync(CACHE + "labels.json", "utf8"),
  ) as Record<string, Label>;
  const monthStart = Date.parse(`${MONTH}-01T00:00:00Z`);
  const R = RANKED_1V1.rating;
  for (const [key, list] of seq) {
    const p = want.get(key)!;
    list.sort((a, b) => a.rec[1] - b.rec[1]);
    const isNew = (labels[key]?.created ?? 0) >= monthStart;
    let rdNow: number = isNew ? R.startRd : R.minRd;
    // (A marked player's first MARKED_GAMES: catch within 10 games is what's asked; a clean player's first GAMES.)
    list
      .slice(
        0,
        p.group === "clean"
          ? GAMES
          : p.group === "gone"
            ? MARKED_GAMES
            : MARKED_SEEN_GAMES,
      )
      .forEach(({ rec, side }, n) => {
        const uci = toUci(rec[11].split(" "));
        if (!uci) return;
        const inc = Number(rec[2].split("+")[1]);
        const base = Number(rec[2].split("+")[0]);
        const clk = rec[12];
        const think: number[] = [];
        const clock: number[] = [];
        for (let i = 0; i < clk.length; i++) {
          const before = i >= 2 ? clk[i - 2]! : base;
          clock.push(before);
          think.push(
            Math.max(
              0,
              Math.round((before - clk[i]! + (i >= 2 ? inc : 0)) * 1000),
            ),
          );
        }
        const rating = side === "w" ? rec[5] : rec[6];
        const thenRec =
          n >= FAIRPLAY.duel.human.anchor.games
            ? list[n - FAIRPLAY.duel.human.anchor.games]!
            : null;
        const then = thenRec
          ? thenRec.side === "w"
            ? thenRec.rec[5]
            : thenRec.rec[6]
          : null;
        const rd = rdNow;
        const a = duelAnchor(
          { r: rating, rd },
          then === null ? null : { r: then, rd: R.minRd },
        );
        const s: Side = {
          key,
          group: p.group,
          split: p.split,
          title: p.title,
          g: rec[0],
          at: rec[1],
          tc: rec[2],
          side,
          n,
          rating,
          opp: side === "w" ? rec[6] : rec[5],
          score: side === "w" ? rec[9] : 1 - rec[9],
          then,
          level: a.level,
          above: a.above,
          rd,
          moves: uci,
          think,
          clock,
          ev: rec[13],
          term: rec[10],
        };
        out.push(JSON.stringify(s));
        if (isNew)
          rdNow = glickoUpdate(
            { rating, rd: rdNow },
            { rating: s.opp, rd: R.minRd },
            s.score,
          ).rd;
      });
  }
  // (A fixed random order of players, so every slot's share and any partial run are spread over the groups and bands.)
  const order = (l: string) => fnv1a((JSON.parse(l) as Side).key + "#run");
  out.sort(
    (a, b) =>
      order(a) - order(b) ||
      (JSON.parse(a) as Side).n - (JSON.parse(b) as Side).n,
  );
  // (A later batch goes first: the marked players are the scarcer and the more telling. The judging skips what's done, in any file.)
  const file = CACHE + "sides.jsonl";
  const before = existsSync(file) ? readFileSync(file, "utf8") : "";
  writeFileSync(file, out.join("\n") + "\n" + before);
  console.log(`sides: ${out.length} from ${seq.size} players added`);
}

const r4 = (x: number) => Math.round(x * 10_000) / 10_000;

/** Maia's chance of `move` from her 20 likeliest (past them: what's left shared out over the other legal moves). */
export function maiaChance(
  top: readonly { move: string; p: number }[],
  move: string,
  legal: number,
): number {
  const hit = top.find((c) => c.move === move);
  if (hit) return hit.p;
  const left = Math.max(0, 1 - top.reduce((t, c) => t + c.p, 0));
  return Math.max(1e-5, left / Math.max(1, legal - top.length));
}

/** One side's plies judged and priced (the judge's own job, then Maia at the side's level): what `run` and `batch` write. */
export async function judgeSide(
  side: Pick<Side, "side" | "level" | "moves">,
  engine: UciEngine,
  maiaReady: () => Promise<HumanUciEngine>,
  opts: {
    top?: number;
    keepMaia?: boolean;
    /** Maia's answers kept at these levels (`maiaLv`), and Maia and `other` asked only on the moves that count (duelSkip). */
    levels?: readonly number[];
    other?: (fen: string) => Promise<string[]>;
  } = {},
): Promise<Judged[]> {
  const parity = side.side === "w" ? 0 : 1;
  const fens = duelPositions(side.moves);
  const out: Judged[] = [];
  for (const ply of duelJudgePlies(side.moves)) {
    if (ply % 2 !== parity) continue;
    const fen = fens[ply]!;
    const move = side.moves[ply]!;
    const pre = await engine.topMovesAt(fen, 1, PRE_NODES);
    const e = pre[0]?.expected;
    if (e !== undefined && (e >= PRE_DECIDED || e <= 1 - PRE_DECIDED)) {
      out.push({ ply, decided: true });
      continue;
    }
    const report = await runQuickJob(engine, duelJudgeJob(fen, move, ply));
    const m = duelMoveFromReport(
      fen,
      move,
      ply,
      ply > 0 ? side.moves[ply - 1]! : null,
      report,
    );
    if (!m) continue;
    const scores = [...report.top, ...(report.extra ?? [])].map(
      (x) => [x.move, r4(x.expected)] as [string, number],
    );
    out.push({ ply, m, scores });
  }
  // Maia at the side's level: the game's own pricing (priceSide), and her 20 likeliest there (the same answer: asked once).
  const mm = await maiaReady();
  const seen = new Map<
    string,
    Awaited<ReturnType<HumanUciEngine["candidates"]>>
  >();
  const once: Pick<HumanUciEngine, "candidates"> = {
    candidates: async (
      fen: string,
      rating: number,
      allowed: readonly string[] | null,
      opts: {
        temperature: number;
        topP: number;
        multipv: number;
        seed?: number;
      },
    ) => {
      const k = `${fen}|${rating}|${allowed?.join(",") ?? ""}|${JSON.stringify(opts)}`;
      if (!seen.has(k))
        seen.set(k, await mm.candidates(fen, rating, allowed, opts));
      return seen.get(k)!;
    },
  };
  const priced = (j: Judged) =>
    !!j.m && (!opts.levels || duelSkip({ ...j.m, thinkMs: 0 }) === null);
  // (What the pricing scores on its own is kept too, for the levels read.)
  const more = new Map<string, Map<string, number>>();
  const scorer: Pick<UciEngine, "scoreMoves"> = opts.levels
    ? {
        scoreMoves: async (fen, moves) => {
          let had = more.get(fen);
          if (!had) more.set(fen, (had = new Map()));
          const fresh = moves.filter((m) => !had.has(m));
          if (fresh.length)
            for (const x of await engine.scoreMoves(fen, fresh))
              had.set(x.move, x.expected);
          return moves.flatMap((move) =>
            had.has(move) ? [{ move, expected: had.get(move)! } as MoveScore] : [],
          );
        },
      }
    : engine;
  const ask = {
    game: "",
    side: side.side,
    moves: side.moves,
    level: side.level,
    plies: out
      .filter(priced)
      .map((j) => ({
        ply: j.ply,
        near: j.m!.classes.near,
        good: j.m!.classes.good,
        ...(j.m!.classes.near.length + j.m!.classes.good.length >=
          FAIRPLAY.duel.human.fullTop &&
        j.m!.legal > FAIRPLAY.duel.human.fullTop
          ? { best: j.m!.bestExp }
          : {}),
      })),
  };
  const prices = await priceSide(once, ask, scorer);
  for (const level of opts.levels ?? [])
    if (level !== side.level) await priceSide(once, { ...ask, level }, scorer);
  // (An anchored side priced again at the top of their rating, as the residents' program does since #1157: the review's level.)
  const top =
    typeof opts.top === "number" && opts.top !== side.level
      ? await priceSide(once, { ...ask, level: opts.top }, scorer)
      : null;
  for (const j of out) {
    if (!j.m || !priced(j)) continue;
    j.human = prices[String(j.ply)];
    if (top) j.humanTop = top[String(j.ply)];
    if (opts.other) {
      j.other = await opts.other(fens[j.ply]!);
      const unscored = j.other.filter((m) => !j.scores!.some((x) => x[0] === m));
      if (unscored.length) await scorer.scoreMoves(fens[j.ply]!, unscored);
    }
    const extra = more.get(fens[j.ply]!);
    if (extra?.size) j.more = [...extra].map(([m, e]) => [m, r4(e)]);
    if (opts.levels) {
      j.maiaLv = [];
      for (const level of opts.levels) {
        const a = await once.candidates(fens[j.ply]!, level, null, { temperature: 0, topP: 1, multipv: 20 });
        j.maiaLv.push((a?.moves ?? []).map((c: { move: string; p: number }) => [c.move, r4(c.p)] as [string, number]));
      }
    }
    if (opts.keepMaia === false) continue;
    const a = await once.candidates(fens[j.ply]!, side.level, null, {
      temperature: 0,
      topP: 1,
      multipv: 20,
    });
    j.maia = (a?.moves ?? []).map(
      (c: { move: string; p: number }) => [c.move, r4(c.p)] as [string, number],
    );
  }
  return out;
}

async function run(slot: number, slots: number): Promise<void> {
  const lines = readFileSync(CACHE + "sides.jsonl", "utf8")
    .split("\n")
    .filter(Boolean);
  const outFile = CACHE + `judged-${slot}.jsonl`;
  // (What any slot has done, in any earlier order of the sides.)
  const done = new Set<string>();
  for (const f of readdirSync(CACHE).filter((x) =>
    /^judged-\d+\.jsonl$/.test(x),
  ))
    for (const l of readFileSync(CACHE + f, "utf8").split("\n"))
      if (l) {
        try {
          const o = JSON.parse(l) as { key: string; g: string };
          done.add(o.key + ":" + o.g);
        } catch {
          // (A line cut off by a stop: judged again.)
        }
      }
  const s = DEFAULT_SETTINGS;
  const engine: UciEngine = await createNodeEngine({
    nodes: s.engineNodes,
    hashMb: s.engineHashMb,
  });
  let maia: HumanUciEngine | null = null;
  const maiaReady = async () => {
    if (!maia?.ready()) {
      maia?.close();
      maia = new HumanUciEngine(maiaProcess());
      if (!(await maia.init(180_000)))
        throw new Error(`Maia didn't load: ${maia.error}`);
    }
    return maia;
  };
  let sides = 0;
  let plies = 0;
  let skipped = 0;
  const t0 = Date.now();
  for (let i = slot; i < lines.length; i += slots) {
    const side = JSON.parse(lines[i]!) as Side;
    if (done.has(side.key + ":" + side.g)) continue;
    const out = await judgeSide(side, engine, maiaReady);
    plies += out.filter((j) => j.m).length;
    skipped += out.filter((j) => j.decided).length;
    appendFileSync(
      outFile,
      JSON.stringify({ key: side.key, g: side.g, plies: out }) + "\n",
    );
    sides++;
    if (sides % 10 === 0)
      console.log(
        `slot ${slot}: ${sides} sides, ${plies} plies judged, ${skipped} decided passed over, ${((Date.now() - t0) / 1000 / Math.max(1, plies)).toFixed(2)} s a ply`,
      );
  }
  engine.close();
  (maia as HumanUciEngine | null)?.close();
  console.log(`slot ${slot} done: ${sides} sides`);
  process.exit(0);
}

/**
 * `batch` (GitHub Actions, scripts/batch.sh: SHARD=i/N): the sides in `packages/sim/data/anticheat-real-batch/sides.jsonl.gz` (an index,
 * the side, the level and the moves: no names, ids, times or labels), those whose index is i mod N, judged and priced as `run` does,
 * written to `reports/anticheat-real-batch/judged-<i>.jsonl` (the workflow keeps each runner's reports); merged back by index locally.
 */
async function batch(): Promise<void> {
  const [k, n] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [
    number,
    number,
  ];
  const file = ROOT + "packages/sim/data/anticheat-real-batch/sides.jsonl.gz";
  const lines = gunzipSync(readFileSync(file))
    .toString("utf8")
    .split("\n")
    .filter(Boolean);
  const outDir = ROOT + "reports/anticheat-real-batch/";
  mkdirSync(outDir, { recursive: true });
  const outFile = outDir + `judged-${k}.jsonl`;
  const s = DEFAULT_SETTINGS;
  const engine: UciEngine = await createNodeEngine({
    nodes: s.engineNodes,
    hashMb: s.engineHashMb,
  });
  let maia: HumanUciEngine | null = null;
  const maiaReady = async () => {
    if (!maia?.ready()) {
      maia?.close();
      maia = new HumanUciEngine(maiaProcess());
      if (!(await maia.init(180_000)))
        throw new Error(`Maia didn't load: ${maia.error}`);
    }
    return maia;
  };
  let done = 0;
  for (const l of lines) {
    const side = JSON.parse(l) as {
      i: number;
      side: "w" | "b";
      level: number;
      moves: string[];
    };
    if (side.i % n !== k) continue;
    const out = await judgeSide(side, engine, maiaReady);
    appendFileSync(outFile, JSON.stringify({ i: side.i, plies: out }) + "\n");
    if (++done % 5 === 0) console.log(`shard ${k}/${n}: ${done} sides`);
  }
  engine.close();
  (maia as HumanUciEngine | null)?.close();
  console.log(`shard ${k}/${n} done: ${done} sides`);
  process.exit(0);
}

/** The sides already judged, by "key:g", in every judged-*.jsonl of the cache. */
function judgedKeys(): Set<string> {
  const done = new Set<string>();
  for (const f of readdirSync(CACHE).filter((x) =>
    /^judged-\d+\.jsonl$/.test(x),
  ))
    for (const l of readFileSync(CACHE + f, "utf8").split("\n"))
      if (l)
        try {
          const o = JSON.parse(l) as { key: string; g: string };
          done.add(o.key + ":" + o.g);
        } catch {
          // (Cut off.)
        }
  return done;
}

/**
 * `shard`: the sides of sides.jsonl not judged yet, as the batch's shard file (an index, the side, the level and the moves: no names,
 * ids, times or labels), and the index's map back to the cache (`batch-map.json`). The batch runs from a throwaway branch (`git add -f`
 * the shard file there, dispatch with that branch as the ref, delete the branch once the results are merged), never committed to a PR's
 * branch: each line's moves find a public Lichess game and its players, so it must never reach main's history (the #1155 review's S5).
 */
function shard(): void {
  const done = judgedKeys();
  const out: string[] = [];
  const map: Record<number, string> = {};
  for (const l of readFileSync(CACHE + "sides.jsonl", "utf8").split("\n")) {
    if (!l) continue;
    const s = JSON.parse(l) as Side;
    if (done.has(s.key + ":" + s.g)) continue;
    map[out.length] = s.key + ":" + s.g;
    out.push(
      JSON.stringify({
        i: out.length,
        side: s.side,
        level: s.level,
        moves: s.moves,
      }),
    );
  }
  mkdirSync(ROOT + "packages/sim/data/anticheat-real-batch/", {
    recursive: true,
  });
  writeFileSync(
    ROOT + "packages/sim/data/anticheat-real-batch/sides.jsonl.gz",
    gzipSync(out.join("\n") + "\n"),
  );
  writeFileSync(CACHE + "batch-map.json", JSON.stringify(map));
  console.log(`shard file: ${out.length} sides`);
}

/** `merge <dir>`: a batch's judged-*.jsonl (the run's `report` artifact, unzipped) back into the cache by index, as judged-100.jsonl. */
function merge(dir: string): void {
  const map = JSON.parse(
    readFileSync(CACHE + "batch-map.json", "utf8"),
  ) as Record<string, string>;
  const done = judgedKeys();
  const files: string[] = [];
  const walk = (d: string) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      if (e.isDirectory()) walk(d + "/" + e.name);
      else if (/^judged-\d+\.jsonl$/.test(e.name)) files.push(d + "/" + e.name);
    }
  };
  walk(dir);
  let added = 0;
  for (const f of files)
    for (const l of readFileSync(f, "utf8").split("\n")) {
      if (!l) continue;
      const o = JSON.parse(l) as { i: number; plies: Judged[] };
      const kg = map[String(o.i)];
      if (!kg || done.has(kg)) continue;
      const cut = kg.lastIndexOf(":");
      appendFileSync(
        CACHE + "judged-100.jsonl",
        JSON.stringify({
          key: kg.slice(0, cut),
          g: kg.slice(cut + 1),
          plies: o.plies,
        }) + "\n",
      );
      done.add(kg);
      added++;
    }
  console.log(`merged ${added} sides from ${files.length} files`);
}

/**
 * `mistakes <slot> <slots>` (Fable's idea 2, run after the judging on `MIST_PLAYERS` players a group, fit and held-out halves alike):
 * each judged mistake's move priced by Maia at MISTAKE_LEVELS, written to mist-<slot>.jsonl as { key, g, lv: { ply: chances } }.
 */
const MIST_PLAYERS = Number(process.env.MIST_PLAYERS ?? 120);
async function mistakes(slot: number, slots: number): Promise<void> {
  const labels = JSON.parse(
    readFileSync(CACHE + "labels.json", "utf8"),
  ) as Record<string, Label>;
  const judged: { key: string; g: string; plies: Judged[] }[] = [];
  for (const f of readdirSync(CACHE).filter((x) =>
    /^judged-\d+\.jsonl$/.test(x),
  ))
    for (const l of readFileSync(CACHE + f, "utf8").split("\n"))
      if (l)
        try {
          judged.push(JSON.parse(l));
        } catch {
          // (Cut off.)
        }
  // (The players: up to MIST_PLAYERS of each group, those with the most judged games first.)
  const count = new Map<string, number>();
  for (const j of judged) count.set(j.key, (count.get(j.key) ?? 0) + 1);
  const keys: string[] = [];
  for (const g of ["clean", "gone", "marked"] as const)
    keys.push(
      ...[...count]
        .filter(([k]) => groupOf(labels[k]) === g)
        .sort((a, b) => b[1] - a[1] || fnv1a(a[0]) - fnv1a(b[0]))
        .slice(0, MIST_PLAYERS)
        .map(([k]) => k),
    );
  const want = new Set(keys.filter((_, i) => i % slots === slot));
  const sides = new Map<string, Side>();
  for (const l of readFileSync(CACHE + "sides.jsonl", "utf8").split("\n"))
    if (l) {
      const s = JSON.parse(l) as Side;
      if (want.has(s.key)) sides.set(s.key + ":" + s.g, s);
    }
  const outFile = CACHE + `mist-${slot}.jsonl`;
  const done = new Set(
    existsSync(outFile)
      ? readFileSync(outFile, "utf8")
          .split("\n")
          .filter(Boolean)
          .map((l) => {
            const o = JSON.parse(l) as { key: string; g: string };
            return o.key + ":" + o.g;
          })
      : [],
  );
  const maia = new HumanUciEngine(maiaProcess());
  if (!(await maia.init(180_000)))
    throw new Error(`Maia didn't load: ${maia.error}`);
  let n = 0;
  for (const j of judged) {
    const s = sides.get(j.key + ":" + j.g);
    if (!s || done.has(j.key + ":" + j.g)) continue;
    const fens = duelPositions(s.moves);
    const lv: Record<string, number[]> = {};
    for (const p of j.plies) {
      if (
        !p.m ||
        p.m.rank === 1 ||
        p.m.loss <= FAIRPLAY.deep.nearBestLoss ||
        p.m.loss <= FAIRPLAY.duel.goodLoss
      )
        continue;
      const row: number[] = [];
      for (const lvl of MISTAKE_LEVELS) {
        const b = await maia.candidates(fens[p.ply]!, lvl, null, {
          temperature: 0,
          topP: 1,
          multipv: 20,
        });
        row.push(r4(maiaChance(b?.moves ?? [], p.m.move, p.m.legal)));
      }
      lv[String(p.ply)] = row;
    }
    appendFileSync(outFile, JSON.stringify({ key: j.key, g: j.g, lv }) + "\n");
    if (++n % 50 === 0) console.log(`mistakes slot ${slot}: ${n} sides`);
  }
  maia.close();
  console.log(`mistakes slot ${slot} done: ${n} sides`);
  process.exit(0);
}

if (process.argv[1]?.endsWith("judge.ts")) {
  const cmd = process.argv[2];
  if (cmd === "select") select(process.argv[3] ?? "");
  else if (cmd === "extract") await extract(process.argv[3] ?? "");
  else if (cmd === "run")
    await run(Number(process.argv[3]), Number(process.argv[4]));
  else if (cmd === "mistakes")
    await mistakes(Number(process.argv[3]), Number(process.argv[4]));
  else if (cmd === "batch") await batch();
  else if (cmd === "shard") shard();
  else if (cmd === "merge") merge(process.argv[3] ?? ".");
  else console.log("select | extract | run <slot> <slots>");
}
