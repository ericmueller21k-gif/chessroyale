// 50 v 50's rank counted only with X real people or more in the match: what a ring still gains (honest others fill up to X when the ring is smaller).
import { MODE_RANKS as MR, lastPlaceRule, modeMatch, modeRankSettings, modeRatingNow, type ModeRecord } from "../../../../packages/core/src/index.ts";
const m = MR.crowd, s = modeRankSettings("crowd", m), luck = Number(process.argv[2]), scale = (400 * luck) / Math.LN10;
let seed = 21; const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0), (seed + 0.5) / 4294967296);
const norm = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
function gain(k: number, o: number, matches = 240) {
  const N = 1 + k + o; let r: ModeRecord[] = Array.from({ length: 1 + k }, () => ({ rating: 1500, rd: 60, games: 100, wins: 0, ladder: 1225, peak: 0, lastAt: 0 }));
  for (let g = 0; g < matches; g++) {
    const now = Math.floor(g / 8) * 86_400_000 + (g % 8) * 900_000 + 1000;
    const hon = Array.from({ length: o }, () => Math.max(800, Math.min(2400, 1500 + 350 * norm()))); const skill = [1500, ...Array(k).fill(-1e9), ...hon] as number[];
    const perf = skill.map((x) => x - scale * Math.log(-Math.log(rnd()))); const place = perf.map((x) => 1 + perf.filter((y) => y > x).length);
    const last = lastPlaceRule(place.map((q) => ({ place: q, stayed: true })));
    const at = [...r.map((x) => modeRatingNow(x, now, s)), ...hon.map((x) => ({ rating: x, rd: 60 }))];
    r = r.map((me, i) => modeMatch(me, at.flatMap((rating, j) => (j === i ? [] : [{ rating, score: place[i]! < place[j]! ? 1 : 0 }])), { first: place[i] === 1, last: last(place[i]!) }, now, "crowd", { m, s })!.next);
  }
  return r[0]!.ladder! - 1225;
}
const med = (x: number[]) => [...x].sort((a, b) => a - b)[x.length >> 1]!;
for (const X of [2, 5, 10, 20, 30]) console.log(`luck ${luck} | ${X} real people or more | ` + [0, 1, 3, 7, 14].map((k) => { const o = Math.max(0, X - 1 - k, k ? 0 : 1); return `${k} helpers + ${o} others: ${med(Array.from({ length: 21 }, () => gain(k, o)))}`; }).join("; "));
