// Inside the task at AT: for samples in FILE, the first frame up the stack in another file (who called into it).
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
const { SourceMapConsumer } = createRequire("/home/user/chessroyale/package.json")("source-map-js");
const raw = JSON.parse(readFileSync(process.argv[2], "utf8")); const ev = Array.isArray(raw) ? raw : raw.traceEvents;
const FILE = process.env.FILE, AT = Number(process.env.AT);
const names = {}; for (const e of ev) if (e.ph === "M" && e.name === "thread_name") names[`${e.pid}:${e.tid}`] = e.args.name;
const cnt = {}; for (const e of ev) { const k = `${e.pid}:${e.tid}`; if (names[k] === "CrRendererMain") cnt[k] = (cnt[k] ?? 0) + 1; }
const main = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0][0];
const on = ev.filter((e) => `${e.pid}:${e.tid}` === main && e.ph === "X");
const t0 = Math.min(...on.filter((e) => e.ts > 0).map((e) => e.ts));
const task = on.filter((e) => e.name === "ThreadControllerImpl::RunTask" && Math.abs((e.ts - t0) / 1000 - AT) < 5).sort((a, b) => b.dur - a.dur)[0];
const prof = ev.find((e) => e.name === "Profile" && `${e.pid}:${e.tid}` === main);
const nodes = new Map(), samples = [], deltas = [];
for (const e of ev) { if (e.name !== "ProfileChunk" || e.id !== prof.id || e.pid !== prof.pid) continue; const p = e.args.data.cpuProfile ?? {}; for (const n of p.nodes ?? []) nodes.set(n.id, n); for (const s of p.samples ?? []) samples.push(s); for (const d of e.args.data.timeDeltas ?? []) deltas.push(d); }
const maps = new Map();
const src = (cf) => { if (!cf.url) return null; if (!maps.has(cf.url)) { const p = `/home/user/chessroyale/packages/app/dist/assets/${cf.url.replace(/^.*\/assets\//, "")}.map`; maps.set(cf.url, existsSync(p) ? new SourceMapConsumer(JSON.parse(readFileSync(p, "utf8"))) : null); } const pos = maps.get(cf.url)?.originalPositionFor({ line: cf.lineNumber + 1, column: cf.columnNumber }); return pos?.source ? `${pos.source.replace(/^.*\/src\//, "")}:${pos.line} ${pos.name ?? cf.functionName}` : `${cf.url.replace(/^.*\//, "")}(top) ${cf.functionName}`; };
let t = prof.args.data.startTime; const who = new Map();
for (let i = 0; i < samples.length; i++) { t += deltas[i] ?? 0; if (t < task.ts || t > task.ts + task.dur) continue;
  let n = nodes.get(samples[i]); let inFile = false; let caller = null;
  while (n) { const s = src(n.callFrame); if (s?.startsWith(FILE)) inFile = true; else if (inFile && s && !/characters\/(paint|sprite)\.ts/.test(s)) { caller = s; break; } n = nodes.get(n.parent); }
  if (inFile) who.set(caller ?? "(none)", (who.get(caller ?? "(none)") ?? 0) + (deltas[i] ?? 0) / 1000); }
console.log("task", task && (task.dur/1000).toFixed(0), "samples", samples.length);
for (const [k, v] of [...who].sort((a, b) => b[1] - a[1]).slice(0, 10)) console.log(v.toFixed(1).padStart(8), k);
