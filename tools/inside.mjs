// Layout / style events and top-level JS calls inside the task at AT ms (as longtasks.mjs counts), with their stacks.
import { readFileSync } from "node:fs";
const raw = JSON.parse(readFileSync(process.argv[2], "utf8"));
const ev = Array.isArray(raw) ? raw : raw.traceEvents;
const names = {}; for (const e of ev) if (e.ph === "M" && e.name === "thread_name") names[`${e.pid}:${e.tid}`] = e.args.name;
const cnt = {}; for (const e of ev) { const k = `${e.pid}:${e.tid}`; if (names[k] === "CrRendererMain") cnt[k] = (cnt[k] ?? 0) + 1; }
const main = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0][0];
const on = ev.filter((e) => `${e.pid}:${e.tid}` === main);
const t0 = Math.min(...on.filter((e) => e.ph === "X" && e.ts > 0).map((e) => e.ts));
const tasks = on.filter((e) => e.ph === "X" && (e.name === "ThreadControllerImpl::RunTask") && e.dur > 50000).sort((a, b) => a.ts - b.ts);
const top = []; for (const t of tasks) if (!top.some((u) => t.ts >= u.ts && t.ts + t.dur <= u.ts + u.dur)) top.push(t);
for (const m of on.filter((e) => e.cat?.includes("user_timing"))) console.log("mark", m.name, ((m.ts - t0) / 1000).toFixed(0));
console.log(top.map((t) => `${((t.ts - t0) / 1000).toFixed(0)}:${(t.dur / 1000).toFixed(0)}`).join(" "));
const T = top.find((x) => Math.abs((x.ts - t0) / 1000 - Number(process.env.AT)) < 5);
if (!T) process.exit(0);
for (const e of on.filter((e) => e.ph === "X" && e.ts >= T.ts && e.ts <= T.ts + T.dur && /^(Layout|UpdateLayoutTree)$/.test(e.name) && e.dur > 2000)) {
  const st = e.args?.beginData?.stackTrace ?? e.args?.data?.stackTrace ?? [];
  console.log(`${e.name} +${((e.ts - T.ts) / 1000).toFixed(0)} ${(e.dur / 1000).toFixed(1)} ms; elements ${e.args?.elementCount ?? e.args?.beginData?.dirtyObjects ?? ""}; ${st.slice(0, 3).map((f) => `${f.functionName}@${(f.url ?? "").replace(/^.*\//, "")}:${f.lineNumber}:${f.columnNumber}`).join(" < ")}`);
}
