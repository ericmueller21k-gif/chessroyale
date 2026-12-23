// (Probe) Says, for each freeze, what ran while the page was held: the page's own code by function, and the browser's threads.
import { readFileSync, readdirSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { SourceMap } from "node:module";
import { gzipSync } from "node:zlib";
const OUT = "probe-out", ASSETS = "packages/app/dist/assets", maps = new Map(), lines = [];
const say = (s) => (lines.push(s), console.log(s));
const where = (cf) => {
  const file = (cf.url || "").split("/").pop();
  if (!file) return `${cf.functionName || "(anonymous)"}`;
  if (!maps.has(file)) maps.set(file, existsSync(`${ASSETS}/${file}.map`) ? new SourceMap(JSON.parse(readFileSync(`${ASSETS}/${file}.map`, "utf8"))) : null);
  const e = maps.get(file)?.findEntry(cf.lineNumber, cf.columnNumber);
  return e?.originalSource ? `${e.name || cf.functionName || "(anonymous)"} ${e.originalSource.replace(/^(\.\.\/)+/, "")}:${e.originalLine + 1}` : `${cf.functionName || "(anonymous)"} ${file}:${cf.lineNumber}:${cf.columnNumber}`;
};
for (const f of readdirSync(OUT).filter((f) => f.endsWith(".json") && !f.endsWith(".trace.json")).sort()) {
  const m = JSON.parse(readFileSync(`${OUT}/${f}`, "utf8"));
  const late = m.gaps.filter((g) => g[0] > 6000), big = late.filter((g) => g[1] >= 900);
  say(`\n#### ${m.name} resize=${m.resize} profiled=${m.profiled} ${m.chromium} ${m.status}${m.error ? " " + m.error.replace(/\s+/g, " ").slice(0, 200) : ""}`);
  say(`freezes >=900 ms [at ms, for ms, step, width]: ${JSON.stringify(big)}; longest others ${JSON.stringify(late.filter((g) => g[1] < 900).sort((a, b) => b[1] - a[1]).slice(0, 3))}`);
  say(`frames >=900 ms apart: ${JSON.stringify(m.frames.filter((g) => g[0] > 6000 && g[1] >= 900))}; webgl ${JSON.stringify(m.gl)}; steps ${m.steps.filter((s) => ["two", "back", "seal", "buy", "over", "end"].includes(s[0])).map((s) => s.join("@")).join(" ")}`);
  for (const l of m.loaf.filter((l) => l[0] > 6000 && l[1] >= 900)) say(`long frame [start, ms, renderStart, layoutStart, blocking, scripts]: ${JSON.stringify(l)}`);
  const T = `${OUT}/${m.name}.trace.json`;
  if (!existsSync(T)) continue;
  let ev; try { const j = JSON.parse(readFileSync(T, "utf8")); ev = j.traceEvents ?? j; } catch (e) { say(`trace unreadable: ${e.message}`); continue; }
  const names = new Map(); for (const e of ev) if (e.ph === "M" && (e.name === "thread_name" || e.name === "process_name")) names.set(`${e.name}:${e.pid}:${e.name === "thread_name" ? e.tid : ""}`, e.args.name);
  const who = (e) => `${names.get(`process_name:${e.pid}:`) ?? e.pid}/${names.get(`thread_name:${e.pid}:${e.tid}`) ?? e.tid}`;
  const marks = ev.filter((e) => typeof e.name === "string" && e.name.startsWith("probe-gap:")).map((e) => ({ end: e.ts, ms: Number(e.name.split(":")[1]) })).sort((a, b) => b.ms - a.ms);
  say(`trace: ${ev.length} events, ${marks.length} gaps marked`);
  // (Every begin and end joined into one span.)
  const open = new Map(), spans = [];
  for (const e of [...ev].filter((e) => "BEX".includes(e.ph)).sort((a, b) => a.ts - b.ts)) {
    if (e.ph === "X") { spans.push({ e, a: e.ts, b: e.ts + (e.dur ?? 0) }); continue; }
    const k = `${e.pid}:${e.tid}`; if (!open.has(k)) open.set(k, []);
    if (e.ph === "B") open.get(k).push(e); else { const s = open.get(k).pop(); if (s) spans.push({ e: s, a: s.ts, b: e.ts }); }
  }
  const prof = JSON.parse(readFileSync(`${OUT}/${m.name}.cpuprofile`, "utf8"));
  for (const g of marks.filter((g, i) => g.ms >= 900 || i === 0).slice(0, 3)) {
    const A = g.end - g.ms * 1000, B = g.end;
    say(`\n== held ${g.ms} ms: spans of 150 ms or more in it, by thread`);
    const inside = spans.filter((s) => Math.min(s.b, B) - Math.max(s.a, A) >= Math.min(150_000, g.ms * 300)).sort((x, y) => x.a - y.a || y.b - x.b);
    for (const s of inside.slice(0, 90)) say(`${who(s.e).padEnd(38)} ${((s.a - A) / 1000).toFixed(0).padStart(6)} ms +${((s.b - s.a) / 1000).toFixed(0).padStart(5)} (cpu ${s.e.tdur ? (s.e.tdur / 1000).toFixed(0) : "?"}) ${s.e.cat?.slice(0, 30)} ${s.e.name} ${JSON.stringify(s.e.args ?? {}).slice(0, 260)}`);
    const id = new Map(prof.nodes.map((n) => [n.id, n])), up = new Map(); for (const n of prof.nodes) for (const c of n.children ?? []) up.set(c, n.id);
    const self = new Map(), all = new Map(); let t = prof.startTime, sum = 0;
    prof.samples.forEach((s, i) => {
      t += prof.timeDeltas[i]; if (t < A || t > B + 5000) return;
      const d = Math.min(prof.timeDeltas[i + 1] ?? 0, B - t > 0 ? B - t : 0) / 1000; sum += d;
      const seen = new Set(); for (let n = s, first = true; n; n = up.get(n), first = false) { const w = where(id.get(n).callFrame); if (first) self.set(w, (self.get(w) ?? 0) + d); if (!seen.has(w)) { seen.add(w); all.set(w, (all.get(w) ?? 0) + d); } }
    });
    const top = (M, n) => [...M].sort((a, b) => b[1] - a[1]).slice(0, n).filter((x) => x[1] >= 5).map(([w, ms]) => `  ${ms.toFixed(0).padStart(6)} ms ${w}`).join("\n");
    say(`the page's own time (${sum.toFixed(0)} ms sampled), by function itself:\n${top(self, 12)}\nwith what it called:\n${top(all, 25)}`);
    if (g.ms >= 900) writeFileSync(`${OUT}/${m.name}-${g.ms}.window.json.gz`, gzipSync(JSON.stringify({ traceEvents: ev.filter((e) => e.ph === "M" || (e.ts + (e.dur ?? 0) > A - 500_000 && e.ts < B + 200_000)) })));
  }
  rmSync(T);
  if (!marks.some((g) => g.ms >= 900)) rmSync(`${OUT}/${m.name}.cpuprofile`);
}
writeFileSync(`${OUT}/summary-${process.env.PROBE_NAME ?? "local"}.txt`, lines.join("\n") + "\n");
