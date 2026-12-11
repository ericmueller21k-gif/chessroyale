// The main thread's tasks from the "tap" mark to the trace's end: the longest three and how many are over 50 and 200 ms.
import { readFileSync } from "node:fs";
const raw = JSON.parse(readFileSync(process.argv[2], "utf8"));
const ev = Array.isArray(raw) ? raw : raw.traceEvents;
const names = {}; for (const e of ev) if (e.ph === "M" && e.name === "thread_name") names[`${e.pid}:${e.tid}`] = e.args.name;
const cnt = {}; for (const e of ev) { const k = `${e.pid}:${e.tid}`; if (names[k] === "CrRendererMain") cnt[k] = (cnt[k] ?? 0) + 1; }
const main = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0][0];
const on = ev.filter((e) => `${e.pid}:${e.tid}` === main);
const tap = on.find((e) => e.name === "tap")?.ts ?? 0;
const tasks = on.filter((e) => e.ph === "X" && e.name === "ThreadControllerImpl::RunTask" && e.ts >= tap).sort((a, b) => a.ts - b.ts);
const top = []; for (const t of tasks) if (!top.some((u) => t.ts >= u.ts && t.ts + t.dur <= u.ts + u.dur)) top.push(t);
const w = top.slice().sort((a, b) => b.dur - a.dur).slice(0, 4).map((t) => `${(t.dur / 1000).toFixed(0)} ms @${((t.ts - tap) / 1000).toFixed(0)}`);
console.log(`${process.argv[2].replace(/^.*\//, "")}: longest ${w.join(", ")}; over 50 ms: ${top.filter((t) => t.dur > 50000).length}, over 200 ms: ${top.filter((t) => t.dur > 200000).length}`);
