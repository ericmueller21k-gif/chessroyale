/** What spikes-moves.ts and spikes-low.ts share: a person's games as numbers, added up over games in a row, and the bar honest people set. */
export const WINDOW = 40;
export const mean = (v: readonly number[]) => v.reduce((t, x) => t + x, 0) / Math.max(1, v.length);
/** The value a share `q` of them is under. */
export const at = (v: readonly number[], q: number) => [...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(q * v.length))]!;
export const pc = (v: number) => `${(100 * v).toFixed(v && v < 0.0995 ? 1 : 0)}%`;
/** spikes-read.ts `steady`: a person's games moved toward everybody's average by the share of their own average that is luck. One stream. */
export function steady(v: number[][], tries: number): { games: number[][]; by: number[] } {
  if (process.env.RAW) return { games: v, by: v.map(() => 0) };
  const means = v.map(mean);
  const middle = mean(means);
  const within = mean(v.map((x, i) => x.reduce((t, y) => t + (y - means[i]!) ** 2, 0) / Math.max(1, x.length - 1)));
  const luck = v.map((x) => (tries * within) / x.length);
  const between = Math.max(0, mean(means.map((m) => (m - middle) ** 2)) - mean(luck));
  const by = means.map((m, i) => -(1 - Math.sqrt(between / (between + luck[i]! || 1))) * (m - middle));
  return { games: v.map((x, i) => x.map((y) => y + by[i]!)), by };
}
export const steadied = (v: number[][][], tries: number) => { const s = v[0]!.map((_, k) => steady(v.map((p) => p[k]!), tries)); return { games: v.map((_, i) => s.map((x) => x.games[i]!)), by: v.map((_, i) => s.map((x) => x.by[i]!)) }; };
/** The most any row of up to WINDOW games adds up to (the best stream's, less what having several is worth); `bar`: the game it's first past. */
export function run(streams: readonly number[][], picks: Uint16Array, bar = Infinity): { top: number; first: number } {
  let [top, first] = [-Infinity, 999];
  const fee = Math.log(streams.length);
  for (const v of streams) {
    const upTo = new Float64Array(picks.length + 1);
    const low: number[] = [];
    let head = 0;
    for (let i = 0; i < picks.length; i++) {
      upTo[i + 1] = upTo[i]! + v[picks[i]!]!;
      while (low.length > head && upTo[low.at(-1)!]! >= upTo[i]!) low.pop();
      low.push(i);
      if (low[head]! < i + 1 - WINDOW) head++;
      const s = upTo[i + 1]! - upTo[low[head]!]! - fee;
      if (s > top) top = s;
      if (s >= bar) { first = Math.min(first, i + 1); break; }
    }
  }
  return { top, first };
}
/** The value this share of careers passes: the top 2 in 100 carried on as an exponential. */
export function barAt(tops: readonly number[], share: number): number {
  const s = [...tops].sort((a, b) => b - a);
  const k = Math.max(5, Math.round(s.length / 50));
  return share >= k / s.length ? s[Math.round(share * s.length)]! : s[k]! + mean(s.slice(0, k).map((x) => x - s[k]!)) * Math.log(k / s.length / share);
}
