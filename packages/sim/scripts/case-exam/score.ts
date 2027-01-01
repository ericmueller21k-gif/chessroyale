/**
 * The exam's marks: a program's answers beside today's rules on the same players. Rates are counts with exact 95% limits; a gain in catch
 * is paired, its range from drawing the honest players the engine users were made from again and again (one person's games make many).
 */
import { mulberry32 } from "@chessroyale/core";

export const GAMES = [30, 60, 90] as const;
export type Upto = (typeof GAMES)[number];
export interface Reading {
  flag: boolean;
  /** The chance they used an engine (a program's; today's rules give none), and whether it says enough to tell. */
  engine?: number;
  enough?: boolean;
}
export interface Sitter {
  p: number;
  /** The honest player their games are (an engine user's: were). */
  base: number;
  kind: string | null;
  rating: number;
  speed: string;
  tags: string[];
  /** How many of the month's players a random one stands for (0: an extra, in its own rows only). */
  weight: number;
  /** After their first 30, 60 and 90 games (missing: fewer games than that). */
  at: Partial<Record<Upto, { today: Reading; reader: Reading }>>;
}

/** The exact 95% upper limit (one-sided) of a rate with `k` of `n` seen. */
export function upper95(k: number, n: number): number {
  if (k >= n) return 1;
  let [lo, hi] = [0, 1];
  for (let i = 0; i < 60; i++) {
    const p = (lo + hi) / 2;
    let [term, sum] = [Math.exp(n * Math.log1p(-p)), 0];
    for (let j = 0; j <= k; j++) {
      sum += term;
      term *= (((n - j) / (j + 1)) * p) / (1 - p);
    }
    if (sum > 0.05) lo = p;
    else hi = p;
  }
  return lo;
}

type Who = "today" | "reader";
const caught = (s: Sitter, g: Upto, who: Who) => (s.at[g]![who].flag && s.at[g]![who].enough !== false ? 1 : 0);

export interface Honest {
  n: number;
  today: number;
  reader: number;
  upper: number;
  /** Per 1,000 of the month's players (the random draw, weighted). */
  weighted: Record<Who, number>;
}
export function honest(all: readonly Sitter[], g: Upto): Honest {
  const s = all.filter((x) => x.kind === null && x.at[g]);
  const sum = (who: Who) => s.reduce((t, x) => t + (x.at[g]![who].flag ? 1 : 0), 0);
  const w = s.reduce((t, x) => t + x.weight, 0);
  const per = (who: Who) => (w ? (1000 * s.reduce((t, x) => t + (x.at[g]![who].flag ? x.weight : 0), 0)) / w : 0);
  return { n: s.length, today: sum("today"), reader: sum("reader"), upper: upper95(sum("reader"), s.length), weighted: { today: per("today"), reader: per("reader") } };
}

export interface Gain {
  n: number;
  today: number;
  reader: number;
  gain: number;
  low: number;
  high: number;
}
/** The catch over these engine users, each kind counting the same, and the reader's gain over today's with its 95% range. */
export function gain(all: readonly Sitter[], g: Upto, draws = 1000, seed = 1): Gain {
  const s = all.filter((x) => x.kind !== null && x.at[g]);
  const size = new Map<string, number>();
  for (const x of s) size.set(x.kind!, (size.get(x.kind!) ?? 0) + 1);
  const people = new Map<number, [w: number, today: number, reader: number]>();
  for (const x of s) {
    const w = 1 / (size.get(x.kind!)! * size.size);
    const p = people.get(x.base) ?? [0, 0, 0];
    people.set(x.base, [p[0] + w, p[1] + w * caught(x, g, "today"), p[2] + w * caught(x, g, "reader")]);
  }
  const rows = [...people.values()];
  const read = (pick: (i: number) => number) => {
    let [w, a, b] = [0, 0, 0];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[pick(i)]!;
      w += r[0];
      a += r[1];
      b += r[2];
    }
    return w ? [a / w, b / w] : [0, 0];
  };
  const [today, reader] = read((i) => i) as [number, number];
  const rnd = mulberry32(seed);
  const spread = Array.from({ length: draws }, () => read(() => Math.floor(rnd() * rows.length)))
    .map(([a, b]) => b! - a!)
    .sort((a, b) => a - b);
  return { n: s.length, today, reader, gain: reader - today, low: spread[Math.floor(0.025 * draws)]!, high: spread[Math.ceil(0.975 * draws) - 1]! };
}

