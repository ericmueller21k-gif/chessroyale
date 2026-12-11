// Long tasks on the renderer's main thread from a Chrome trace, with what's inside them (top-level events, script URLs) and,
// with SAMPLES=1, the CPU profile's self time inside the longest one, mapped through the source maps to source files.
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire("/home/user/chessroyale/package.json");
const { SourceMapConsumer } = require("source-map-js");
const file = process.argv[2];
const MIN = Number(process.env.MIN ?? 50);
const raw = JSON.parse(readFileSync(file, "utf8"));
const ev = Array.isArray(raw) ? raw : raw.traceEvents;
const threadNames = {};
for (const e of ev) if (e.ph === "M" && e.name === "thread_name") threadNames[`${e.pid}:${e.tid}`] = e.args.name;
// The renderer main with the most events.
const counts = {};
for (const e of ev) { const k = `${e.pid}:${e.tid}`; if (threadNames[k] === "CrRendererMain") counts[k] = (counts[k] ?? 0) + 1; }
const main = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
const onMain = ev.filter((e) => `${e.pid}:${e.tid}` === main && e.ph === "X");
const t0 = Math.min(...onMain.filter((e) => e.ts > 0).map((e) => e.ts));
const tasks = onMain.filter((e) => (e.name === "RunTask" || e.name === "ThreadControllerImpl::RunTask") && e.dur / 1000 >= MIN).sort((a, b) => a.ts - b.ts);
// dedupe nested
const top = [];
for (const t of tasks) if (!top.some((u) => t.ts >= u.ts && t.ts + t.dur <= u.ts + u.dur)) top.push(t);
console.log(`main thread ${main}; ${top.length} tasks >= ${MIN} ms`);
for (const t of top) {
  const inside = onMain.filter((e) => e !== t && e.ts >= t.ts && e.ts + (e.dur ?? 0) <= t.ts + t.dur);
  const byName = {};
  for (const e of inside) {
    const key = e.name + (e.args?.data?.url ? " " + e.args.data.url.replace(/^.*\//, "") : e.args?.data?.functionName ? " fn=" + e.args.data.functionName : "");
    // only count direct-ish children: depth by containment is costly; just total
    byName[key] = (byName[key] ?? 0) + e.dur / 1000;
  }
  const list = Object.entries(byName).sort((a, b) => b[1] - a[1]).slice(0, Number(process.env.TOPN ?? 14)).map(([k, v]) => `    ${v.toFixed(1).padStart(8)} ${k}`).join("\n");
  console.log(`\n  task at ${((t.ts - t0) / 1000).toFixed(0)} ms: ${(t.dur / 1000).toFixed(1)} ms\n${list}`);
}
if (process.env.SAMPLES) {
  // CPU profile: ProfileChunk events carry nodes and samples.
  const nodes = new Map(); const samples = []; const deltas = []; let startTime = 0;
  const prof = ev.find((e) => e.name === "Profile" && `${e.pid}:${e.tid}` === main);
  startTime = prof.args.data.startTime;
  for (const e of ev) {
    if (e.name !== "ProfileChunk" || e.id !== prof.id || e.pid !== prof.pid) continue;
    const d = e.args.data; const p = d.cpuProfile ?? {};
    for (const n of p.nodes ?? []) nodes.set(n.id, n);
    for (const s of p.samples ?? []) samples.push(s);
    for (const t of d.timeDeltas ?? []) deltas.push(t);
  }
  const longest = process.env.AT ? top.find((x) => Math.abs((x.ts - t0) / 1000 - Number(process.env.AT)) < 5) : top.slice().sort((a, b) => b.dur - a.dur)[0];
  const lo = longest.ts, hi = longest.ts + longest.dur;
  let t = startTime; const self = new Map();
  const maps = new Map();
  const mapOf = (url) => {
    if (maps.has(url)) return maps.get(url);
    const name = url.replace(/^.*\/assets\//, "").replace(/\?.*$/, "");
    const p = `/home/user/chessroyale/packages/app/dist/assets/${name}.map`;
    const m = existsSync(p) ? new SourceMapConsumer(JSON.parse(readFileSync(p, "utf8"))) : null;
    maps.set(url, m); return m;
  };
  for (let i = 0; i < samples.length; i++) {
    t += deltas[i] ?? 0;
    if (t < lo || t > hi) continue;
    const n = nodes.get(samples[i]); if (!n) continue;
    const cf = n.callFrame;
    let key = cf.functionName || "(anon)";
    if (cf.url) {
      const m = mapOf(cf.url);
      const pos = m?.originalPositionFor({ line: cf.lineNumber + 1, column: cf.columnNumber });
      key = `${pos?.source ? pos.source.replace(/^.*chessroyale\//, "") + ":" + pos.line : cf.url.replace(/^.*\//, "")} ${pos?.name ?? cf.functionName}`;
    }
    self.set(key, (self.get(key) ?? 0) + (deltas[i] ?? 0) / 1000);
  }
  console.log(`\n  CPU samples (self ms) inside the longest task (${(longest.dur / 1000).toFixed(0)} ms):`);
  for (const [k, v] of [...self].sort((a, b) => b[1] - a[1]).slice(0, Number(process.env.TOPS ?? 30))) console.log(`    ${v.toFixed(1).padStart(8)} ${k}`);
  // by source file
  const byFile = new Map();
  for (const [k, v] of self) { const f = k.split(":")[0].split(" ")[0]; byFile.set(f, (byFile.get(f) ?? 0) + v); }
  console.log(`\n  by file:`);
  for (const [k, v] of [...byFile].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`    ${v.toFixed(1).padStart(8)} ${k}`);
}
if (process.env.OWNER) {
  // Each sample in the longest task, charged to the first source file up its stack that isn't a shared helper.
  const SHARED = /characters\/(paint|sprite|effects\/common|side-size|sprite-kit|lights)\.ts$/;
  const nodes = new Map(); const samples = []; const deltas = []; const lines = []; const cols = [];
  const prof = ev.find((e) => e.name === "Profile" && `${e.pid}:${e.tid}` === main);
  let t = prof.args.data.startTime;
  for (const e of ev) {
    if (e.name !== "ProfileChunk" || e.id !== prof.id || e.pid !== prof.pid) continue;
    const p = e.args.data.cpuProfile ?? {};
    for (const n of p.nodes ?? []) nodes.set(n.id, n);
    for (const s of p.samples ?? []) samples.push(s);
    for (const d of e.args.data.timeDeltas ?? []) deltas.push(d);
    const L = e.args.data.lines, C = e.args.data.columns, n = (p.samples ?? []).length;
    for (let k = 0; k < n; k++) { lines.push(L?.[k] ?? 0); cols.push(C?.[k] ?? 0); }
  }
  const longest = process.env.AT ? top.find((x) => Math.abs((x.ts - t0) / 1000 - Number(process.env.AT)) < 5) : top.slice().sort((a, b) => b.dur - a.dur)[0];
  const maps = new Map();
  const srcOf = (cf) => {
    if (!cf.url) return cf.functionName || "(native)";
    if (!maps.has(cf.url)) {
      const p = `/home/user/chessroyale/packages/app/dist/assets/${cf.url.replace(/^.*\/assets\//, "")}.map`;
      maps.set(cf.url, existsSync(p) ? new SourceMapConsumer(JSON.parse(readFileSync(p, "utf8"))) : null);
    }
    const pos = maps.get(cf.url)?.originalPositionFor({ line: cf.lineNumber + 1, column: cf.columnNumber });
    return pos?.source ? pos.source.replace(/^.*\/src\//, "") : cf.url.replace(/^.*\//, "") + "(top)";
  };
  const owner = new Map();
  for (let i = 0; i < samples.length; i++) {
    t += deltas[i] ?? 0;
    if (t < longest.ts || t > longest.ts + longest.dur) continue;
    let n = nodes.get(samples[i]); let who = null;
    while (n) { const s = srcOf(n.callFrame); if (n.callFrame.url && !SHARED.test(s)) { who = s; break; } n = nodes.get(n.parent); }
    who ??= srcOf(nodes.get(samples[i]).callFrame);
    if (who.endsWith("(top)") && lines[i] > 0) {
      // The sample's own position: which module's top-level code it was in.
      let leaf = nodes.get(samples[i]); while (leaf && !leaf.callFrame.url) leaf = nodes.get(leaf.parent);
      if (leaf) { srcOf(leaf.callFrame); const pos = maps.get(leaf.callFrame.url)?.originalPositionFor({ line: lines[i], column: cols[i] });
        if (pos?.source) who = pos.source.replace(/^.*\/src\//, "") + " (top-level)"; }
    }
    owner.set(who, (owner.get(who) ?? 0) + (deltas[i] ?? 0) / 1000);
  }
  let sum = 0; for (const v of owner.values()) sum += v;
  console.log(`\n  owners (${sum.toFixed(0)} ms sampled):`);
  for (const [k, v] of [...owner].sort((a, b) => b[1] - a[1]).slice(0, Number(process.env.TOPO ?? 50))) console.log(`    ${v.toFixed(1).padStart(8)} ${k}`);
}
