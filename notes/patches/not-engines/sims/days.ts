// 50 v 50: at most `cap` net rank points in 24 hours from all matches with fewer than `few` real opponents (the shape of newAccounts.pointsPerDay).
import { MODE_RANKS as MR, lastPlaceRule, modeMatch, modeRankSettings, modeRatingNow, type ModeRecord } from "../../../../packages/core/src/index.ts";
const DAY = 86_400_000, m = MR.crowd, s = modeRankSettings("crowd", m), few = 10;
const lad = (r: number) => Math.max(0, Math.round((r - 800) / (1600 / 2800)));
const [cap0, luck0] = process.argv.slice(2) as [string, string]; const cap = Number(cap0), luck = Number(luck0);
let seed = 9; const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0), (seed + 0.5) / 4294967296);
const norm = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
function run(honest: number, helpers: number, perDay: number, low: number, days = 30) {
  const h1 = helpers + (helpers ? 1 : 0), N = honest + h1;
  const skill = Array.from({ length: N }, (_, i) => (i < h1 ? 1500 : Math.max(800, Math.min(2400, 1500 + 350 * norm()))));
  // (`low`: honest players start this much under their strength, as after a break, so they have a real climb to make.)
  let recs: ModeRecord[] = skill.map((x, i) => ({ rating: x - (i < h1 ? 0 : low), rd: low && i >= h1 ? 200 : 60, games: 100, wins: 0, ladder: lad(x - (i < h1 ? 0 : low)), peak: 0, lastAt: 0 }));
  const l0 = recs.map((r) => r.ladder!); const got: { at: number; p: number }[][] = skill.map(() => []);
  let bound = 0, cnt = 0; const hit = skill.map(() => 0); const scale = (400 * luck) / Math.LN10;
  for (let d = 0; d < days; d++) for (let g = 0; g < perDay; g++) { if (g === 0 && d) got.forEach((q, i) => { if (q.filter((x) => x.at > (d - 1) * DAY).reduce((a, x) => a + x.p, 0) >= cap) hit[i]!++; });
    const now = d * DAY + g * 900_000 + 1000;
    const perf = skill.map((x, i) => (i > 0 && i <= helpers ? -1e9 + rnd() : x - scale * Math.log(-Math.log(rnd()))));
    const place = perf.map((x) => 1 + perf.filter((y) => y > x).length); const last = lastPlaceRule(place.map((q) => ({ place: q, stayed: true })));
    const at = recs.map((r) => modeRatingNow(r, now, s));
    recs = recs.map((me, i) => {
      const field = at.flatMap((rating, j) => (j === i ? [] : [{ rating, score: place[i]! < place[j]! ? 1 : 0 }]));
      const done = modeMatch(me, field, { first: place[i] === 1, last: last(place[i]!) }, now, "crowd", { m, s })!;
      let p = done.change.points ?? 0;
      if (field.length < few) {
        got[i] = got[i]!.filter((x) => x.at > now - DAY); const net = got[i]!.reduce((a, x) => a + x.p, 0);
        const c = p > 0 ? Math.min(p, Math.max(0, cap - net)) : p; if (i >= h1) { cnt++; if (c < p) bound++; } p = c; got[i]!.push({ at: now, p });
      }
      return { ...done.next, ladder: Math.max(0, me.ladder! + p) };
    });
  }
  return { hit, h1, gain: recs[0]!.ladder! - l0[0]!, bound, cnt, short: skill.slice(h1).map((x, k) => recs[k + h1]!.ladder! - lad(x)) };
}
const med = (x: number[]) => [...x].sort((a, b) => a - b)[x.length >> 1]!;
const pc = (xs: number[], b: number) => ((100 * xs.filter((x) => x >= b).length) / xs.length).toFixed(1) + "%";
for (const [h, o] of [[1, 0], [3, 0], [7, 0], [3, 3]] as const) for (const pd of [8, 24]) { const x = Array.from({ length: 40 }, () => run(o, h, pd, 0).hit[0]!); console.log(`cap ${cap} luck ${luck} ring ${h}+${o} ${pd}/day: at the limit on 8 / 12 / 16 of 29 days ${pc(x, 8)} ${pc(x, 12)} ${pc(x, 16)}`); }
for (const low of [0, 200]) for (const n of [2, 4, 9]) for (const pd of [8, 24]) { const x = Array.from({ length: Math.ceil(600 / n) }, () => { const r = run(n, 0, pd, low); return r.hit; }).flat(); console.log(`cap ${cap} luck ${luck} honest${low ? " climbing 200" : ""} ${n} people ${pd}/day: ${pc(x, 8)} ${pc(x, 12)} ${pc(x, 16)} (${x.length} people)`); }
