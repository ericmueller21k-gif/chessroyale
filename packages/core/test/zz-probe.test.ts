import { describe, it } from "vitest";
import { pairRound, mulberry32, type SwissPlayer, type SwissColor } from "../src/index.ts";

// Review probe for #1187: random events through core's pairRound (not part of the PR).
interface P { id: string; seed: number; points: number; met: string[]; colors: SwissColor[]; hadBye: number; out: boolean }
function run(n: number, rounds: number, seed: number, churn: number) {
  const rng = mulberry32(seed);
  const ps: P[] = Array.from({ length: n }, (_, i) => ({ id: `p${String(i).padStart(3, "0")}`, seed: 2000 - i * 7 + Math.floor(rng() * 50), points: 0, met: [], colors: [], hadBye: 0, out: false }));
  const issues: string[] = [];
  let maxMs = 0;
  for (let r = 1; r <= rounds; r++) {
    // churn: a few players sit a round out (paused) or leave (withdrawn)
    for (const p of ps) if (!p.out && rng() < churn) p.out = true;
    const live = ps.filter((p) => !p.out);
    const t0 = performance.now();
    const res = pairRound(live.map((p): SwissPlayer => ({ id: p.id, seed: p.seed, points: p.points, met: p.met, colors: p.colors, hadBye: p.hadBye > 0 })), rounds - r + 1);
    maxMs = Math.max(maxMs, performance.now() - t0);
    if (!res.pairs.length && live.length >= 2) { issues.push(`r${r} ended early (${live.length} left)`); break; }
    const byId = new Map(ps.map((p) => [p.id, p]));
    for (const { white, black } of res.pairs) {
      const w = byId.get(white)!, b = byId.get(black)!;
      if (w.met.includes(black)) issues.push(`r${r} rematch ${white}-${black}`);
      w.met.push(black); b.met.push(white); w.colors.push("w"); b.colors.push("b");
      const x = rng();
      const res = x < 0.45 ? 1 : x < 0.55 ? 0.5 : 0;
      w.points += res; b.points += 1 - res;
    }
    if (res.bye) { const p = byId.get(res.bye)!; if (p.hadBye) issues.push(`r${r} second bye ${p.id} (of ${live.length})`); p.hadBye++; p.points += 1; }
    for (const p of live) {
      const c = p.colors; const k = c.length;
      if (k >= 3 && c[k - 1] === c[k - 2] && c[k - 2] === c[k - 3]) issues.push(`r${r} 3 in a row ${p.id}`);
      const d = c.filter((x) => x === "w").length - c.filter((x) => x === "b").length;
      if (Math.abs(d) > 2) issues.push(`r${r} color diff ${d} ${p.id}`);
    }
  }
  return { issues, maxMs };
}

describe("swiss probe", () => {
  it("random events: rematches, second byes, color rules, time", () => {
    const tally: Record<string, number> = {};
    let worst = 0; let worstAt = "";
    const sizes = (process.env.SIZES ?? "8,9,10,11,12,13,15,16,17,21,25,33,64,65").split(",").map(Number);
    for (const n of sizes) for (let s = 1; s <= Number(process.env.N ?? 200); s++) {
      const { issues, maxMs } = run(n, 7, s * 7919 + n, Number(process.env.CHURN ?? 0.02));
      if (maxMs > worst) { worst = maxMs; worstAt = `n=${n} seed=${s}`; }
      for (const i of issues) { const k = `n=${n} ${i.split(" ").slice(1, 3).join(" ").replace(/p\d+.*/, "")}`; tally[k] = (tally[k] ?? 0) + 1; }
      const k2 = `events n=${n} with rematch`; if (issues.some((i) => i.includes("rematch"))) tally[k2] = (tally[k2] ?? 0) + 1;
      const k3 = `events n=${n} with color break`; if (issues.some((i) => i.includes("3 in") || i.includes("diff"))) tally[k3] = (tally[k3] ?? 0) + 1;
      const k4 = `events n=${n} ended`; const fr = issues.find((i) => i.includes("ended")); if (fr) { const kk = k4 + " " + fr.split(" ")[0] + " " + fr.split("(")[1]; tally[kk] = (tally[kk] ?? 0) + 1; }
      if (issues.length && s <= 2) console.log(`n=${n} s=${s}:`, issues.slice(0, 4).join("; "));
    }
    console.log("tally", JSON.stringify(tally));
    console.log("slowest pairRound ms", worst.toFixed(1), worstAt);
  }, 600_000);
  it("big fields: 512 and 511 players, 9 rounds, time per round", () => {
    for (const n of [511, 512]) { const { issues, maxMs } = run(n, 9, 42, 0.005); console.log(`n=${n}: issues ${issues.length} (${issues.slice(0, 3).join("; ")}), slowest round ${maxMs.toFixed(0)} ms`); }
  }, 600_000);
});
