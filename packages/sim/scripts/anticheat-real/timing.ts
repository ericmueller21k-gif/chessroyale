/**
 * Time against quality, each player their own control (Fable's idea 1; common.ts): measured per player over their own moves, so a strong
 * or improving honest player doesn't look like a cheater. An honest person spends longest on the hardest positions and still errs there
 * more often, answers a recapture quickly and plays many moves at once; someone relaying an engine spends the time on the relay.
 *
 * `timingFeatures` reads one player's moves (the game's own numbers, or Lichess's evaluations); the script runs the study on Lichess's
 * evaluations for every labeled player, by speed, and writes `timing-lichess.json` for the report:
 *
 *   npx tsx packages/sim/scripts/anticheat-real/timing.ts
 */
import {
  createReadStream,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { createInterface } from "node:readline";
import { createGunzip } from "node:zlib";
import {
  CACHE,
  expectedOfCp,
  groupOf,
  speedOf,
  splitOf,
  type GameRec,
  type Group,
  type Speed,
} from "./common.ts";
import type { Label } from "./labels.ts";
import {
  auc,
  catchAt,
  logisticFit,
  mean,
  median,
  quantile,
  sd,
  spearman,
} from "./stats.ts";

/** One move as timing reads it: its think time (s), the clock before it (s), its loss (points of expected score, 0-100; null: not known), a recapture. */
export interface TMove {
  t: number;
  clock: number;
  loss: number | null;
  recap: boolean;
}

/** Moves read: with at least this much on the clock (s), by speed (time trouble is its own behavior). */
export const CALM: Record<Speed, number> = { bullet: 10, blitz: 20, rapid: 40 };
/** A good move: loses at most this many points. A slow move: this many seconds or more, by speed. */
const GOOD = 2;
const SLOW: Record<Speed, number> = { bullet: 4, blitz: 8, rapid: 20 };

export interface TimingFeatures {
  moves: number;
  scored: number;
  /** Accuracy: average loss and the share of good moves. */
  loss: number;
  good: number;
  /** Rank correlation of think time with loss (an honest player's is positive: long thinks end worse). */
  rho: number;
  /** Loss on their slowest quarter minus their quicker half; good share on the slowest quarter minus the quicker half. */
  longMinusShort: number;
  longGood: number;
  /** Good share among slow moves. */
  slowGood: number;
  /** Spread of think time over its mean; the share played in a second or less; a recapture's median time over the usual median. */
  cv: number;
  fast: number;
  recap: number;
}

export function timingFeatures(
  all: readonly TMove[],
  speed: Speed,
): TimingFeatures {
  const calm = all.filter(
    (m) => m.clock >= CALM[speed] && m.t >= 0 && m.t <= 300,
  );
  const f: TimingFeatures = {
    moves: calm.length,
    scored: 0,
    loss: NaN,
    good: NaN,
    rho: NaN,
    longMinusShort: NaN,
    longGood: NaN,
    slowGood: NaN,
    cv: NaN,
    fast: NaN,
    recap: NaN,
  };
  if (calm.length >= 60) {
    const t = calm.map((m) => m.t);
    f.cv = sd(t) / Math.max(0.1, mean(t));
    f.fast = t.filter((x) => x <= 1).length / t.length;
    const rc = calm.filter((m) => m.recap).map((m) => m.t);
    if (rc.length >= 6) f.recap = median(rc) / Math.max(1, median(t));
  }
  const sc = calm
    .filter((m): m is TMove & { loss: number } => m.loss !== null)
    .map((m) => ({ ...m, loss: Math.max(0, Math.min(60, m.loss)) }));
  f.scored = sc.length;
  if (sc.length >= 30) {
    f.loss = mean(sc.map((m) => m.loss));
    f.good = sc.filter((m) => m.loss <= GOOD).length / sc.length;
    f.rho = spearman(
      sc.map((m) => m.t),
      sc.map((m) => m.loss),
    );
    const q75 = quantile(
      sc.map((m) => m.t),
      0.75,
    );
    const q50 = quantile(
      sc.map((m) => m.t),
      0.5,
    );
    const hi = sc.filter((m) => m.t >= q75);
    const lo = sc.filter((m) => m.t <= q50);
    if (hi.length && lo.length) {
      f.longMinusShort =
        mean(hi.map((m) => m.loss)) - mean(lo.map((m) => m.loss));
      f.longGood =
        hi.filter((m) => m.loss <= GOOD).length / hi.length -
        lo.filter((m) => m.loss <= GOOD).length / lo.length;
    }
    const slow = sc.filter((m) => m.t >= SLOW[speed]);
    if (slow.length >= 8)
      f.slowGood = slow.filter((m) => m.loss <= GOOD).length / slow.length;
  }
  return f;
}

/**
 * The parts of the timing score, each pointed so that higher reads more like an engine's relay: long thinks no worse than quick ones
 * (−rho, −longMinusShort, +longGood, +slowGood), few instant moves (−fast), recaptures no quicker (+recap), even pacing (−cv).
 */
export const TIMING_PARTS: [keyof TimingFeatures, 1 | -1][] = [
  ["rho", -1],
  ["longMinusShort", -1],
  ["longGood", 1],
  ["slowGood", 1],
  ["fast", -1],
  ["recap", 1],
  ["cv", -1],
];

/** Only the parts that set time against quality (Dec 2, real games: pacing alone, instant moves and recaptures, barely separates in 2026). */
export const QUALITY_PARTS: [keyof TimingFeatures, 1 | -1][] =
  TIMING_PARTS.filter(
    ([k]) =>
      k === "rho" ||
      k === "longMinusShort" ||
      k === "longGood" ||
      k === "slowGood",
  );

/** A player's moves from Lichess's data: their plies from move 9 on, with Lichess's evaluations where the game has them. */
export function lichessMoves(r: GameRec, side: 0 | 1): TMove[] {
  const san = r[11].split(" ");
  const clk = r[12];
  const ev = r[13];
  const [base, inc] = r[2].split("+").map(Number) as [number, number];
  const out: TMove[] = [];
  const dest = (m: string) => m.replace(/[+#]|=[QRBN]/g, "").slice(-2);
  for (let i = 16; i < san.length; i++) {
    if (i % 2 !== side) continue;
    const before = i >= 2 ? clk[i - 2]! : base;
    const t = before - clk[i]! + inc;
    let loss: number | null = null;
    if (ev && ev[i] !== null && ev[i - 1] !== null && ev[i - 1] !== undefined) {
      const wb = expectedOfCp(ev[i - 1]!);
      const wa = expectedOfCp(ev[i]!);
      loss = 100 * (side === 0 ? wb - wa : wa - wb);
    }
    const recap =
      san[i]!.includes("x") &&
      san[i - 1]!.includes("x") &&
      dest(san[i]!) === dest(san[i - 1]!);
    out.push({ t, clock: before, loss, recap });
  }
  return out;
}

interface Row {
  key: string;
  group: Group;
  split: 0 | 1;
  speed: Speed;
  rating: number;
  title: string;
  f: TimingFeatures;
}

async function main(): Promise<void> {
  const labels = JSON.parse(
    readFileSync(CACHE + "labels.json", "utf8"),
  ) as Record<string, Label>;
  const GAMES_EACH = Number(process.env.TIMING_GAMES ?? 40);
  const acc = new Map<
    string,
    { moves: TMove[]; games: number; ratings: number[]; title: string }
  >();
  const files = readdirSync(CACHE)
    .filter((f) => /^games-\d+\.jsonl\.gz$/.test(f))
    .sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]))
    .slice(0, Number(process.env.TIMING_FILES ?? 1e9));
  for (const file of files) {
    const rl = createInterface({
      input: createReadStream(CACHE + file).pipe(createGunzip()),
      crlfDelay: Infinity,
    });
    for await (const line of rl) {
      if (!line) continue;
      const r = JSON.parse(line) as GameRec;
      const speed = speedOf(r[2]);
      if (!speed) continue;
      for (const side of [0, 1] as const) {
        const key = (side === 0 ? r[3] : r[4]).toLowerCase();
        if (!groupOf(labels[key])) continue;
        const k = key + "|" + speed;
        let a = acc.get(k);
        if (!a)
          acc.set(
            k,
            (a = {
              moves: [],
              games: 0,
              ratings: [],
              title: side === 0 ? r[7] : r[8],
            }),
          );
        if (a.games >= GAMES_EACH) continue;
        a.games++;
        a.ratings.push(side === 0 ? r[5] : r[6]);
        for (const m of lichessMoves(r, side)) a.moves.push(m);
      }
    }
  }
  const rows: Row[] = [];
  for (const [k, a] of acc) {
    const [key, speed] = k.split("|") as [string, Speed];
    rows.push({
      key,
      group: groupOf(labels[key])!,
      split: splitOf(key),
      speed,
      rating: median(a.ratings),
      title: a.title || labels[key]!.title,
      f: timingFeatures(a.moves, speed),
    });
  }
  const result: Record<string, unknown> = {};
  for (const speed of ["bullet", "blitz", "rapid"] as const) {
    const R = rows.filter((r) => r.speed === speed && r.f.moves >= 60);
    const res: Record<string, unknown> = {
      players: {
        clean: R.filter((r) => r.group === "clean").length,
        gone: R.filter((r) => r.group === "gone").length,
        marked: R.filter((r) => r.group === "marked").length,
        withEval: R.filter((r) => Number.isFinite(r.f.loss)).length,
      },
    };
    for (const target of ["gone", "marked"] as const) {
      const S = R.filter((r) => r.group === "clean" || r.group === target);
      const y = S.map((r) => r.group === target);
      const feats: Record<string, unknown> = {};
      for (const k of [
        "loss",
        "good",
        ...TIMING_PARTS.map(([k]) => k),
      ] as (keyof TimingFeatures)[]) {
        const x = S.map((r) => r.f[k]);
        const sign =
          k === "loss" ? -1 : (TIMING_PARTS.find(([p]) => p === k)?.[1] ?? 1);
        const a = auc(
          x.map((v) => sign * v),
          y,
        );
        feats[k] = {
          auc: a.auc,
          n: a.n,
          medTarget: median(x.filter((_, i) => y[i])),
          medClean: median(x.filter((_, i) => !y[i])),
        };
      }
      // Within strata of the same accuracy (fifths) and rating (thirds): is timing more than accuracy counted twice?
      const ok = S.map((r) => Number.isFinite(r.f.loss));
      const lq = [0.2, 0.4, 0.6, 0.8].map((q) =>
        quantile(
          S.filter((_, i) => ok[i]).map((r) => r.f.loss),
          q,
        ),
      );
      const rq = [1 / 3, 2 / 3].map((q) =>
        quantile(
          S.filter((_, i) => ok[i]).map((r) => r.rating),
          q,
        ),
      );
      const lb = S.map((r) => lq.filter((b) => r.f.loss > b).length);
      const rb = S.map((r) => rq.filter((b) => r.rating > b).length);
      const strata: Record<string, number> = {};
      for (const [k, sign] of TIMING_PARTS) {
        let tot = 0;
        let w = 0;
        for (let a = 0; a < 5; a++)
          for (let b = 0; b < 3; b++) {
            const idx = S.map((_, i) => i).filter(
              (i) => ok[i] && lb[i] === a && rb[i] === b,
            );
            const r = auc(
              idx.map((i) => sign * S[i]!.f[k]),
              idx.map((i) => y[i]!),
            );
            if (Number.isFinite(r.auc)) {
              tot += r.auc * r.n;
              w += r.n;
            }
          }
        strata[k] = w ? tot / w : NaN;
      }
      // One small score: fitted on the fit half, read on the held-out half (missing parts at the clean players' median).
      const scores: Record<string, unknown> = {};
      const sets: Record<string, [keyof TimingFeatures, number][]> = {
        accuracy: [["loss", -1]],
        timing: TIMING_PARTS,
        "timing + accuracy": [["loss", -1], ...TIMING_PARTS],
        "time against quality": QUALITY_PARTS,
        "time against quality + accuracy": [["loss", -1], ...QUALITY_PARTS],
      };
      for (const [name, parts] of Object.entries(sets)) {
        const med = parts.map(([k]) =>
          median(
            S.filter((r, i) => !y[i] && Number.isFinite(r.f[k])).map(
              (r) => r.f[k],
            ),
          ),
        );
        const X = S.map((r) =>
          parts.map(([k], j) => (Number.isFinite(r.f[k]) ? r.f[k] : med[j]!)),
        );
        const need = S.map(
          (r) => Number.isFinite(r.f.loss) || name === "timing",
        );
        const fitI = S.map((_, i) => i).filter(
          (i) => S[i]!.split === 0 && need[i],
        );
        const outI = S.map((_, i) => i).filter(
          (i) => S[i]!.split === 1 && need[i],
        );
        if (
          fitI.filter((i) => y[i]).length < 10 ||
          outI.filter((i) => y[i]).length < 10
        ) {
          scores[name] = null;
          continue;
        }
        const model = logisticFit(
          fitI.map((i) => X[i]!),
          fitI.map((i) => y[i]!),
        );
        const s = outI.map((i) => model.score(X[i]!));
        const yy = outI.map((i) => y[i]!);
        scores[name] = {
          auc: auc(s, yy).auc,
          at1: catchAt(s, yy, 0.01).caught,
          at05: catchAt(s, yy, 0.005).caught,
          held: {
            clean: yy.filter((v) => !v).length,
            target: yy.filter(Boolean).length,
          },
          w: model.w,
        };
      }
      res[target] = { feats, strata, scores };
    }
    result[speed] = res;
  }
  writeFileSync(CACHE + "timing-lichess.json", JSON.stringify(result, null, 1));
  console.log(
    JSON.stringify(
      result,
      (k, v) => (typeof v === "number" ? Math.round(v * 1000) / 1000 : v),
      1,
    ).slice(0, 6000),
  );
}

if (process.argv[1]?.endsWith("timing.ts")) await main();
