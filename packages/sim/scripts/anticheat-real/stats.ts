/** Small statistics for the real-games pipeline (common.ts): ranks, AUC, Spearman, percentiles, a logistic fit. */

export const mean = (x: readonly number[]): number =>
  x.length ? x.reduce((a, b) => a + b, 0) / x.length : NaN;
export function sd(x: readonly number[]): number {
  if (x.length < 2) return NaN;
  const m = mean(x);
  return Math.sqrt(x.reduce((t, v) => t + (v - m) ** 2, 0) / (x.length - 1));
}
export function quantile(x: readonly number[], q: number): number {
  const s = x.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (!s.length) return NaN;
  const i = (s.length - 1) * q;
  const lo = Math.floor(i);
  const hi = Math.ceil(i);
  return s[lo]! + (s[hi]! - s[lo]!) * (i - lo);
}
export const median = (x: readonly number[]): number => quantile(x, 0.5);

/** Average ranks (1-based), ties shared. */
export function ranks(x: readonly number[]): number[] {
  const idx = x.map((v, i) => [v, i] as const).sort((a, b) => a[0] - b[0]);
  const r = new Array<number>(x.length);
  for (let i = 0; i < idx.length; ) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1]![0] === idx[i]![0]) j++;
    for (let k = i; k <= j; k++) r[idx[k]![1]] = (i + j) / 2 + 1;
    i = j + 1;
  }
  return r;
}

/** Spearman's rank correlation (NaN with fewer than 3 pairs or no spread). */
export function spearman(x: readonly number[], y: readonly number[]): number {
  if (x.length < 3) return NaN;
  const rx = ranks(x);
  const ry = ranks(y);
  const mx = mean(rx);
  const my = mean(ry);
  let n = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < rx.length; i++) {
    n += (rx[i]! - mx) * (ry[i]! - my);
    dx += (rx[i]! - mx) ** 2;
    dy += (ry[i]! - my) ** 2;
  }
  return dx && dy ? n / Math.sqrt(dx * dy) : NaN;
}

/** How well a score separates the positives (higher) from the rest: the chance a random positive scores above a random negative. */
export function auc(
  score: readonly number[],
  pos: readonly boolean[],
): { auc: number; n: number } {
  const s: number[] = [];
  const y: boolean[] = [];
  score.forEach((v, i) => {
    if (Number.isFinite(v)) {
      s.push(v);
      y.push(pos[i]!);
    }
  });
  const np = y.filter(Boolean).length;
  const nn = y.length - np;
  if (np < 3 || nn < 3) return { auc: NaN, n: np };
  const r = ranks(s);
  let sum = 0;
  r.forEach((v, i) => {
    if (y[i]) sum += v;
  });
  return { auc: (sum - (np * (np + 1)) / 2) / (np * nn), n: np };
}

/** The share of positives over the bar that `fpr` of the negatives cross (the bar: the negatives' 1 − fpr quantile). */
export function catchAt(
  score: readonly number[],
  pos: readonly boolean[],
  fpr: number,
): { bar: number; caught: number } {
  const neg = score.filter((v, i) => !pos[i] && Number.isFinite(v));
  const p = score.filter((v, i) => pos[i] && Number.isFinite(v));
  const bar = quantile(neg, 1 - fpr);
  return {
    bar,
    caught: p.length ? p.filter((v) => v > bar).length / p.length : NaN,
  };
}

/** A logistic fit (Newton's method, a small ridge), on standardized features; returns a scorer for raw features. */
export function logisticFit(
  X: readonly number[][],
  y: readonly boolean[],
  ridge = 1e-3,
): {
  w: number[];
  score: (x: readonly number[]) => number;
  mu: number[];
  sigma: number[];
} {
  const k = X[0]!.length;
  const mu = Array.from({ length: k }, (_, j) => mean(X.map((r) => r[j]!)));
  const sigma = Array.from(
    { length: k },
    (_, j) => sd(X.map((r) => r[j]!)) || 1,
  );
  const Z = X.map((r) => [1, ...r.map((v, j) => (v - mu[j]!) / sigma[j]!)]);
  let w = new Array<number>(k + 1).fill(0);
  for (let it = 0; it < 50; it++) {
    const g = new Array<number>(k + 1).fill(0);
    const H = Array.from({ length: k + 1 }, () =>
      new Array<number>(k + 1).fill(0),
    );
    Z.forEach((z, i) => {
      const p = 1 / (1 + Math.exp(-z.reduce((t, v, j) => t + v * w[j]!, 0)));
      const e = (y[i] ? 1 : 0) - p;
      for (let a = 0; a <= k; a++) {
        g[a]! += e * z[a]!;
        for (let b = 0; b <= k; b++) H[a]![b]! += p * (1 - p) * z[a]! * z[b]!;
      }
    });
    for (let a = 1; a <= k; a++) {
      g[a]! -= ridge * Z.length * w[a]!;
      H[a]![a]! += ridge * Z.length;
    }
    const step = solve(H, g);
    w = w.map((v, j) => v + step[j]!);
    if (Math.max(...step.map(Math.abs)) < 1e-8) break;
  }
  return {
    w,
    mu,
    sigma,
    score: (x) =>
      w[0]! +
      x.reduce((t, v, j) => t + w[j + 1]! * ((v - mu[j]!) / sigma[j]!), 0),
  };
}

function solve(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((r, i) => [...r, b[i]!]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++)
      if (Math.abs(M[r]![c]!) > Math.abs(M[p]![c]!)) p = r;
    [M[c], M[p]] = [M[p]!, M[c]!];
    const d = M[c]![c]! || 1e-12;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r]![c]! / d;
      for (let j = c; j <= n; j++) M[r]![j]! -= f * M[c]![j]!;
    }
  }
  return M.map((r, i) => r[n]! / (r[i]! || 1e-12));
}

/** A rate per 1,000 with Wilson's 95% interval. */
export function per1000(k: number, n: number): string {
  if (!n) return "–";
  const z = 1.96;
  const p = k / n;
  const den = 1 + (z * z) / n;
  const c = (p + (z * z) / (2 * n)) / den;
  const h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / den;
  const f = (x: number) => (1000 * x).toFixed(x < 0.01 ? 1 : 0);
  return `${f(p)} (${f(Math.max(0, c - h))}–${f(Math.min(1, c + h))})`;
}
export const pct = (x: number, d = 0): string =>
  Number.isFinite(x) ? `${(100 * x).toFixed(d)}%` : "–";
export const f2 = (x: number): string =>
  Number.isFinite(x) ? x.toFixed(2) : "–";
