/**
 * A measurement, never for main (the brief match-clock-times): how far off the 50 v 50's and Squads' clocks are on screen. A real lobby's messages
 * (server code, fake clock) go through the app's own NetMatch / SquadsClient with made-up delays. HOW=back|whole|sleepTicks|sleepStops, TRIALS, FIRST, MEASURE_OUT.
 */
import { writeFileSync } from "node:fs";
import { it, vi } from "vitest";
import { CROWD_SETTINGS, DEFAULT_SETTINGS, SQUADS, modeSettings, mulberry32 } from "@chessroyale/core";
import { legalMoves, type BoardScore, type Opening, type ServerMessage } from "@chessroyale/chess";
import openings from "@chessroyale/chess/data/openings.json";
import { LobbyCore, newLobbyRecord } from "../../server/src/lobby.ts";
import { squadsLobby } from "../../server/test/squads-fixture.ts";
import { SQUADS_PROTOCOL } from "@chessroyale/chess/squads";
import { NetMatch } from "../src/net.ts";
import { SquadsClient } from "../src/squads.ts";

const OUT = process.env.MEASURE_OUT ?? "measure.json";
type Sent = { at: number; msg: any; burst: number | null };
const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296; };

/** A real 50 v 50 on the server's own rules: what `p2` is sent, and at times a reconnect's burst. */
function crowdTrace() {
  let now = 1_000_000; let burst: number | null = null;
  const sent: Sent[] = []; const inbox = new Map<string, any[]>();
  const rnd = mulberry32(11);
  const core = new LobbyCore(newLobbyRecord("ABCDE", now), { now: () => now, send: (id, msg) => { const m = { ...msg, now }; (inbox.get(id) ?? inbox.set(id, []).get(id)!).push(m); if (id === "p2") sent.push({ at: now, msg: m, burst }); } } as never, openings as unknown as Opening[], mulberry32(7), { ...DEFAULT_SETTINGS, ...modeSettings("crowd", { augments: true }) });
  core.connect(undefined, "Ann", "computer");
  const bo = core.connect(undefined, "Bo", "phone") as any;
  const token = bo.token ?? (inbox.get("p2") ?? []).find((m) => m.t === "welcome")?.token;
  core.message("p1", { t: "start" });
  const due = new Map<string, number>(); let bursts = 0; let nextBurst = now + 20_000;
  const end = now + 14 * 60_000;
  while (now < end && core.record.phase !== "results") {
    if (core.record.phase === "play") for (const id of ["p1", "p2"]) {
      const r = [...(inbox.get(id) ?? [])].reverse().find((m) => m.t === "round");
      if (r?.board && !r.watching && r.alive && !core.record.round?.picks[id]) {
        const k = id + r.key; if (!due.has(k)) due.set(k, now + 3000 + rnd() * 9000);
        if (now >= due.get(k)!) core.message(id, { t: "pick", key: r.key, move: legalMoves(r.board.fen)[0]! });
      }
    }
    for (const host of ["p1", "p2"]) {
      const box = inbox.get(host) ?? []; const req = [...box].reverse().find((m) => m.t === "scoreRequest" && !m.done);
      if (!req || core.record.phase !== "scoring") continue; req.done = true;
      const boards: BoardScore[] = req.jobs.map((j: any) => { const legal = legalMoves(j.fen); const exp = Object.fromEntries(legal.map((m) => [m, 0.3 + 0.4 * hash(j.fen + m)])); const best = legal.reduce((a, b) => (exp[b]! > exp[a]! ? b : a)); return { boardId: j.boardId, bestMove: best, bestExpected: exp[best]!, expectedAfter: exp, botPicks: Object.fromEntries(j.bots.map((b: any, i: number) => [b.id, legal[i % legal.length]!])), botThinkMs: Object.fromEntries(j.bots.map((b: any) => [b.id, 4000])) }; });
      core.message(host, { t: "scores", key: req.key, boards } as never);
    }
    if (now >= nextBurst) { burst = bursts++; core.disconnect("p2"); core.connect(token, "Bo", "phone"); burst = null; nextBurst = now + 7_000 + rnd() * 6_000; }
    now += 100;
    if (core.nextAlarm && core.nextAlarm <= now) core.alarm();
  }
  return { sent, bursts };
}

