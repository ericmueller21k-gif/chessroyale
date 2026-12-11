// Longest main-thread tasks of a trace, skipping its first 500 ms (the profiler's own start): "first" from the tap mark.
import { readFileSync } from "node:fs";
const raw = JSON.parse(readFileSync(process.argv[2], "utf8"));
const ev = Array.isArray(raw) ? raw : raw.traceEvents;
const names = {}; for (const e of ev) if (e.ph === "M" && e.name === "thread_name") names[`${e.pid}:${e.tid}`] = e.args.name;
const cnt = {}; for (const e of ev) { const k = `${e.pid}:${e.tid}`; if (names[k] === "CrRendererMain") cnt[k] = (cnt[k] ?? 0) + 1; }
const main = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0][0];
const on = ev.filter((e) => `${e.pid}:${e.tid}` === main);
const t0 = Math.min(...on.filter((e) => e.ph === "X" && e.ts > 0).map((e) => e.ts));
const tap = on.find((e) => e.name === "tap")?.ts ?? t0 + 500000;
const tasks = on.filter((e) => e.ph === "X" && e.name === "ThreadControllerImpl::RunTask" && e.ts >= tap).sort((a, b) => a.ts - b.ts);
const top = []; for (const t of tasks) if (!top.some((u) => t.ts >= u.ts && t.ts + t.dur <= u.ts + u.dur)) top.push(t);
const w = top.slice().sort((a, b) => b.dur - a.dur).slice(0, 3).map((t) => `${(t.dur / 1000).toFixed(0)}@${((t.ts - t0) / 1000).toFixed(0)}`);
console.log(`${process.argv[2].replace(/^.*\//, "").padEnd(24)} longest ${w.join(", ")}; >100: ${top.filter((t) => t.dur > 100000).length}, >200: ${top.filter((t) => t.dur > 200000).length}`);
