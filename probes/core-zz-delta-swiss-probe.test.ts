import { describe, it } from "vitest";
import { pairRound, roundsFor, mulberry32, type SwissPlayer, type SwissColor } from "../src/index.ts";

// Delta-review probe for #1187 (not part of the PR): the server's way (rounds fixed from the field at the start, roundsLeft passed),
// with players leaving (churn) and late joiners in rounds 1-2. Counts rematches, events that end early (no pairs while 2+ are live),
// color breaks, second byes, and the slowest round.
interface P { id: string; seed: number; points: number; met: string[]; colors: SwissColor[]; hadBye: number; out: boolean; in: boolean }
function run(n: number, seed: number, churn: number, late: number) {
  const rng = mulberry32(seed);
  const mk = (i: number, inn: boolean): P => ({ id: `p${String(i).padStart(3, "0")}`, seed: 2000 - i * 7 + Math.floor(rng() * 50), points: 0, met: [], colors: [], hadBye: 0, out: false, in: inn });
  const ps: P[] = Array.from({ length: n }, (_, i) => mk(i, true));
  for (let i = 0; i < late; i++) ps.push(mk(n + i, false));
  const rounds = roundsFor(n);
  const issues: string[] = [];
  let maxMs = 0, endedAt = 0;
  for (let r = 1; r <= rounds; r++) {
    if (r <= 2) for (const p of ps) if (!p.in && rng() < 0.5) p.in = true;
    for (const p of ps) if (p.in && !p.out && rng() < churn) p.out = true;
    const live = ps.filter((p) => p.in && !p.out);
    if (live.length < 2) break;
    const t0 = performance.now();
    const res = pairRound(live.map((p): SwissPlayer => ({ id: p.id, seed: p.seed, points: p.points, met: [...p.met], colors: [...p.colors], hadBye: p.hadBye > 0 })), rounds - r + 1);
    maxMs = Math.max(maxMs, performance.now() - t0);
    if (!res.pairs.length) { endedAt = r; issues.push(`r${r} ended (live ${live.length})`); break; }
    if (res.pairs.length !== Math.floor(live.length / 2)) issues.push(`r${r} short ${res.pairs.length}/${live.length}`);
    const byId = new Map(ps.map((p) => [p.id, p]));
    for (const { white, black } of res.pairs) {
      const w = byId.get(white)!, b = byId.get(black)!;
      if (w.met.includes(black)) issues.push(`r${r} rematch`);
      w.met.push(black); b.met.push(white); w.colors.push("w"); b.colors.push("b");
      const x = rng(); const s = x < 0.45 ? 1 : x < 0.55 ? 0.5 : 0;
      w.points += s; b.points += 1 - s;
    }
    if (res.bye) { const p = byId.get(res.bye)!; if (p.hadBye) issues.push(`r${r} secondbye`); p.hadBye++; p.points += 1; }
    for (const p of live) {
      const c = p.colors; const k = c.length;
      if (k >= 3 && c[k - 1] === c[k - 2] && c[k - 2] === c[k - 3]) issues.push(`r${r} colorbreak`);
      const d = c.filter((x) => x === "w").length - c.filter((x) => x === "b").length;
      if (Math.abs(d) > 2) issues.push(`r${r} colorbreak`);
    }
  }
  return { issues, maxMs, endedAt, rounds };
}

describe("delta swiss probe", () => {
  it("random events with churn and late joiners", () => {
    const churn = Number(process.env.CHURN ?? 0.02);
    const late = Number(process.env.LATE ?? 0);
    const sizes = (process.env.SIZES ?? "8,9,10,11,12,13,14,15,16,17,18,20,24,33,64").split(",").map(Number);
    const N = Number(process.env.EVENTS ?? 200);
    let worst = 0, worstAt = "";
    for (const n of sizes) {
      const t: Record<string, number> = {};
      for (let s = 1; s <= N; s++) {
        const { issues, maxMs, endedAt, rounds } = run(n, s * 7919 + n, churn, late);
        if (maxMs > worst) { worst = maxMs; worstAt = `n=${n} s=${s}`; }
        const kinds = new Set(issues.map((i) => i.split(" ")[1]!));
        for (const k of kinds) t[k] = (t[k] ?? 0) + 1;
        if (endedAt && endedAt <= rounds - 2) t["ended2+early"] = (t["ended2+early"] ?? 0) + 1;
        if (kinds.has("ended") && n > 16) console.log(`n=${n} s=${s}`, issues.filter((i) => i.includes("ended")).join(";"));
      }
      console.log(`n=${n} rounds=${roundsFor(n)} churn=${churn} late=${late}: ${JSON.stringify(t)}`);
    }
    console.log("slowest pairRound ms", worst.toFixed(1), worstAt);
  }, 1_200_000);
  it("big fields: 511 and 512, 9 rounds", () => {
    for (const n of [511, 512]) { const { issues, maxMs } = run(n, 42, 0.005, 0); console.log(`n=${n}: issues ${issues.length} ${issues.slice(0, 3)}, slowest ${maxMs.toFixed(0)} ms`); }
  }, 600_000);
});