function squadsTrace() {
  const L = squadsLobby({ seed: 5, fillInMs: 5_000 }); const rnd = mulberry32(5);
  const a = L.join("Ann"); const b = L.join("Bo"); L.players.add(a);
  const sent: Sent[] = []; let burst: number | null = null; let bursts = 0;
  const send = L.io.send;
  L.io.send = (id, m) => { if (id === b) sent.push({ at: L.now, msg: JSON.parse(JSON.stringify({ ...m, now: L.now })), burst }); send(id, m); };
  for (const m of L.inbox.get(b) ?? []) sent.push({ at: 1_000_000, msg: m, burst: null });
  const token = (L.last(b, "welcome") as any).token;
  let nextBurst = L.now + 8_000; const end = L.now + 25 * 60_000;
  while (L.now < end && L.core.record.phase !== "results") {
    L.advance(200);
    if (L.now >= nextBurst) { burst = bursts++; L.core.disconnect(b); L.core.connect(token, { name: "Bo", v: SQUADS_PROTOCOL }); burst = null; nextBurst = L.now + 7_000 + rnd() * 6_000; }
  }
  return { sent, bursts };
}

type Model = { name: string; first: (r: () => number) => number; each: (r: () => number) => number };
const exp = (r: () => number, m: number) => -Math.log(1 - r()) * m;
const wifi = (r: () => number) => 20 + exp(r, 8) + (r() < 0.005 ? exp(r, 150) : 0);
const lte = (r: () => number) => 45 + exp(r, 20) + (r() < 0.03 ? 100 + r() * 300 : 0);
const bad = (r: () => number) => 80 + exp(r, 60) + (r() < 0.06 ? 200 + r() * 1300 : 0);
const FIRST: number[] = process.env.FIRST ? JSON.parse(process.env.FIRST) : [0];
const busy = (r: () => number) => FIRST[Math.floor(r() * FIRST.length)]!;
const MODELS: Model[] = [
  { name: "made-up: first 2 s late, then 40 ms", first: () => 2000, each: () => 40 },
  { name: "home wifi", first: (r) => wifi(r) + busy(r), each: wifi },
  { name: "phone on LTE", first: (r) => lte(r) + busy(r), each: lte },
  { name: "poor phone signal", first: (r) => bad(r) + busy(r), each: bad },
];

/** The end a message's screen counts to, as the server says it; and as the app shows it. */
const truthOf = (m: any): number | undefined => (m.t === "round" ? m.deadline : m.t === "vote" || m.t === "midVote" ? m.vote.until : m.t === "stageBreak" || m.t === "reveal" || m.t === "boss" ? m.until : undefined) || undefined;


type Span = { what: string; fault: number; total: number; ms: number; key: number };
type Case = "back" | "whole" | "sleepTicks" | "sleepStops";
function run(kind: "crowd" | "squads", trace: { sent: Sent[]; bursts: number }, model: Model, seed: number, how: Case): Span[] {
  const r = mulberry32(seed);
  const n = how === "whole" ? -1 : Math.floor(r() * trace.bursts);
  const i0 = how === "whole" ? 0 : trace.sent.findIndex((s) => s.burst === n);
  const t0 = trace.sent[i0]!.at;
  const until = how === "whole" ? Infinity : t0 + (how === "back" ? 60_000 : 120_000);
  const list = trace.sent.slice(i0).filter((s) => (s.burst === null || s.burst === n) && s.at <= until);
  // (Asleep: nothing is handed over from `z0` to `z1`; it all comes at once as the phone wakes.)
  const z0 = how.startsWith("sleep") ? t0 + 30_000 + r() * 20_000 : Infinity; const z1 = z0 + 10_000 + r() * 30_000;
  const c: any = kind === "crowd" ? new NetMatch("TEST", "Bo", async () => []) : new SquadsClient("TEST");
  const spans: Span[] = []; const base = Date.now();
  let last = -Infinity, shown: { what: string; off: number; total: number; key: number } | null = null, prevAt = 0, end = 0, key = 0, burstDelay: number | null = null, slept = false;
  for (const s of list) {
    const d = s.burst !== null || (how === "whole" && s.at === t0) ? (burstDelay ??= model.first(r)) : model.each(r);
    let at = Math.max(last, s.at + d); if (at >= z0 && at < z1) at = z1; last = at;
    if (shown && (!how.startsWith("sleep") || prevAt >= z1)) { const upTo = Math.min(at, end); if (upTo > prevAt) spans.push({ what: shown.what, fault: c.clock.offset - shown.off, total: shown.total, ms: upTo - prevAt, key: shown.key }); }
    const target = base + (at - t0);
    if (at >= z1 && !slept) { slept = true; if (how === "sleepStops") { vi.advanceTimersByTime(Math.max(0, base + z0 - t0 - Date.now())); vi.setSystemTime(target); } }
    if (target > Date.now()) vi.advanceTimersByTime(target - Date.now());
    c.onMessage(JSON.parse(JSON.stringify(s.msg)));
    prevAt = at;
    const show = (what: string, tr: number, e: number) => { shown = { what, off: tr - e, total: e - (base + tr - t0), key: key++ }; end = tr; };
    const m = s.msg;
    if (kind === "crowd") {
      const tr = truthOf(m); const p = c.phase; const e = p.deadline ?? p.until ?? p.vote?.until;
      if (tr && e) show(m.t === "round" ? (m.watching ? "watched turn" : "your turn") : p.kind, tr, e);
      else if (["round", "vote", "midVote", "stageBreak", "reveal", "boss", "locked"].includes(m.t)) shown = null;
    } else {
      if (m.t === "vote" && c.vote) show("vote", m.vote.until, c.vote.until);
      const cur = m.t === "turn" ? m.current : m.t === "match" ? m.match.current : null;
      const mine = cur && c.matches.get(m.t === "turn" ? m.key : m.match.key);
      const i = cur ? (cur.duties ?? []).findIndex((x: any) => x.players.includes(c.myId)) : -1;
      if (mine?.current && i >= 0) show("your move", cur.duties[i].deadline, mine.current.duties[i].deadline);
      if (m.t === "half") shown = null;
    }
  }
  try { c.dispose(); } catch { /**/ }
  return spans;
}

