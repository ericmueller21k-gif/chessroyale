// The longest main-thread task on the way into a match: from the first task that loads the match's code (a module of it compiled or
// evaluated: the art, the screens, solo) to the end; and the longest of the whole trace for comparison.
import { readFileSync } from "node:fs";
const raw = JSON.parse(readFileSync(process.argv[2], "utf8"));
const ev = Array.isArray(raw) ? raw : raw.traceEvents;
const names = {}; for (const e of ev) if (e.ph === "M" && e.name === "thread_name") names[`${e.pid}:${e.tid}`] = e.args.name;
const cnt = {}; for (const e of ev) { const k = `${e.pid}:${e.tid}`; if (names[k] === "CrRendererMain") cnt[k] = (cnt[k] ?? 0) + 1; }
const main = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0][0];
const on = ev.filter((e) => `${e.pid}:${e.tid}` === main && e.ph === "X");
const tasks = on.filter((e) => e.name === "ThreadControllerImpl::RunTask" || e.name === "RunTask").sort((a, b) => a.ts - b.ts);
const top = []; for (const t of tasks) if (!top.some((u) => t.ts >= u.ts && t.ts + t.dur <= u.ts + u.dur)) top.push(t);
const matchMod = (u) => /\/(game-screens|match-load|solo|kits|BossCharacter|ChandyDodge|chandy|boss-blitz|folio|gardener|ginger|hopper|grex|tiger|smudgy|hollow|clown|gingerbread|recluse-ages|blitz|timber)-[\w-]{8}\.js/.test(u ?? "");
const first = on.filter((e) => /v8\.(evaluateModule|compileModule)/.test(e.name) && matchMod(e.args?.data?.url)).sort((a, b) => a.ts - b.ts)[0];
const after = top.filter((t) => t.ts + t.dur >= first.ts);
const label = (t) => { const inside = on.filter((e) => e.ts >= t.ts && e.ts + e.dur <= t.ts + t.dur && /v8\.(evaluateModule|compileModule|produceModuleCache)/.test(e.name)).sort((a, b) => b.dur - a.dur)[0]; return inside ? `${inside.name.replace("v8.", "")} ${(inside.args?.data?.url ?? "").replace(/^.*\//, "")}` : "other"; };
const worst = after.slice().sort((a, b) => b.dur - a.dur).slice(0, 3);
const over = (ms) => after.filter((t) => t.dur / 1000 > ms).length;
console.log(`${process.argv[2].replace(/^.*\//, "")}: on the way in, longest ${worst.map((t) => `${(t.dur / 1000).toFixed(0)} ms (${label(t)})`).join(", ")}; tasks over 50 ms: ${over(50)}, over 200 ms: ${over(200)}`);