/** Of the players a program calls `from` to `to` likely, the share who are engine users, in a crowd with `share` of them (each kind alike). */
export function calibrated(all: readonly Sitter[], g: Upto, share: number, from: number, to: number): { called: number; true: number; honest: number; users: number } {
  const size = new Map<string, number>();
  let people = 0;
  for (const x of all) if (x.at[g]) x.kind === null ? (people += x.weight) : size.set(x.kind, (size.get(x.kind) ?? 0) + 1);
  let [h, u, hn, un, said] = [0, 0, 0, 0, 0];
  for (const x of all) {
    const r = x.at[g]?.reader;
    if (!r || r.enough === false || r.engine === undefined || r.engine < from || r.engine >= to) continue;
    const w = x.kind === null ? ((1 - share) * x.weight) / people : share / (size.get(x.kind)! * size.size);
    said += w * r.engine;
    if (x.kind === null) [h, hn] = [h + w, hn + 1];
    else [u, un] = [u + w, un + 1];
  }
  return { called: h + u ? said / (h + u) : NaN, true: h + u ? u / (h + u) : NaN, honest: hn, users: un };
}

/** What the director set (Dec 31): each mark, whether it's met, and the numbers behind it. */
export interface Marks {
  /** Kinds only the exam has, the spikes (Eric's), and the kinds shown that count neither way. */
  kept: readonly string[];
  spikes: readonly string[];
  light: readonly string[];
  /** The rows that may each have one more flagged than today's at most. */
  rows: readonly string[];
}
export const MOST: Record<Upto, number> = { 30: 0.005, 60: 0.012, 90: 0.015 };

/** Every kind's own row: how many engine users, from how many people's games, and the catch after 30, 60 and 90 games. */
export function rows(all: readonly Sitter[], m: Pick<Marks, "light">): string[] {
  const pct = (x: number) => `${(100 * x).toFixed(0)}`;
  return [...new Set(all.flatMap((x) => (x.kind === null ? [] : [x.kind])))].sort().map((kind) => {
    const s = all.filter((x) => x.kind === kind);
    const at = GAMES.map((g) => {
      const c = gain(s, g, 1);
      return c.n ? `${g} games ${pct(c.today)} to ${pct(c.reader)}% of ${c.n}` : `${g} games nobody`;
    });
    return `${kind}${m.light.includes(kind) ? " (counts neither way)" : ""}: ${s.length} engine users from ${new Set(s.map((x) => x.base)).size} people; ${at.join(", ")}`;
  });
}

export function marks(all: readonly Sitter[], m: Marks): { mark: string; met: boolean; seen: string }[] {
  const out: { mark: string; met: boolean; seen: string }[] = [];
  const add = (mark: string, met: boolean, seen: string) => void out.push({ mark, met, seen });
  const pts = (x: number) => (100 * x).toFixed(0);
  // (The random draw alone: the extras have their own rows.)
  const drawn = all.filter((x) => (x.kind !== null ? !m.light.includes(x.kind) : x.weight > 0));
  for (const g of GAMES) {
    const h = honest(drawn, g);
    if (!h.n) add(`honest, ${g} games`, false, "nobody with that many games");
    else add(`honest, ${g} games`, h.reader <= h.today + 1 && h.upper < MOST[g], `${h.reader} of ${h.n} (today's ${h.today}), at most ${(1000 * h.upper).toFixed(1)} per 1,000`);
  }
  for (const row of m.rows) {
    const h = honest(all.filter((x) => x.kind === null && x.tags.includes(row)), 30);
    add(`honest, ${row}`, h.n > 0 && h.reader <= h.today + 1, `${h.reader} of ${h.n} (today's ${h.today})`);
  }
  const users = all.filter((x) => x.kind !== null && !m.light.includes(x.kind));
  const open = gain(users.filter((x) => !m.kept.includes(x.kind!)), 30);
  add("catch, open kinds", open.gain >= 0.1 && open.low > 0, `${pts(open.today)} to ${pts(open.reader)}%, gain ${pts(open.gain)} (${pts(open.low)} to ${pts(open.high)})`);
  const kept = gain(users.filter((x) => m.kept.includes(x.kind!)), 30);
  add("catch, kept-back kinds", kept.n > 0 && kept.gain >= open.gain / 2, `${pts(kept.today)} to ${pts(kept.reader)}%, gain ${pts(kept.gain)}`);
  for (const k of m.spikes) {
    const s = gain(users.filter((x) => x.kind === k), 30);
    add(`catch, ${k}`, s.gain >= 0.25, `${pts(s.today)} to ${pts(s.reader)}%, gain ${pts(s.gain)} (${pts(s.low)} to ${pts(s.high)})`);
  }
  const worse = [...new Set(users.map((x) => x.kind!))].map((k) => [k, gain(users.filter((x) => x.kind === k), 30)] as const).filter(([, x]) => x.gain < -0.05 && x.high < 0);
  add("no kind clearly worse", !worse.length, worse.map(([k, x]) => `${k}: ${pts(x.gain)}`).join("; ") || "none");
  for (const share of [0.01, 0.05, 0.2]) {
    const c = calibrated(drawn, 30, share, 0.85, 0.95);
    add(`called about 90%, ${100 * share}% engine users`, c.true >= 0.85 && c.true <= 0.95, `${pts(c.true)}% are (${c.honest} honest, ${c.users} engine users called so)`);
  }
  return out;
}