it("measures", () => {
  const crowd = crowdTrace(); const squads = squadsTrace();
  vi.useFakeTimers({ toFake: ["Date", "performance", "setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
  const rows: any[] = []; const q = (xs: number[], p: number) => { const y = [...xs].sort((a, b) => a - b); return Math.round(y[Math.min(y.length - 1, Math.floor(p * y.length))]!); };
  const N = Number(process.env.TRIALS ?? 400);
  for (const how of (process.env.HOW ?? "back,whole,sleepTicks,sleepStops").split(",") as Case[]) for (const [k, tr] of [["crowd", crowd], ["squads", squads]] as const) for (const model of MODELS) {
    if (how !== "back" && model.name.startsWith("made-up") && how !== "whole") continue;
    // (Per coming back, or per sleep: any clock on screen over 0.2 s out in what followed, and for how long; then what's left of it if the times were turned as they're read.)
    if (how !== "whole") { const ev = Array.from({ length: N }, (_, i) => { const sp = run(k, tr, model, 1000 + i, how); const sum = (f: (s: Span) => boolean) => sp.filter(f).reduce((a, s) => a + s.ms, 0); return { any: sum((s) => s.total > 200), left: sum((s) => s.total - s.fault > 200), grace: sum((s) => s.total > 300 && /your/.test(s.what)), worst: Math.max(0, ...sp.map((s) => s.total)) }; });
      const hit = ev.filter((e) => e.any > 0); const pc = (n: number) => +(100 * n / N).toFixed(1);
      rows.push({ how, mode: k, model: model.name, screen: "PER EVENT", n: N, "any>200%": pc(hit.length), medSec: hit.length ? q(hit.map((e) => e.any), 0.5) / 1000 : 0, medWorst: hit.length ? q(hit.map((e) => e.worst), 0.5) : 0, "leftAfterFix%": pc(ev.filter((e) => e.left > 0).length), leftSec: q(ev.filter((e) => e.left > 0).map((e) => e.left).concat(0), 0.5) / 1000, "ownMove>300%": pc(ev.filter((e) => e.grace > 0).length) }); }
    const by = new Map<string, { fault: number; total: number; over: number; overT: number }[]>();
    for (let i = 0; i < (how === "whole" ? Math.ceil(N / 20) : N); i++) {
      const per = new Map<string, any>();
      for (const s of run(k, tr, model, 1000 + i, how)) { const id = s.what + s.key; const o = per.get(id) ?? { what: s.what, fault: 0, total: -1e9, over: 0, overT: 0 }; o.fault = Math.max(o.fault, s.fault); o.total = Math.max(o.total, s.total); if (s.fault > 200) o.over += s.ms; if (s.total > 200) o.overT += s.ms; per.set(id, o); }
      for (const o of per.values()) (by.get(o.what) ?? by.set(o.what, []).get(o.what)!).push(o);
    }
    for (const [w, os] of by) { const f = os.filter((o) => o.over > 0); const t = os.filter((o) => o.overT > 0);
      rows.push({ how, mode: k, model: model.name, screen: w, n: os.length, totP50: q(os.map((o) => o.total), 0.5), totP99: q(os.map((o) => o.total), 0.99), totMax: q(os.map((o) => o.total), 1), "tot>200%": +(100 * t.length / os.length).toFixed(2), "sec": t.length ? q(t.map((o) => o.overT), 0.5) / 1000 : 0, fixP99: q(os.map((o) => o.fault), 0.99), fixMax: q(os.map((o) => o.fault), 1), "fix>200%": +(100 * f.length / os.length).toFixed(2), fixSec: f.length ? q(f.map((o) => o.over), 0.5) / 1000 : 0 }); }
  }
  vi.useRealTimers();
  writeFileSync(OUT, JSON.stringify(rows, null, 1));
}, 500_000);
