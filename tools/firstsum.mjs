// From the tap: the vote screen's render task (the one whose JS mounts it: the longest TimerFire after the tap) and the frame after it,
// with their Layout / style / paint and JS time; then the total main-thread time in the 1.5 s from that task's start.
import { readFileSync } from "node:fs";
const raw = JSON.parse(readFileSync(process.argv[2], "utf8"));
const ev = Array.isArray(raw) ? raw : raw.traceEvents;
const names = {}; for (const e of ev) if (e.ph === "M" && e.name === "thread_name") names[`${e.pid}:${e.tid}`] = e.args.name;
const cnt = {}; for (const e of ev) { const k = `${e.pid}:${e.tid}`; if (names[k] === "CrRendererMain") cnt[k] = (cnt[k] ?? 0) + 1; }
const main = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0][0];
const on = ev.filter((e) => `${e.pid}:${e.tid}` === main && e.ph === "X");
const tap = ev.find((e) => e.name === "tap")?.ts ?? Math.min(...on.map((e) => e.ts)) + 500000;
const tasks = on.filter((e) => e.name === "ThreadControllerImpl::RunTask" && e.ts >= tap).sort((a, b) => a.ts - b.ts);
const top = []; for (const t of tasks) if (!top.some((u) => t.ts >= u.ts && t.ts + t.dur <= u.ts + u.dur)) top.push(t);
const sum = (t, re) => on.filter((e) => re.test(e.name) && e.ts >= t.ts && e.ts + e.dur <= t.ts + t.dur).reduce((s, e) => s + e.dur / 1000, 0);
const els = (t) => on.filter((e) => e.name === "UpdateLayoutTree" && e.ts >= t.ts && e.ts <= t.ts + t.dur).reduce((s, e) => s + (e.args?.elementCount ?? 0), 0);
const big = top.filter((t) => t.dur > 150000);
const render = big.sort((a, b) => b.dur - a.dur)[0];
const i = top.indexOf(render);
const fmt = (t) => `${(t.dur / 1000).toFixed(0)} ms (style ${sum(t, /^UpdateLayoutTree$/).toFixed(0)} [${els(t)} el], layout ${sum(t, /^Layout$/).toFixed(0)}, paint ${sum(t, /^(Paint|PrePaint|Layerize|Commit)$/).toFixed(0)})`;
const next = top.slice(i + 1).find((t) => on.some((e) => e.name === "UpdateLayoutTree" && e.ts >= t.ts && e.ts <= t.ts + t.dur && (e.args?.elementCount ?? 0) > 500));
const busy = top.filter((t) => t.ts >= render.ts && t.ts < render.ts + 1500000).reduce((s, t) => s + t.dur / 1000, 0);
console.log(`${process.argv[2].replace(/^.*\//, "").padEnd(24)} render ${fmt(render)} | next big style ${next ? fmt(next) : "-"} | busy 1.5 s: ${busy.toFixed(0)}`);
