// Sum of module evaluation (v8.evaluateModule) on the main thread, and the 5 largest, for the trace's JS chunks.
import { readFileSync } from "node:fs";
const raw = JSON.parse(readFileSync(process.argv[2], "utf8"));
const ev = Array.isArray(raw) ? raw : raw.traceEvents;
const names = {}; for (const e of ev) if (e.ph === "M" && e.name === "thread_name") names[`${e.pid}:${e.tid}`] = e.args.name;
const cnt = {}; for (const e of ev) { const k = `${e.pid}:${e.tid}`; if (names[k] === "CrRendererMain") cnt[k] = (cnt[k] ?? 0) + 1; }
const main = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0][0];
const evals = ev.filter((e) => `${e.pid}:${e.tid}` === main && e.ph === "X" && e.name === "v8.evaluateModule");
const top = evals.filter((e) => !evals.some((u) => u !== e && e.ts >= u.ts && e.ts + e.dur <= u.ts + u.dur));
const sum = top.reduce((s, e) => s + e.dur, 0) / 1000;
const big = top.slice().sort((a, b) => b.dur - a.dur).slice(0, 5).map((e) => `${(e.args?.data?.url ?? "").replace(/^.*\//, "").replace(/-[\w-]{8}\.js$/, "")} ${(e.dur / 1000).toFixed(0)}`);
console.log(`${process.argv[2].replace(/^.*\//, "")}: modules evaluated ${sum.toFixed(0)} ms in all (${top.length}); largest: ${big.join(", ")}`);
