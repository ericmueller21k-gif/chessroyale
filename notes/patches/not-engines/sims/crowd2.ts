// 50 v 50: (a) one-sided pairs over 30 days, z of placement ahead/behind against the mode's expected score; (b) RP counted in full only from F others.
import { MODE_RANKS as MR, lastPlaceRule, modeExpected, modeMatch, modeRankSettings, modeRatingNow, type ModeRecord } from "../../../../packages/core/src/index.ts";
const DAY = 86_400_000, m = MR.crowd, s = modeRankSettings("crowd", m);
const lad = (r: number) => Math.max(0, Math.round((r - 800) / (1600 / 2800)));
const [what, luck0, start] = process.argv.slice(2) as [string, string, string];
const luck = Number(luck0); // the true luck: 9 (as the mode reads it) or 2.5 (real people's gaps show 4 times more)
let seed = 9; const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0), (seed + 0.5) / 4294967296);
const norm = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
function run(honest: number, helpers: number, perDay: number, F: number, thrown = 1, days = 30) {
  const N = honest + helpers + (helpers ? 1 : 0), h1 = helpers + (helpers ? 1 : 0);
  const skill = Array.from({ length: N }, (_, i) => (i < h1 ? 1500 : Math.max(800, Math.min(2400, 1500 + 350 * norm()))));
  const r0 = skill.map((x) => (start === "settled" ? x : 1500));
  let recs: ModeRecord[] = r0.map((r) => ({ rating: r, rd: start === "settled" ? 60 : 350, games: 100, wins: 0, ladder: lad(r), peak: 0, lastAt: 0 }));
  const l0 = recs.map((r) => r.ladder!);
  const sc = new Float64Array(N * N), ex = new Float64Array(N * N), va = new Float64Array(N * N);
  let moved = 0, cnt = 0;
  for (let d = 0; d < days; d++) for (let g = 0; g < perDay; g++) {
    const now = d * DAY + g * 900_000 + 1000, scale = (400 * luck) / Math.LN10;
    const perf = skill.map((x, i) => (i > 0 && i <= helpers && rnd() < thrown ? -1e9 + rnd() : x - scale * Math.log(-Math.log(rnd()))));
    const order = perf.map((_, i) => i).sort((a, b) => perf[b]! - perf[a]!); const place = new Array<number>(N); order.forEach((i, k) => (place[i] = k + 1));
    const last = lastPlaceRule(place.map((q) => ({ place: q, stayed: true })));
    const now_ = recs.map((r) => modeRatingNow(r, now, s));
    recs = recs.map((me, i) => {
      const field = [];
      for (let j = 0; j < N; j++) if (j !== i) {
        const score = place[i]! < place[j]! ? 1 : 0, e = modeExpected(now_[i]!, now_[j]!, m.spread), k = i * N + j;
        sc[k]! += score; ex[k]! += e; va[k]! += e * (1 - e);
        field.push({ rating: now_[j]!, score });
      }
      const done = modeMatch(me, field, { first: place[i] === 1, last: last(place[i]!) }, now, "crowd", { m, s })!;
      const pts = Math.round((done.change.points ?? 0) * (Math.min(1, field.length / F) / Math.min(1, field.length / m.fullField)));
      if (i >= h1) { moved += Math.abs(pts); cnt++; }
      return { ...done.next, ladder: Math.max(0, me.ladder! + pts) };
    });
  }
  const z = (i: number, j: number) => (sc[i * N + j]! - ex[i * N + j]!) / Math.sqrt(va[i * N + j]!);
  return { gain: recs[0]!.ladder! - l0[0]!, z, N, moved: moved / Math.max(1, cnt), h1 };
}
const med = (x: number[]) => [...x].sort((a, b) => a - b)[x.length >> 1]!;
if (what === "signal") {
  for (const n of [2, 5, 10, 30]) for (const perDay of [3, 8]) {
    const reps = Math.ceil(600 / n), flags = [0, 0, 0]; let people = 0;
    for (let r = 0; r < reps; r++) { const x = run(n, 0, perDay, 2); for (let i = 0; i < n; i++) { people++; let best = -9; for (let j = 0; j < n; j++) if (j !== i) best = Math.max(best, x.z(i, j)); [4, 5, 6].forEach((b, k) => { if (best >= b) flags[k]!++; }); } }
    console.log(`honest, luck ${luck}, ${start}: ${n} regulars, ${perDay} a day | people flagged at z 4 / 5 / 6: ${flags.map((f) => ((100 * f) / people).toFixed(1) + "%").join(" / ")}`);
  }
  for (const [h, o] of [[1, 0], [3, 10], [7, 40]] as const) for (const perDay of [3, 8]) for (const t of [1, 0.7]) {
    const zs = Array.from({ length: 40 }, () => { const x = run(o, h, perDay, 2, t); return Math.max(...Array.from({ length: h }, (_, k) => x.z(0, k + 1))); });
    console.log(`ring, luck ${luck}, ${start}: ${h} helper(s), ${o} others, ${perDay} a day, thrown ${t * 100}% | flagged at z 4 / 5 / 6: ${[4, 5, 6].map((b) => Math.round((100 * zs.filter((z) => z >= b).length) / zs.length) + "%").join(" / ")}, median ${med(zs).toFixed(1)}`);
  }
} else {
  for (const F of [2, 5, 10, 20]) {
    const ring = ([[1, 0], [3, 0], [7, 0], [3, 10], [7, 40]] as const).map(([h, o]) => `${h}+${o}: ${med(Array.from({ length: 15 }, () => run(o, h, 8, F).gain))}`);
    const hon = [2, 5, 10, 30].map((n) => `${n}: ${(Array.from({ length: 15 }, () => run(n, 0, 8, F).moved).reduce((a, b) => a + b, 0) / 15).toFixed(1)}`);
    console.log(`counts in full from ${F} others, luck ${luck} | ring gain in 30 days at 8 a day (helpers+others) ${ring.join(", ")} | honest rank points moved a match, by people in it ${hon.join(", ")}`);
  }
}
